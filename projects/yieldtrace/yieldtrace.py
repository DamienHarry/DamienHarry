"""Fit an elastic line and find an offset proof-stress crossing on a measured curve."""
import argparse
import csv
import json
import math
from statistics import fmean


def analyze(points, fit_end, offset=0.002):
    if not all(math.isfinite(x) for x in (fit_end, offset)) or fit_end <= 0 or offset <= 0:
        raise ValueError("fit-end and offset must be positive finite strain fractions")
    if any(not math.isfinite(x) or not math.isfinite(y) for x, y in points):
        raise ValueError("strain and stress must be finite")
    if any(b[0] <= a[0] for a, b in zip(points, points[1:])):
        raise ValueError("strain must strictly increase along a single loading branch")
    fit = [(x, y) for x, y in points if 0 <= x <= fit_end]
    if len(fit) < 3:
        raise ValueError("the elastic fit requires three points in [0, fit-end]")
    xm, ym = fmean(x for x, _ in fit), fmean(y for _, y in fit)
    slope = sum((x-xm)*(y-ym) for x, y in fit) / sum((x-xm)**2 for x, _ in fit)
    if slope <= 0:
        raise ValueError("expected positive stiffness in the elastic fit window")
    intercept = ym - slope*xm
    residuals = [y - (slope*x + intercept) for x, y in fit]
    def gap(x, y):
        return y - (slope*(x-offset) + intercept)
    proof = None
    for (x1, y1), (x2, y2) in zip(points, points[1:]):
        g1, g2 = gap(x1, y1), gap(x2, y2)
        if g1 > 0 and g2 <= 0:
            fraction = g1 / (g1-g2)
            strain = x1 + fraction*(x2-x1)
            if strain >= fit_end:
                proof = {"strain": strain, "stress_mpa": y1 + fraction*(y2-y1),
                         "bracket_strain": [x1, x2]}
                break
    return {"elastic_modulus_gpa": slope/1000, "fit_intercept_mpa": intercept,
            "fit_points": len(fit), "fit_end_strain": fit_end, "offset_strain": offset,
            "fit_rmse_mpa": math.sqrt(fmean(v*v for v in residuals)),
            "proof_point": proof, "peak_measured_stress_mpa": max(y for _, y in points)}


def load(path):
    with open(path, newline="", encoding="utf-8-sig") as stream:
        rows = csv.DictReader(stream)
        if not {"strain", "stress_mpa"}.issubset(rows.fieldnames or []):
            raise ValueError("CSV requires strain,stress_mpa")
        return [(float(r["strain"]), float(r["stress_mpa"])) for r in rows]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("curve")
    parser.add_argument("--fit-end", type=float, required=True, help="elastic region upper bound, strain fraction")
    parser.add_argument("--offset", type=float, default=0.002)
    args = parser.parse_args()
    try:
        print(json.dumps(analyze(load(args.curve), args.fit_end, args.offset), indent=2, allow_nan=False))
    except (ValueError, TypeError, ArithmeticError, OSError) as err:
        parser.exit(2, f"yieldtrace: {err}\n")
