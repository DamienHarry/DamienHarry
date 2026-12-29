"""Summarize ecological field counts across sites with explicit sampling effort."""
import argparse
import csv
import itertools
import json
import math
from collections import Counter
from html import escape
from pathlib import Path


def load_sites(stream):
    reader=csv.DictReader(stream,strict=True)
    if not reader.fieldnames or len(set(reader.fieldnames)) != len(reader.fieldnames) or not {"site","taxon","count"}.issubset(reader.fieldnames):
        raise ValueError("Expected unique headers including site,taxon,count.")
    sites={}
    for i,row in enumerate(reader,2):
        site=(row.get("site") or "").strip()
        taxon=(row.get("taxon") or "").strip()
        raw=(row.get("count") or "").strip()
        if (None in row or None in row.values() or not site or not site.isprintable()
                or not taxon or not raw.isascii() or not raw.isdigit()):
            raise ValueError(f"Invalid record on row {i}. Counts must be nonnegative integers.")
        counts=sites.setdefault(site,{})
        counts[taxon]=counts.get(taxon,0)+int(raw)
    if not sites or len(sites)>150:
        raise ValueError("Use between 1 and 150 sites.")
    if any(sum(s.values())>10_000_000 for s in sites.values()):
        raise ValueError("This implementation supports at most ten million observations per site.")
    return sites


def _expectation(freq, total, draw):
    if type(draw) is not int or not 0<=draw<=total:
        raise ValueError("Rarefaction depth outside sample.")
    if draw==0:
        return 0.0
    terms=[]
    for n, multiplicity in freq.items():
        if not n:
            continue
        # P(miss) <= exp(-n*draw/total). Beyond 40 the correction is
        # smaller than half the distance from 1.0 to its preceding float.
        if n+draw>total or n*draw>=40*total:
            terms.append(multiplicity)
        else:
            # Probability that all draws miss this taxon, using the shorter product.
            k,other=min(n,draw),max(n,draw)
            log_miss=math.fsum(math.log1p(-other/(total-i)) for i in range(k))
            terms.append(multiplicity * -math.expm1(log_miss))
    return math.fsum(terms)


def rarefied(counts, draw):
    freq=Counter(counts)
    if any(type(n) is not int or n<0 for n in freq):
        raise ValueError("Counts must be nonnegative integers.")
    total=sum(n*frequency for n,frequency in freq.items())
    return _expectation(freq,total,draw)


def compare_sites(sites, depth=None):
    totals={name:sum(v.values()) for name,v in sites.items()}
    nonempty=[n for n in totals.values() if n]
    if not nonempty:
        raise ValueError("At least one site must contain observations.")
    if depth is None:
        depth=min(nonempty)
    if type(depth) is not int or not 1<=depth<=min(nonempty):
        raise ValueError("Depth must fit every nonempty site.")
    summary={}
    for site,counts in sorted(sites.items()):
        n=totals[site]
        p=[x/n for x in counts.values() if x] if n else []
        h=-math.fsum(v*math.log(v) for v in p) if n else None
        summary[site]={"individuals":n,"observed_richness":len(p),"shannon_nats":h,
                       "effective_species":math.exp(h) if n else None,
                       "expected_richness_at_depth":rarefied(list(counts.values()),depth) if n else None}
    pairs=[]
    for a,b in itertools.combinations(sorted(sites),2):
        x,y=sites[a],sites[b]
        keys=x.keys()|y.keys()
        na,nb=totals[a],totals[b]
        raw=sum(abs(x.get(k,0)-y.get(k,0)) for k in keys)/(na+nb) if na+nb else None
        relative=sum(abs(x.get(k,0)*nb-y.get(k,0)*na) for k in keys)/(2*na*nb) if na and nb else None
        pairs.append({"sites":[a,b],"bray_curtis_counts":raw,"bray_curtis_proportions":relative})
    return {"rarefaction_depth":depth,"sites":summary,"pairs":pairs}


def effort_curve(sites, depths):
    """Report reversals between observed comparison depths, without interpolating a crossing."""
    if any(type(n) is not int or n < 0 for row in sites.values() for n in row.values()):
        raise ValueError("Counts must be nonnegative integers.")
    totals = {site:sum(row.values()) for site,row in sites.items()}
    active = sorted(site for site,n in totals.items() if n)
    if not active:
        raise ValueError("At least one site must contain observations.")
    limit = min(totals[site] for site in active)
    if not 2 <= len(depths) <= 32 or any(type(d) is not int or not 1 <= d <= limit for d in depths):
        raise ValueError(f"Choose 2–32 increasing depths from 1 to {limit}.")
    if sorted(set(depths)) != list(depths):
        raise ValueError("Draw depths must be increasing and unique.")
    series = {}
    for site in active:
        freq = Counter(sites[site].values())
        series[site] = [_expectation(freq,totals[site],d) for d in depths]
    changes = []
    for a,b in itertools.combinations(active,2):
        previous = None
        for d,x,y in zip(depths,series[a],series[b]):
            if math.isclose(x,y,rel_tol=1e-10,abs_tol=1e-12):
                continue
            higher = a if x > y else b
            if previous and previous[1] != higher:
                changes.append({"sites":[a,b], "from_depth":previous[0], "to_depth":d,
                                "higher_before":previous[1], "higher_after":higher})
            previous = (d,higher)
    return {"depths":list(depths), "expected_richness":series, "reversals":changes,
            "empty_sites":sorted(s for s,n in totals.items() if n==0)}


