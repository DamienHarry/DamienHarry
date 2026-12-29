"""Fit an elastic line and locate offset proof-stress crossings on a measured curve."""
import argparse
import csv
import io
import json
import math
import re
from statistics import fmean
import sys


def finite(number, label):
    if not math.isfinite(number):
        raise ValueError(f"{label} exceeds the supported numeric range")
    return number


def analyze(points, fit_end, offset=0.002, *, source_lines=None):
    if not all(math.isfinite(x) for x in (fit_end, offset)) or fit_end <= 0 or offset <= 0:
        raise ValueError("fit-end and offset must be positive finite strain fractions")
    if any(not math.isfinite(x) or not math.isfinite(y) for x, y in points):
        raise ValueError("strain and stress must be finite")
    if any(b[0] <= a[0] for a, b in zip(points, points[1:])):
        raise ValueError("strain must strictly increase along a single loading branch")
    if source_lines is not None and (len(source_lines) != len(points)
            or any(type(v) is not int or not 1 <= v <= 2**53-1 for v in source_lines)
            or any(b <= a for a, b in zip(source_lines, source_lines[1:]))):
        raise ValueError("source_line must be a strictly increasing positive integer")
    fit = [(x, y) for x, y in points if 0 <= x <= fit_end]
    if len(fit) < 3:
        raise ValueError("the elastic fit requires three points in [0, fit-end]")
    xm, ym = fmean(x for x, _ in fit), fmean(y for _, y in fit)
    spread = math.fsum((x-xm)**2 for x, _ in fit)
    if not spread:
        raise ValueError("elastic strains are too close to resolve")
    slope = finite(math.fsum((x-xm)*(y-ym) for x, y in fit) / spread, "slope")
    if slope <= 0:
        raise ValueError("expected positive stiffness in the elastic fit window")
    intercept = finite(ym - slope*xm, "intercept")
    residuals = [finite(y - (slope*x + intercept), "residual") for x, y in fit]
    peak_error = max(map(abs, residuals))
    rmse = peak_error * math.sqrt(fmean((x / peak_error)**2 for x in residuals)) if peak_error else 0.0

    def gap(x, y):
        predicted = finite(slope*(x-offset) + intercept, "offset stress")
        difference = finite(y - predicted, "offset gap")
        # Treat a measured point rounded onto the line as a single contact.
        tolerance = 8 * math.ulp(max(abs(y), abs(predicted), abs(intercept)))
        return 0.0 if abs(difference) <= tolerance else difference

    proof = None
    crossings = 0
    g1 = gap(*points[0])
    for i in range(1, len(points)):
        (x1, y1), (x2, y2) = points[i-1], points[i]
        g2 = gap(x2, y2)
        if g1 > 0 and g2 <= 0:
            scale = max(g1, -g2)
            fraction = (g1 / scale) / (g1 / scale - g2 / scale)
            strain = finite(x1*(1-fraction) + x2*fraction, "crossing strain")
            if strain >= fit_end:
                crossings += 1
                if proof is None:
                    proof = {
                        "strain": strain,
                        "stress_mpa": finite(y1*(1-fraction) + y2*fraction, "proof stress"),
                        "bracket_strain": [x1, x2],
                        "bracket_stress_mpa": [y1, y2],
                        "bracket_samples": [i, i+1],
                        "bracket_gaps_mpa": [g1, g2],
                        "fraction": fraction,
                    }
                    if source_lines is not None:
                        proof["bracket_source_lines"] = [source_lines[i-1], source_lines[i]]
        g1 = g2
    return {"elastic_modulus_gpa": slope/1000, "fit_intercept_mpa": intercept,
            "fit_points": len(fit), "fit_end_strain": fit_end, "offset_strain": offset,
            "fit_rmse_mpa": rmse, "crossing_count": crossings,
            "proof_point": proof, "peak_measured_stress_mpa": max(y for _, y in points)}


