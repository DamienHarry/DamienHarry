"""Compare one-observation-ahead price baselines using only earlier observations."""
import argparse
import csv
from datetime import date
import json
import math
from pathlib import Path
import re
from statistics import fmean
import sys

DATE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
NUMBER = re.compile(r"[+]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")
MAX_PLAN_BYTES = 16 * 1024 * 1024


def iso(day):
    if not isinstance(day, str) or not DATE.fullmatch(day):
        raise ValueError("dates must use YYYY-MM-DD")
    return date.fromisoformat(day)


def load_prices(path, *, parse_decimal=None, two_columns=False):
    """Validate the complete ordered file before using a calendar or window."""
    with Path(path).open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.reader(stream, strict=True)
        header = next(reader, [])
        if len(set(header)) != len(header) or not {"date", "close"}.issubset(header):
            raise ValueError("CSV requires unique headers including date,close")
        if two_columns and len(header) != 2:
            raise ValueError("use just date and close, with one adjustment basis")
        day_index, close_index = header.index("date"), header.index("close")
        rows = []
        for row in reader:
            number = reader.line_num
            if len(row) != len(header):
                raise ValueError(f"incorrect field count on line {number}")
            try:
                day = iso(row[day_index])
                text = row[close_index].strip()
                if not NUMBER.fullmatch(text):
                    raise ValueError()
                price = float(text)
            except (TypeError, ValueError):
                raise ValueError(f"invalid date or close on line {number}") from None
            if not math.isfinite(price) or price <= 0:
                raise ValueError(f"price must be positive and finite on line {number}")
            if rows and day <= rows[-1][0]:
                raise ValueError(f"dates must strictly increase on line {number}")
            rows.append((day, price if parse_decimal is None else parse_decimal(text)))
    return rows


