"""Compare one-observation-ahead price baselines using only earlier observations."""
import argparse
import csv
import json
import math
from datetime import date
from pathlib import Path
from statistics import fmean


def load_prices(path):
    with Path(path).open(encoding="utf-8-sig", newline="") as stream:
        reader = csv.DictReader(stream)
        if not {"date", "close"}.issubset(reader.fieldnames or []):
            raise ValueError("CSV requires date,close columns")
        rows = []
        for number, row in enumerate(reader, 2):
            try:
                day = date.fromisoformat(row["date"])
                price = float(row["close"])
            except (TypeError, ValueError):
                raise ValueError(f"invalid date or close on row {number}") from None
            if not math.isfinite(price) or price <= 0:
                raise ValueError(f"price must be positive and finite on row {number}")
            if rows and day <= rows[-1][0]:
                raise ValueError(f"dates must strictly increase on row {number}")
            rows.append((day, price))
    return rows


def predict(history):
    # Project one observed session forward using the slope between window endpoints.
    return {"last_close": history[-1],
            "window_mean": fmean(history),
            "window_drift": history[-1] + (history[-1] - history[0]) / (len(history) - 1)}


def evaluate(rows, window=5):
    if window < 2 or len(rows) <= window:
        raise ValueError("supply at least window + 1 prices and a window of 2 or more")
    prices = [price for _, price in rows]
    trials = []
    for i in range(window, len(rows)):
        estimates = predict(prices[i - window:i])
        trials.append({"date": rows[i][0].isoformat(), "train_through": rows[i-1][0].isoformat(),
                       "observed": prices[i], "predicted": estimates})
    scores = {}
    for model in trials[0]["predicted"]:
        errors = [r["predicted"][model] - r["observed"] for r in trials]
        scores[model] = {"mae": fmean(map(abs, errors)),
                         "rmse": math.sqrt(fmean(e * e for e in errors))}
    return {"window": window, "folds": len(trials), "scores": scores, "trials": trials,
            "next_observation": predict(prices[-window:])}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prices", help="CSV with strictly increasing date,close")
    parser.add_argument("--window", type=int, default=5)
    args = parser.parse_args()
    try:
        print(json.dumps(evaluate(load_prices(args.prices), args.window), indent=2, allow_nan=False))
    except (ValueError, OSError, OverflowError) as err:
        parser.exit(2, f"closecast: {err}\n")


if __name__ == "__main__":
    main()
