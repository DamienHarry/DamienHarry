"""Compare ecological count surveys at a shared individual sampling effort."""
import argparse
import csv
import json
import math
import re
import sys
from collections import Counter, defaultdict
from itertools import combinations


def load(path):
    sites = defaultdict(Counter)
    with open(path, newline="", encoding="utf-8-sig") as stream:
        rows = csv.DictReader(stream, strict=True)
        header = rows.fieldnames or []
        if len(set(header)) != len(header) or not {"site", "species", "count"}.issubset(header):
            raise ValueError("CSV requires unique headers including site,species,count")
        for row in rows:
            if None in row or any(v is None for v in row.values()):
                raise ValueError(f"wrong field count on line {rows.line_num}")
            site, species = [row[key].strip() for key in ("site", "species")]
            if not site or not species:
                raise ValueError(f"missing site or species on line {rows.line_num}")
            raw = row["count"].strip()
            if not re.fullmatch(r"[0-9]{1,10}", raw):
                raise ValueError(f"expected a nonnegative count on line {rows.line_num}")
            sites[site][species] += int(raw)
    return sites


def unique(pairs):
    obj = {}
    for key, value in pairs:
        if key in obj:
            raise ValueError("duplicate field in pooled report")
        obj[key] = value
    return obj


def load_pooled(path):
    """Read only the schema, labels, effort, totals and counts. Recompute metrics."""
    if path == "-":
        raw = sys.stdin.buffer.read(16 * 1024**2 + 1)
    else:
        with open(path, "rb") as stream:
            raw = stream.read(16 * 1024**2 + 1)
    if len(raw) > 16 * 1024**2:
        raise ValueError("pooled report exceeds 16 MiB")
    data = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique)
    if not isinstance(data, dict) or data.get("schema") != "quadrat-lens.pooled.v1":
        raise ValueError("expected a Quadrat Lens report created with --include-totals")
    names, sites, depth = data.get("taxa"), data.get("sites"), data.get("individuals")
    if (not isinstance(names, list) or not 1 <= len(names) <= 256
            or any(not isinstance(name, str) or not name.strip() for name in names)
            or len(names) != len(set(names))):
        raise ValueError("invalid taxon labels")
    if not isinstance(sites, list) or not 1 <= len(sites) <= 128 or type(depth) is not int or depth < 0:
        raise ValueError("invalid site list or effort")
    result = {}
    for site in sites:
        if not isinstance(site, dict):
            raise ValueError("expected a site object")
        label, counts = site.get("name"), site.get("pooled_counts")
        total = site.get("total_individuals")
        if not isinstance(label, str) or not label.strip() or label in result:
            raise ValueError("invalid or duplicate site name")
        if (not isinstance(counts, list) or len(counts) != len(names)
                or any(type(v) is not int or v < 0 for v in counts)
                or type(total) is not int or not depth <= total <= 100_000 or sum(counts) != total):
            raise ValueError("count totals disagree with the reported effort or site total")
        result[label] = dict(zip(names, counts))
    return result, depth


def expected_presence(total, count, depth):
    """1 minus hypergeometric miss probability, evaluated on the shorter product."""
    if (any(type(x) is not int for x in (total, count, depth)) or not 0 <= count <= total <= 1_000_000_000
            or not 0 <= depth <= total):
        raise ValueError("invalid population, count or draw size")
    # P(miss) <= exp(-count * depth / total). Below half a binary64
    # spacing at one, subtracting this bound already rounds to one.
    if depth > total - count or count*depth > 38*total:
        return 1.0
    small, large = sorted((count, depth))
    log_miss = math.fsum(math.log1p(-large / (total-i)) for i in range(small))
    return -math.expm1(log_miss)