def unique(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate plan field")
        result[key] = value
    return result


def load_plan(path):
    if path == "-":
        data = sys.stdin.buffer.read(MAX_PLAN_BYTES + 1)
    else:
        with Path(path).open("rb") as stream:
            data = stream.read(MAX_PLAN_BYTES + 1)
    if len(data) > MAX_PLAN_BYTES:
        raise ValueError("plan exceeds 16 MiB")
    return json.loads(data.decode("utf-8-sig"), object_pairs_hook=unique)


def plan_dates(plan, observed):
    fields = {"schema", "start", "end", "window", "expected", "observed"}
    if not isinstance(plan, dict) or set(plan) != fields or plan["schema"] != "session-lens.plan.v1":
        raise ValueError("expected a session-lens.plan.v1 document")
    start, end = iso(plan["start"]), iso(plan["end"])
    if start > end or type(plan["window"]) is not int or not 2 <= plan["window"] <= 1_000_000:
        raise ValueError("invalid plan range or window")
    for key in ("expected", "observed"):
        days = plan[key]
        if not isinstance(days, list):
            raise ValueError(f"plan {key} must be an array")
        previous = None
        for text in days:
            day = iso(text)
            if not start <= day <= end or (previous and previous >= day):
                raise ValueError(f"plan {key} must be strictly increasing and in range")
            previous = day
    in_range = [d for d in observed if plan["start"] <= d <= plan["end"]]
    if in_range != plan["observed"]:
        raise ValueError("CSV dates no longer match this plan. Run Session Lens again.")
    return plan["expected"]


def mean(values):
    try:
        return fmean(values)
    except OverflowError:
        # A mean may be finite even when the sum exceeds binary64.
        scale = max(values)
        return scale * fmean(x / scale for x in values)


# All finite binary64 prices are integer multiples of 2**-1074. An exact
# sliding total avoids subtractive cancellation after an outlier rolls out.
# This takes constant work per day even for a large look-back window.
UNIT = 1 << 1074


def units(price):
    numerator, denominator = price.as_integer_ratio()
    return numerator << (1075 - denominator.bit_length())


def from_window(first, last, total, width):
    drift = last + (last - first) / (width - 1)
    if not math.isfinite(drift):
        raise ValueError("endpoint drift is outside the supported numeric range")
    return {"last_close": last, "window_mean": total / (width * UNIT), "window_drift": drift}


def predict(history):
    if len(history) < 2:
        raise ValueError("need at least two observations")
    return from_window(history[0], history[-1], sum(map(units, history)), len(history))


def score(trials):
    scores = {}
    if not trials:
        return scores
    reference = [abs(t["observed"] - t["predicted"]["last_close"]) for t in trials]
    for model in trials[0]["predicted"]:
        errors = [abs(r["predicted"][model] - r["observed"]) for r in trials]
        peak = max(errors)
        if not math.isfinite(peak):
            raise ValueError("error is outside the supported numeric range")
        rmse = peak * math.sqrt(fmean((x / peak) ** 2 for x in errors)) if peak else 0.0
        paired = {"lower": 0, "equal": 0, "higher": 0}
        for error, baseline in zip(errors, reference):
            paired["lower" if error < baseline else "higher" if error > baseline else "equal"] += 1
        scores[model] = {"mae": mean(errors), "rmse": rmse, "absolute_error_vs_last_close": paired}
    return scores


def evaluate(rows, window=None, *, plan=None):
    if window is not None and (type(window) is not int or window < 2):
        raise ValueError("window must be an integer of 2 or more")
    by_day = {}
    previous = None
    for day, price in rows:
        if type(day) is not date or (previous and day <= previous):
            raise ValueError("dates must strictly increase")
        if type(price) not in (float, int) or not math.isfinite(price) or price <= 0:
            raise ValueError("prices must be positive finite numbers")
        by_day[day.isoformat()] = float(price)
        previous = day
    if plan is None:
        dates = list(by_day)
        window = window if window is not None else 5
        if len(dates) <= window:
            raise ValueError("supply at least window + 1 prices")
    else:
        dates = plan_dates(plan, by_day)
        if window is not None and window != plan["window"]:
            raise ValueError("--window disagrees with the session plan")
        window = plan["window"]

    # A gap resets the consecutive history. A holiday quote never substitutes
    # for a missing expected day, even when the CSV row count is unchanged.
    trials, excluded = [], []
    consecutive = 0
    total = 0
    for i, day in enumerate(dates):
        missing = day not in by_day
        if i >= window:
            if missing or consecutive < window:
                excluded.append({"date": day, "missing_target": missing,
                                 "missing_history": consecutive < window})
            else:
                prediction = from_window(by_day[dates[i-window]], by_day[dates[i-1]], total, window)
                trials.append({"date": day, "train_from": dates[i-window], "train_through": dates[i-1],
                               "observed": by_day[day], "predicted": prediction})
        if missing:
            consecutive = total = 0
        else:
            if consecutive >= window:
                total -= units(by_day[dates[i-window]])
            total += units(by_day[day])
            consecutive += 1
    next_value = (from_window(by_day[dates[-window]], by_day[dates[-1]], total, window)
                  if consecutive >= window else None)
    result = {"window": window, "folds": len(trials), "scores": score(trials),
              "trials": trials, "next_observation": next_value}
    if plan is not None:
        result["coverage"] = {
            "start": plan["start"], "end": plan["end"], "planned_folds": max(0, len(dates) - window),
            "excluded": excluded, "missing": [d for d in dates if d not in by_day],
            "ignored_unexpected": sorted(set(plan["observed"]) - set(dates)),
        }
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prices", help="CSV with strictly increasing date,close")
    parser.add_argument("--window", type=int, help="past observations to use (default 5 or the plan window)")
    parser.add_argument("--plan", help="Session Lens dates-only plan JSON, or - for stdin")
    args = parser.parse_args()
    try:
        plan = load_plan(args.plan) if args.plan is not None else None
        if args.plan is not None and plan is None:
            raise ValueError("expected a session plan, got null")
        report = evaluate(load_prices(args.prices), args.window, plan=plan)
        print(json.dumps(report, indent=2, allow_nan=False))
    except (ValueError, OSError, OverflowError, csv.Error, RecursionError) as err:
        parser.exit(2, f"closecast: {err}\n")


if __name__ == "__main__":
    main()
