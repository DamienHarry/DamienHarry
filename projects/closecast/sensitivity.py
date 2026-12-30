#!/usr/bin/env python3
"""Can recovering one missing price change which simple forecast has the lowest MAE?"""

import argparse
import csv
import json
import re
from collections import defaultdict
from fractions import Fraction as F
from itertools import combinations
from pathlib import Path

from closecast import NUMBER, load_plan, load_prices, plan_dates

MODELS = ("last_close", "window_mean", "window_drift")
MAX_DATES = 16000
MAX_RUN = 96
MAX_BYTES = 5_000_000
ZERO = F(0)


def decimal(raw):
    if (
        not isinstance(raw, str)
        or len(raw) > 96
        or not NUMBER.fullmatch(raw)
        or re.search(r"[Ee][+-]?\d{4,}", raw)
    ):
        raise ValueError("use a positive decimal price")
    x = F(raw)
    if x <= 0 or x > 10**12 or 10**12 % x.denominator:
        raise ValueError(
            "prices must fit 10^-12 through 10^12, with at most 12 decimal places"
        )
    return x


def parse_cap(raw):
    if not re.fullmatch(r"[0-9]{1,3}(?:\.[0-9]{1,2})?", raw) or F(raw) > 99:
        raise ValueError("use a cap from 0 to 99 in steps of 0.01 percentage points")
    return int(100 * F(raw))


def ratio(x):
    return f"{x.numerator}/{x.denominator}"


def allowed(values, k, cap_bps):
    """Check every anchor pair, and bound the hypothetical price at index k."""
    if type(cap_bps) is not int or not 0 <= cap_bps <= 9900:
        raise ValueError("invalid daily limit")
    if not 0 <= k < len(values) or values[k] is not None:
        raise ValueError("choose a missing session")
    down, up = 1 - F(cap_bps, 10000), 1 + F(cap_bps, 10000)
    prev = None
    lo = hi = None
    run = 0
    for i, value in enumerate(values):
        if value is None:
            run += 1
            if run > MAX_RUN:
                raise ValueError("choose at most 96 consecutive missing sessions")
            continue
        run = 0
        if prev is not None:
            width = i - prev
            if not values[prev] * down**width <= value <= values[prev] * up**width:
                raise ValueError("the cap conflicts with measured closes")
        if i < k:
            if i + MAX_RUN >= k:
                lo, hi = value * down ** (k - i), value * up ** (k - i)
        elif prev is None or prev < k:
            if i - k > MAX_RUN:
                raise ValueError("choose at most 96 consecutive missing sessions")
            a, b = value / up ** (i - k), value / down ** (i - k)
            lo = a if lo is None else max(a, lo)
            hi = b if hi is None else min(b, hi)
        prev = i
    if prev is None or lo is None or lo > hi:
        raise ValueError("at least one scheduled close is required")
    return lo, hi


def leaders(scores):
    if not scores:
        return []
    best = min(scores)
    return [model for model, x in zip(MODELS, scores) if x == best]


def terms(values, k, window):
    """Return the prior absolute-error totals and new residuals a*x+b.

    A zero placeholder contributes to sums only. The coefficient accounts
    for the selected close exactly once. Any other gap excludes the target.
    """
    before = [ZERO] * 3
    additions = []
    intact = 0
    total = ZERO
    last_gap = -1
    base = [x or ZERO for x in values]
    for i, y in enumerate(base):
        if values[i] is None and i != k:
            last_gap = i
        first = i - window
        if first >= 0:
            if last_gap < first:
                first_price = base[first]
                last_price = base[i - 1]
                constant = (
                    last_price - y,
                    total / window - y,
                    (window * last_price - first_price) / (window - 1) - y,
                )
                if first <= k <= i:
                    target = int(i == k)
                    latest = int(i - 1 == k)
                    earliest = int(first == k)
                    coefficient = (
                        F(latest - target),
                        F(int(k < i), window) - target,
                        F(window * latest - earliest, window - 1) - target,
                    )
                    additions.append((i, tuple(zip(coefficient, constant))))
                else:
                    intact += 1
                    for j, x in enumerate(constant):
                        before[j] += abs(x)
            total -= base[first]
        total += y
    return intact, before, additions


def curve(before, additions, low, high):
    """Sweep residual zeros in order, maintaining three absolute-error sums."""
    errors = list(before)
    slopes = [ZERO] * 3
    changes = defaultdict(lambda: [ZERO] * 3)
    for _, row in additions:
        for m, (a, b) in enumerate(row):
            v = a * low + b
            errors[m] += abs(v)
            slopes[m] += abs(a) if not v else (a if v > 0 else -a)
            if a:
                x = -b / a
                if low < x < high:
                    changes[x][m] += 2 * abs(a)
    points = [(low, tuple(errors))]
    for end in sorted([*changes, high]):
        start = points[-1][0]
        if start == end:
            continue
        # Between consecutive zeros each model is affine. Add all pairwise
        # crossings before asking who wins on each open piece or endpoint.
        cuts = {end}
        for i, j in combinations(range(3), 2):
            delta = slopes[i] - slopes[j]
            if delta:
                cross = start + (errors[j] - errors[i]) / delta
                if start < cross < end:
                    cuts.add(cross)
        for x in sorted(cuts):
            values = tuple(b + (x - start) * a for a, b in zip(slopes, errors))
            points.append((x, values))
        errors = list(points[-1][1])
        if end in changes:
            slopes = [a + b for a, b in zip(slopes, changes[end])]
    return points


