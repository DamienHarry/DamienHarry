"""A standalone SVG report built from numeric results, with no embedded scripts."""
from html import escape
import math

INK = "#13343f"
MUTED = "#47636d"
GRID = "#dbe4e6"
TEAL = "#006d67"
RUST = "#ad4825"


def number(x):
    if abs(x) < 1e-10:
        return "0" if x == 0 else f"{x:.2e}"
    if 1e-3 <= abs(x) < 1e5:
        return f"{x:.6f}".rstrip("0").rstrip(".")
    return f"{x:.3g}"


def ticks(lo, hi, target=5):
    """Prefer human-readable steps while keeping the measured bounds."""
    span = hi - lo
    if span < 1e-295:
        return [lo, hi]
    scale = 10.0 ** math.floor(math.log10(span / target))
    candidates = [factor * scale for factor in (1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10)]
    step = min(candidates, key=lambda value: abs(span / value - target))
    return [i * step for i in range(math.ceil(lo / step), math.floor(hi / step + 1e-10) + 1)]


def plot(points, report):
    if len(points) > 40_000:
        raise ValueError("SVG includes every sample. Use JSON above 40,000 samples.")
    slope = report["elastic_modulus_gpa"] * 1000
    intercept = report["fit_intercept_mpa"]
    shift = report["offset_strain"]
    proof = report["proof_point"]
    end = report["fit_end_strain"]
    found = report["crossing_count"]
    xmin = min(0, points[0][0])
    xmax = points[-1][0]
    ymin = min(0, min(y for _, y in points))
    ymax = max(0, max(y for _, y in points))
    ymax += 0.08 * (ymax - ymin)
    if not all(math.isfinite(x) and x > 0 for x in (xmax-xmin, ymax-ymin, slope)):
        raise ValueError("cannot draw these axes within the numeric range")
    left, right, top, bottom = 106, 686, 158, 476

    def X(v):
        return left + (v - xmin) / (xmax - xmin) * (right - left)

    def Y(v):
        return bottom - (v - ymin) / (ymax - ymin) * (bottom - top)

    def line(x1, y1, x2, y2, color=GRID, width=1, dash=""):
        pattern = f' stroke-dasharray="{dash}"' if dash else ""
        items.append(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" '
                     f'stroke="{color}" stroke-width="{width}"{pattern}/>')

    def text(x, y, label, size=15, tone=INK, weight=400, align="start"):
        items.append(f'<text x="{x:.2f}" y="{y:.2f}" fill="{tone}" font-size="{size}" '
                     f'font-weight="{weight}" text-anchor="{align}">{escape(str(label))}</text>')

    def dot(x, y, radius, fill, stroke="white", width=2):
        items.append(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{radius}" fill="{fill}" '
                     f'stroke="{stroke}" stroke-width="{width}"/>')

    title = "Offset proof stress"
    outcome = f"{proof['stress_mpa']:.5g} MPa" if proof else "No crossing"
    items = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="610" viewBox="0 0 1080 610" '
        'role="img" aria-labelledby="title desc" font-family="DejaVu Sans, Arial, sans-serif">',
        f'<title id="title">YieldTrace · {title}</title>',
        f'<desc id="desc">{len(points)} measured points. Fit ends at strain {end:g}. '
        f'Offset {shift:g}. {found} downward crossings. {outcome}.</desc>',
        '<rect width="1080" height="610" rx="20" fill="#f7faf9"/>',
        '<rect x="738" y="115" width="302" height="438" rx="18" fill="#e5f0ed"/>',
    ]
    text(46, 44, "YIELDTRACE", 15, TEAL, 700)
    text(46, 84, title, 32, INK, 700)
    text(1034, 49, f"{len(points):,} samples", 16, INK, 700, "end")
    text(1034, 77, f"Strain offset   {number(shift)}"+(f"  ({100 * shift:.4g}%)" if shift < 1 else ""), 15, MUTED, 400, "end")
    text(left, 132, "Engineering stress (MPa)", 15, MUTED, 600)
    items.append(f'<rect x="{X(0):.2f}" y="{top}" width="{X(min(end,xmax))-X(0):.2f}" '
                 f'height="{bottom-top}" fill="#e2f0e9"/>')
    for x in ticks(xmin, xmax, 4):
        line(X(x), top, X(x), bottom)
        text(X(x), bottom+26, f"{x:.4g}", 13, MUTED, 400, "middle")
    for y in ticks(ymin, ymax):
        line(left, Y(y), right, Y(y))
        text(left-12, Y(y)+5, f"{y:.4g}", 13, MUTED, 400, "end")
    line(left, bottom, right, bottom, MUTED)
    line(left, top, left, bottom, MUTED)
    text((left+right)/2, bottom+56, "Engineering strain (fraction)", 15, MUTED, 600, "middle")
    # Clip before scaling the offset and fitted lines. No off-canvas coordinates
    # are emitted even when the stiffness dwarfs the post-yield slope.
    for move, lo, hi, color, dash in ((0, 0, min(end, xmax), TEAL, "3 5"),
                                      (shift, xmin, xmax, RUST, "9 5")):
        a = max(lo, move + (ymin-intercept)/slope)
        b = min(hi, move + (ymax-intercept)/slope)
        if a < b:
            line(X(a), Y(slope*(a-move)+intercept), X(b), Y(slope*(b-move)+intercept),
                 color, 2.5, dash)
    path = " ".join(f"{X(x):.2f},{Y(y):.2f}" for x, y in points)
    items.append(f'<polyline points="{path}" fill="none" stroke="{INK}" '
                 'stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>')
    if len(points) <= 55:
        for x, y in points:
            dot(X(x), Y(y), 4.5, INK)
    if proof:
        px, py = X(proof["strain"]), Y(proof["stress_mpa"])
        line(px, py, px, bottom, RUST, 1.4, "4 4")
        for n in proof["bracket_samples"]:
            x, y = points[n-1]
            dot(X(x), Y(y), 5.2, "#ffffff", INK)
        dot(px, py, 7.5, RUST)
    text(763, 151, "FIRST CROSSING" if proof else "MEASURED RANGE", 14, TEAL, 700)
    text(763, 196, outcome, 24 if len(outcome) > 13 else 29, RUST if proof else INK, 700)
    text(763, 225, "Strain   " + number(proof["strain"]) if proof else "No extrapolation", 16, INK)
    line(763, 250, 1015, 250, "#bfd4ce")
    text(763, 280, "ELASTIC FIT", 14, TEAL, 700)
    text(763, 310, f"{report['elastic_modulus_gpa']:.5g} GPa", 20, INK, 700)
    text(763, 337, f"{report['fit_points']} points to {number(end)}", 14, MUTED)
    text(763, 361, f"RMSE   {report['fit_rmse_mpa']:.3g} MPa", 14, MUTED)
    line(763, 382, 1015, 382, "#bfd4ce")
    text(763, 414, "EVIDENCE", 14, TEAL, 700)
    if proof:
        text(763, 445, "Samples   " + " – ".join(map(str, proof["bracket_samples"])), 16, INK, 600)
        if "bracket_source_lines" in proof:
            lines = " / ".join(map(str, proof["bracket_source_lines"]))
            text(763, 474, "Source lines   " + lines, 14 if len(lines) < 17 else 10, MUTED)
    else:
        text(763, 445, "No measured bracket", 16, INK, 600)
    text(763, 518, "Review multiple crossings" if found > 1 else f"Downward crossings   {found}",
         15, RUST if found > 1 else INK, 600)
    line(107, 571, 139, 571, INK, 3)
    text(150, 576, "Measured", 14)
    items.append('<rect x="274" y="563" width="33" height="15" fill="#cee7db"/>')
    text(318, 576, "Fit interval", 14)
    line(464, 571, 500, 571, RUST, 2.5, "9 5")
    text(511, 576, "Offset line", 14)
    items.append("</svg>")
    svg = "\n".join(items)
    if any(token in svg.lower() for token in ('"inf"', '"-inf"', '"nan"')):
        raise ValueError("cannot draw these coordinates within the numeric range")
    return svg
