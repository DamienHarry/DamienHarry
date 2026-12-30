"""Draw a self-contained chart of exact MAE curves. Only display coordinates round."""

import math
from fractions import Fraction as F

STYLES = {
    "last_close": ("Last close", "#006653", ""),
    "window_mean": ("Mean", "#a33f0c", "10 5"),
    "window_drift": ("Drift", "#4f43a0", "3 5"),
}


def _format(number):
    if not number:
        return "0"
    return f"{float(number):.5g}"


def _height(top):
    if not top:
        return F(1)
    # Four to six readable horizontal intervals.
    scale = F(10) ** math.floor(math.log10(float(top)))
    step = next(
        s * scale / 10
        for s in [2, 3, 4, 5, 6, 8, 10, 15, 20]
        if 5 * s * scale / 10 >= top
    )
    return step * 5


def _at(points, x):
    for i, (end, values) in enumerate(points):
        if x == end:
            return values
        if x < end:
            start, prev = points[i - 1]
            w = (x - start) / (end - start)
            return tuple(a + w * (b - a) for a, b in zip(prev, values))
    raise ValueError("price outside curve")


def render(summary, detail, points, focus=None):
    if not points:
        raise ValueError("no eligible targets to plot")
    lower, upper = points[0][0], points[-1][0]
    if lower == upper:
        raise ValueError("only one price is feasible, use JSON to inspect it")
    a, b = focus if focus else (lower, upper)
    if not lower <= a < b <= upper:
        raise ValueError(
            "choose a nonempty focus interval inside the possible price range"
        )
    knots = (
        [(a, _at(points, a))]
        + [(v, errors) for v, errors in points if a < v < b]
        + [(b, _at(points, b))]
    )
    count = summary["after"]
    ceiling = _height(max(max(values) for _, values in knots) / count)
    left, right, top, bottom = 95, 1005, 195, 435

    def x(price):
        return float(left + (right - left) * (price - a) / (b - a))

    def y(errors):
        return float(bottom - (bottom - top) * errors / count / ceiling)

    title = "Which baseline has the lowest MAE?"
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title desc" viewBox="0 0 1060 536" width="1060" height="536">',
        f'<title id="title">{title}</title>',
        f'<desc id="desc">Each curve shows mean absolute error for a possible close on {detail["date"]}. The band labels the best model between ties. Use the JSON report for exact intersections.</desc>',
        '<rect width="1060" height="536" rx="22" fill="#fafbf7"/>',
        '<g font-family="system-ui, sans-serif" fill="#183832">',
    ]

    def text(x, y, label, size=16, color="#183832", align="start", weight=500):
        out.append(
            f'<text x="{x:.2f}" y="{y:.2f}" text-anchor="{align}" fill="{color}" font-weight="{weight}" font-size="{size}">{label}</text>'
        )

    def line(x1, y1, x2, y2, color="#d1dcd4", width=1, dashes=""):
        dash = f' stroke-dasharray="{dashes}"' if dashes else ""
        out.append(
            f'<path d="M{x1:.2f} {y1:.2f}L{x2:.2f} {y2:.2f}" stroke="{color}" stroke-width="{width}"{dash}/>'
        )

    text(42, 39, "CLOSECAST    /    MAE SENSITIVITY", 15, "#34675a", weight=700)
    text(
        1015,
        39,
        f"{detail['date']}  ·  ±{summary['capBps'] / 100:g}% limit  ·  {count} targets",
        16,
        "#405f57",
        "end",
    )
    text(42, 84, title, 31, weight=700)
    for i, (name, color, style) in enumerate(STYLES.values()):
        start = [624, 781, 908][i]
        line(start, 76, start + 28, 76, color, 4, style)
        text(start + 38, 82, name, 17, color, weight=650)
    text(76, 145, "Best", 15, "#466058", "end")
    text(76, 183, "MAE", 14, "#466058", "end")
    out.append(
        f'<rect x="{left}" y="117" width="{right - left}" height="43" fill="#455865"/>'
    )
    edges = set()
    for item in detail["regions"]:
        u, v = F(item["from"]), F(item["to"])
        for edge in [u, v]:
            if a < edge < b:
                edges.add(edge)
        u, v = max(u, a), min(v, b)
        if u >= v:
            continue
        name, color, _ = (
            STYLES[item["winners"][0]]
            if len(item["winners"]) == 1
            else ("Tie", "#455865", "")
        )
        width = x(v) - x(u)
        out.append(
            f'<rect x="{x(u):.2f}" y="117" width="{width:.2f}" height="43" fill="{color}"/>'
        )
        if width > len(name) * 11 + 20:
            text((x(u) + x(v)) / 2, 145, name, 17, "#ffffff", "middle", 650)
    for k in range(6):
        value = ceiling * k / 5
        loc = y(value * count)
        line(left, loc, right, loc)
        text(76, loc + 5, _format(value), 15, "#405f57", "end")
    for edge in sorted(edges):
        pos = x(edge)
        line(pos, 117, pos, 160, "#fafbf7", 2)
        line(pos, 164, pos, bottom, "#8d9b95", 1.4, "4 5")
    for k, (_, color, dash) in enumerate(STYLES.values()):
        sequence = " ".join(f"{x(v):.2f},{y(errors[k]):.2f}" for v, errors in knots)
        style = f' stroke-dasharray="{dash}"' if dash else ""
        out.append(
            f'<polyline points="{sequence}" stroke="{color}" fill="none" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"{style}/>'
        )
    coordinates = dict(knots)
    markers = []
    for edge in sorted(edges):
        pos = x(edge)
        if markers and pos - markers[-1] < 7:
            continue
        markers.append(pos)
        val = min(coordinates[edge])
        out.append(
            f'<circle cx="{pos:.2f}" cy="{y(val):.2f}" r="6" fill="#fafbf7" stroke="#173c32" stroke-width="3"/>'
        )
    labels = [a, b]
    for value in sorted(edges) + [a + (b - a) * k / 8 for k in range(1, 8)]:
        if all(abs(x(value) - x(v)) >= 100 for v in labels):
            labels.append(value)
    for v in sorted(labels):
        pos = x(v)
        line(pos, bottom, pos, bottom + 6, "#899e93", 1.5)
        text(pos, 465, _format(v), 16, "#183832", "middle", 700 if v in edges else 500)
    text(
        (left + right) / 2,
        508,
        "Hypothetical close"
        + ("  ·  selected interval" if focus else "  ·  full feasible interval"),
        17,
        "#37584d",
        "middle",
        600,
    )
    out.append("</g></svg>")
    return "\n".join(out)