def compare_windows(points, fit_end, alternatives, offset=0.002, *, source_lines=None):
    """Keep the preselected primary window, including when another one fits better."""
    if len(alternatives) > 20 or len({fit_end, *alternatives}) != len(alternatives) + 1:
        raise ValueError("choose up to 20 distinct alternative fit ends")
    primary = analyze(points, fit_end, offset, source_lines=source_lines)
    if not alternatives:
        return primary
    rows, estimates = [], []
    for end in [fit_end, *alternatives]:
        if not math.isfinite(end) or end <= 0:
            raise ValueError("alternative fit ends must be positive and finite")
        record = {"fit_end_strain": end}
        try:
            report = primary if end == fit_end else analyze(points, end, offset, source_lines=source_lines)
            proof = report["proof_point"]
            record.update({key: report[key] for key in
                           ("fit_points", "elastic_modulus_gpa", "fit_rmse_mpa", "crossing_count")})
            record["stress_mpa"] = proof["stress_mpa"] if proof else None
            if proof:
                estimates.append(proof["stress_mpa"])
        except (ValueError, ArithmeticError) as exc:
            record["error"] = str(exc)
        rows.append(record)
    primary["window_comparison"] = {
        "windows": rows, "windows_with_estimate": len(estimates),
        "observed_range_mpa": [min(estimates), max(estimates)] if estimates else None,
    }
    return primary


def read_curve(stream):
    rows = csv.reader(stream, strict=True)
    fields = next(rows, [])
    if len(set(fields)) != len(fields) or not {"strain", "stress_mpa"}.issubset(fields):
        raise ValueError("CSV requires unique headers including strain,stress_mpa")
    x, y = fields.index("strain"), fields.index("stress_mpa")
    source = fields.index("source_line") if "source_line" in fields else None
    points, lines = [], []
    at = rows.line_num + 1
    for row in rows:
        line, at = at, rows.line_num + 1
        if not row:
            continue
        if len(row) != len(fields):
            raise ValueError(f"wrong number of fields at line {line}")
        try:
            pair = float(row[x]), float(row[y])
            if not all(math.isfinite(v) for v in pair) or any("_" in row[i] for i in (x, y)):
                raise ValueError()
            if source is not None:
                if not re.fullmatch("[1-9][0-9]{0,15}", row[source]):
                    raise ValueError()
                line = int(row[source])
        except (ValueError, OverflowError):
            raise ValueError(f"invalid measurement or source_line on CSV record {len(points)+1}") from None
        if lines and line <= lines[-1] or line > 2**53-1:
            raise ValueError("source_line must increase strictly and fit a safe integer")
        points.append(pair)
        lines.append(line)
    return points, lines


def load_curve(path):
    if path == "-":
        return read_curve(io.TextIOWrapper(sys.stdin.buffer, encoding="utf-8-sig", newline=""))
    with open(path, newline="", encoding="utf-8-sig") as stream:
        return read_curve(stream)


def load(path):
    return load_curve(path)[0]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("curve", help="CSV path or - for stdin")
    parser.add_argument("--fit-end", type=float, required=True, help="elastic region upper bound, strain fraction")
    parser.add_argument("--offset", type=float, default=0.002)
    parser.add_argument("--compare-fit-end", type=float, action="append", default=[],
                        help="also fit this upper bound in the JSON report (repeatable)")
    parser.add_argument("--format", choices=("json", "svg"), default="json")
    parser.add_argument("--check", action="store_true", help="exit 1 unless each requested fit has one crossing")
    args = parser.parse_args()
    if args.format == "svg" and args.compare_fit_end:
        parser.error("SVG draws one fit. Use JSON to compare windows.")
    try:
        points, lines = load_curve(args.curve)
        report = compare_windows(points, args.fit_end, args.compare_fit_end, args.offset, source_lines=lines)
        if args.format == "svg":
            from plot import plot
            print(plot(points, report))
        else:
            print(json.dumps(report, indent=2, allow_nan=False))
    except (ValueError, TypeError, ArithmeticError, OSError, csv.Error) as err:
        parser.exit(2, f"yieldtrace: {err}\n")
    windows = report.get("window_comparison", {}).get("windows", [report])
    return 1 if args.check and any(w.get("crossing_count") != 1 for w in windows) else 0


if __name__ == "__main__":
    raise SystemExit(main())
