"""Compare ecological count surveys at a shared individual sampling effort."""
import argparse
import csv
import json
import math
from collections import Counter, defaultdict
from itertools import combinations


def load(path):
    sites = defaultdict(Counter)
    with open(path, newline="", encoding="utf-8-sig") as stream:
        rows = csv.DictReader(stream)
        if not {"site", "species", "count"}.issubset(rows.fieldnames or []):
            raise ValueError("CSV requires site,species,count")
        for n, row in enumerate(rows, 2):
            site, species = [(row[key] or "").strip() for key in ("site", "species")]
            if not site or not species:
                raise ValueError(f"missing site or species on row {n}")
            count = int(row["count"])
            if count < 0:
                raise ValueError(f"negative count on row {n}")
            sites[site][species] += count
    return sites


def expected_presence(total, count, depth):
    """1 minus hypergeometric miss probability, evaluated on the shorter product."""
    if depth > total - count:
        return 1.0
    small, large = sorted((count, depth))
    log_miss = math.fsum(math.log1p(-large / (total-i)) for i in range(small))
    return -math.expm1(log_miss)


def summarize(sites, depth=None):
    totals = {site: sum(counts.values()) for site, counts in sites.items()}
    if not totals or min(totals.values()) < 1:
        raise ValueError("every site needs at least one observed individual")
    depth = min(totals.values()) if depth is None else depth
    if not 1 <= depth <= min(totals.values()):
        raise ValueError("depth must be between 1 and the smallest site total")
    output = []
    for site, total in sorted(totals.items()):
        counts = [c for c in sites[site].values() if c > 0]
        p = [c / total for c in counts]
        output.append({"site": site, "individuals": total, "observed_richness": len(p),
                       "effective_shannon_species": math.exp(-sum(v*math.log(v) for v in p)),
                       "effective_simpson_species": 1 / sum(v*v for v in p),
                       "expected_richness_at_depth": sum(expected_presence(total, c, depth) for c in counts)})
    pairs = []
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
                      "nestedness_component": total_distance-turnover})
    return {"depth": depth, "sites": output, "incidence_pairs": pairs}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("observations")
    parser.add_argument("--depth", type=int)
    args = parser.parse_args()
    try:
        print(json.dumps(summarize(load(args.observations), args.depth), indent=2))
    except (TypeError, OSError, ValueError, ArithmeticError) as err:
        parser.exit(2, f"canopy: {err}\n")