def regions(points):
    parts = []

    def add(left, right, included, who):
        if parts and parts[-1]["winners"] == who:
            parts[-1].update(to=right, includeTo=included)
        else:
            parts.append(
                {
                    "from": left,
                    "to": right,
                    "includeFrom": included,
                    "includeTo": included,
                    "winners": who,
                }
            )

    for i, (x, totals) in enumerate(points):
        if i:
            prior, scores = points[i - 1]
            add(prior, x, False, leaders([u + v for u, v in zip(scores, totals)]))
        add(x, x, True, leaders(totals))
    return parts


def exact_scores(before, additions, x, n):
    if not n:
        return {}
    errors = list(before)
    for _, r in additions:
        for m, (a, b) in enumerate(r):
            errors[m] += abs(a * x + b)
    return dict(zip(MODELS, (v / n for v in errors)))


def analyze(rows, plan, cap_bps, chosen=None, probe=None):
    if len(rows) > MAX_DATES:
        raise ValueError("use at most 16000 price rows")
    by_day = {d.isoformat(): value for d, value in rows}
    if (
        len(by_day) != len(rows)
        or list(by_day) != sorted(by_day)
        or not all(isinstance(v, F) and v > 0 for v in by_day.values())
    ):
        raise ValueError("supply increasing dates with exact positive prices")
    days = plan_dates(plan, by_day)
    if not 2 <= len(days) <= MAX_DATES:
        raise ValueError("use 2 through 16000 scheduled dates")
    missing = [i for i, d in enumerate(days) if d not in by_day]
    if not missing:
        raise ValueError("no missing session to test")
    if chosen is None:
        if len(missing) != 1:
            raise ValueError("give --date when multiple sessions are missing")
        k = missing[0]
    elif chosen in days and chosen not in by_day:
        k = days.index(chosen)
    else:
        raise ValueError("choose a missing expected date")
    values = [by_day.get(d) for d in days]
    w = plan["window"]
    low, high = allowed(values, k, cap_bps)
    if probe is not None and not low <= probe <= high:
        raise ValueError("the trial price is outside the feasible range")
    intact, before, additions = terms(values, k, w)
    n = intact + len(additions)
    points = curve(before, additions, low, high) if n else []
    parts = regions(points)
    common = [m for m in MODELS if parts and all(m in r["winners"] for r in parts)]
    contenders = [m for m in MODELS if any(m in r["winners"] for r in parts)]
    info = {
        "schema": "closecast.sensitivity.v1",
        "window": w,
        "capBps": cap_bps,
        "planned": max(0, len(days) - w),
        "before": intact,
        "restored": len(additions),
        "after": n,
        "remainingGaps": len(missing) - 1,
        "status": "no-targets"
        if not n
        else "stable"
        if len(parts) == 1
        else "sensitive",
        "priorWinners": leaders(before) if intact else [],
        "alwaysAmongBest": common,
        "everAmongBest": contenders,
        "regionCount": len(parts),
    }
    full = {
        "date": days[k],
        "feasible": [ratio(low), ratio(high)],
        "restoredTargets": [days[i] for i, _ in additions],
        "priorMAE": {m: ratio(e / intact) for m, e in zip(MODELS, before)}
        if intact
        else {},
        "regions": [
            {**p, "from": ratio(p["from"]), "to": ratio(p["to"])} for p in parts
        ],
    }
    if probe is not None:
        mae = exact_scores(before, additions, probe, n)
        full["trial"] = {
            "close": ratio(probe),
            "mae": {m: ratio(v) for m, v in mae.items()},
            "winners": leaders(list(mae.values())),
        }
    return info, full, points


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "prices", type=Path, help="ordered UTF-8 date,close CSV with decimal prices"
    )
    parser.add_argument(
        "--plan", required=True, help="Session Lens date plan, or - for stdin"
    )
    parser.add_argument(
        "--date", help="missing YYYY-MM-DD, optional when exactly one close is absent"
    )
    parser.add_argument(
        "--cap",
        required=True,
        help="hypothetical two-sided one-session limit in percent",
    )
    parser.add_argument("--at", help="report MAE for one hypothetical decimal close")
    group = parser.add_mutually_exclusive_group()
    group.add_argument(
        "--counts", action="store_true", help="omit prices, dates and scores"
    )
    group.add_argument(
        "--svg", action="store_true", help="write a standalone SVG chart to stdout"
    )
    parser.add_argument(
        "--focus",
        nargs=2,
        metavar=("LOW", "HIGH"),
        help="price interval shown on the SVG only",
    )
    parser.add_argument(
        "--check", action="store_true", help="exit 1 for changing winners or no targets"
    )
    args = parser.parse_args(argv)
    if (args.focus and not args.svg) or (
        args.at is not None and (args.counts or args.svg)
    ):
        parser.error("use --focus with --svg, and --at only with the full JSON report")
    try:
        if not args.prices.is_file() or args.prices.stat().st_size > MAX_BYTES:
            raise ValueError("choose a regular CSV up to 5 MB")
        rows = load_prices(args.prices, parse_decimal=decimal, two_columns=True)
        plan = load_plan(args.plan)
        info, full, points = analyze(
            rows,
            plan,
            parse_cap(args.cap),
            args.date,
            decimal(args.at) if args.at is not None else None,
        )
        if args.svg:
            from score_plot import render

            viewport = tuple(map(decimal, args.focus)) if args.focus else None
            print(render(info, full, points, viewport))
        else:
            print(
                json.dumps(
                    info if args.counts else {**info, **full}, indent=2, allow_nan=False
                )
            )
    except (OSError, UnicodeError, csv.Error, RecursionError):
        parser.exit(2, "sensitivity: check UTF-8 inputs and file paths\n")
    except (ValueError, OverflowError) as error:
        parser.exit(2, f"sensitivity: {error}\n")
    return int(args.check and info["status"] != "stable")


if __name__ == "__main__":
    raise SystemExit(main())