def svg(curve):
    depths, series = curve["depths"], curve["expected_richness"]
    colors = ("#00766a","#c84f23","#5252bc","#a13370","#376326","#7043a1","#865600","#006692")
    if len(series)>len(colors):
        raise ValueError("For SVG select up to eight nonempty sites. JSON supports more.")
    if any(len(s)>24 or not s.isprintable() for s in series):
        raise ValueError("Use labels up to 24 characters for SVG or export JSON.")
    height = 451 + 31*len(series)
    maximum = math.ceil(max(max(values) for values in series.values()))
    def x(d):
        return 85 + 714 * (d-depths[0]) / (depths[-1]-depths[0])
    def y(v):
        return 351 - 231 * v / maximum
    n_changes = len(curve["reversals"])
    empty = len(curve["empty_sites"])
    omitted = f"{empty} empty site" + ("" if empty==1 else "s") + " omitted"
    label = f"{n_changes} pairwise order changes"
    band = ""
    if n_changes == 1:
        change = curve["reversals"][0]
        lo, hi = change["from_depth"], change["to_depth"]
        label = f"One reversal between draws {lo} and {hi}"
        band = f'<rect x="{x(lo):.2f}" y="120" width="{x(hi)-x(lo):.2f}" height="231" fill="#fcebc8"/>'
    out = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 860 {height}" role="img" aria-labelledby="title desc">',
        '<title id="title">Expected species richness by sampling effort</title>',
        f'<desc id="desc">{len(series)} nonempty sites at {len(depths)} depths. {n_changes} pairwise order changes. Markers show requested draws.</desc>',
        f'<rect width="860" height="{height}" rx="16" fill="#f6f9f7"/>',
        '<g font-family="system-ui,sans-serif" fill="#18332e">',
        '<text x="37" y="46" font-size="25" font-weight="700">How many species would a sample contain?</text>',
        f'<text x="38" y="74" fill="#49625c" font-size="14">Without replacement  ·  {label}  ·  {omitted}</text>',
        '<text x="84" y="105" font-size="13" font-weight="600">Expected species</text>', band
    ]
    for i in range(5):
        v = maximum*i/4
        out.append(f'<path d="M85 {y(v):.2f} H799" fill="none" stroke="#ccdcd6"/>')
        out.append(f'<text x="72" y="{y(v)+5:.2f}" text-anchor="end" font-size="13">{v:g}</text>')
    step = max(1,math.ceil((len(depths)-1)/9))
    last = -100
    for d in depths[::step]:
        if x(d)-last<78 or 799-x(d)<78:
            continue
        last=x(d)
        out.append(f'<text x="{last:.2f}" y="375" text-anchor="middle" font-size="13">{d}</text>')
    out.append(f'<text x="799" y="375" text-anchor="middle" font-size="13">{depths[-1]}</text>')
    out.append('<text x="442" y="400" text-anchor="middle" font-size="13">Individuals drawn</text>')
    for i,(site,values) in enumerate(series.items()):
        color=colors[i]
        pattern=("", "8 4", "2 3", "9 4 2 4")[i%4]
        stroke=f'stroke="{color}" stroke-width="2.7"'+(f' stroke-dasharray="{pattern}"' if pattern else "")
        points=" ".join(f"{x(d):.2f},{y(v):.2f}" for d,v in zip(depths,values))
        out.append(f'<polyline points="{points}" fill="none" {stroke}/>')
        for d,v in zip(depths,values):
            out.append(f'<circle cx="{x(d):.2f}" cy="{y(v):.2f}" r="3.6" fill="white" stroke="{color}" stroke-width="2"><title>{escape(site)} · {d} draws · {v:.6g} species</title></circle>')
        pos=434+i*31
        out.append(f'<path d="M85 {pos} H128" {stroke}/>')
        out.append(f'<text x="144" y="{pos+5}" font-size="15">{escape(site)}</text>')
        out.append(f'<text x="799" y="{pos+5}" text-anchor="end" font-size="14">{values[0]:.3f} → {values[-1]:.3f}</text>')
    return "\n".join(out+["</g></svg>"])


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv",type=Path)
    choice = parser.add_mutually_exclusive_group()
    choice.add_argument("--depth",type=int)
    choice.add_argument("--curve",help="2–32 increasing integer depths, separated by commas")
    parser.add_argument("--format",choices=("json","svg"),default="json")
    args=parser.parse_args()
    try:
        with args.csv.open(encoding="utf-8-sig",newline="") as f:
            sites = load_sites(f)
        if args.curve is None and args.format=="svg":
            parser.error("--format svg needs --curve")
        report = (compare_sites(sites,args.depth) if args.curve is None
                  else effort_curve(sites,[int(n) for n in args.curve.split(",")]))
        print(svg(report) if args.format=="svg" else json.dumps(report,ensure_ascii=False,indent=2,allow_nan=False))
    except (OSError,ValueError,csv.Error) as e:
        parser.exit(1,str(e)+"\n")