def abundance(left, right, top):
    """Contrast raw counts and normalized shares on the same full surveys."""
    nx, ny = sum(left.values()), sum(right.values())
    rows = []
    for taxon in left.keys() | right.keys():
        x, y = left.get(taxon, 0), right.get(taxon, 0)
        raw, scaled = abs(x-y), abs(x*ny-y*nx)
        if raw or scaled:
            rows.append((taxon, x, y, raw, scaled))
    rows.sort(key=lambda r: (-r[4], -r[3], r[0]))
    distance = sum(r[3] for r in rows) / (nx+ny)
    relative = sum(r[4] for r in rows) / (2*nx*ny)
    return {
        "bray_curtis_counts": distance,
        "bray_curtis_proportions": relative,
        "taxa_with_differences": len(rows),
        "largest_share_changes": [
            {"species": k, "counts": [x, y], "count_contribution": raw / (nx+ny),
             "proportion_contribution": delta / (2*nx*ny)}
            for k, x, y, raw, delta in rows[:top]
        ],
    }


def summarize(sites, depth=None, *, explain=5, sites_only=False):
    if type(explain) is not int or not 0 <= explain <= 100:
        raise ValueError("choose 0 to 100 species to explain per pair")
    if any(type(v) is not int or v < 0 for counts in sites.values() for v in counts.values()):
        raise ValueError("counts must be nonnegative integers")
    totals = {site: sum(counts.values()) for site, counts in sites.items()}
    if totals and max(totals.values()) > 1_000_000_000:
        raise ValueError("more than one billion individuals in a site")
    if not totals or min(totals.values()) < 1:
        raise ValueError("every site needs at least one observed individual")
    depth = min(totals.values()) if depth is None else depth
    if type(depth) is not int or not 1 <= depth <= min(totals.values()):
        raise ValueError("depth must be between 1 and the smallest site total")
    output = []
    for site, total in sorted(totals.items()):
        counts = [c for c in sites[site].values() if c > 0]
        p = [c / total for c in counts]
        freq = Counter(counts)
        richness = math.fsum(m * expected_presence(total, c, depth) for c, m in freq.items())
        output.append({"site": site, "individuals": total, "observed_richness": len(p),
                       "effective_shannon_species": math.exp(-sum(v*math.log(v) for v in p)),
                       "effective_simpson_species": 1 / sum(v*v for v in p),
                       "expected_richness_at_depth": richness})
    pairs = []
    if sites_only:
        return {"depth": depth, "sites": output, "incidence_pairs": [], "pairs_omitted": True}
    if len(sites) > 256 or (len(sites)-1) * sum(map(len, sites.values())) > 5_000_000:
        raise ValueError("pair report is too large. Select fewer sites or use --sites-only")
    for left, right in combinations(sorted(sites), 2):
        lhs = {k for k, v in sites[left].items() if v > 0}
        rhs = {k for k, v in sites[right].items() if v > 0}
        shared, left_only, right_only = lhs & rhs, lhs - rhs, rhs - lhs
        a, b, c = len(shared), len(left_only), len(right_only)
        total_distance = (b+c) / (2*a+b+c)
        turnover = min(b,c) / (a+min(b,c))
        pairs.append({"sites": [left, right], "shared": sorted(shared),
                      "left_only": sorted(left_only), "right_only": sorted(right_only),
                      "sorensen": total_distance, "turnover": turnover,
                      "nestedness_component": total_distance-turnover,
                      "abundance": abundance(sites[left], sites[right], explain)})
    return {"depth": depth, "sites": output, "incidence_pairs": pairs}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("observations")
    parser.add_argument("--depth", type=int)
    parser.add_argument("--explain", type=int, default=5, help="largest share changes per pair (0 to 100)")
    parser.add_argument("--sites-only", action="store_true", help="skip quadratic pairwise output")
    parser.add_argument("--quadrat-report", action="store_true", help="read Quadrat Lens pooled JSON or -")
    args = parser.parse_args()
    try:
        if args.quadrat_report:
            sites, effort = load_pooled(args.observations)
            if args.depth is None and effort == 0:
                raise ValueError("choose a positive --depth when the original draw was zero")
            depth = effort if args.depth is None else args.depth
        else:
            sites, depth = load(args.observations), args.depth
        print(json.dumps(summarize(sites, depth, explain=args.explain, sites_only=args.sites_only),
                         indent=2, allow_nan=False))
    except (TypeError, OSError, ValueError, ArithmeticError, RecursionError, csv.Error) as err:
        parser.exit(2, f"canopy: {err}\n")
