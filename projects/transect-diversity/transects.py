"""Summarize ecological field counts across sites with explicit sampling effort."""
import argparse
import csv
import itertools
import json
import math
from pathlib import Path


def load_sites(stream):
    reader=csv.DictReader(stream)
    if not reader.fieldnames or len(set(reader.fieldnames)) != len(reader.fieldnames) or not {"site","taxon","count"}.issubset(reader.fieldnames):
        raise ValueError("Expected unique headers including site,taxon,count.")
    sites={}
    for i,row in enumerate(reader,2):
        site=(row.get("site") or "").strip()
        taxon=(row.get("taxon") or "").strip()
        raw=(row.get("count") or "").strip()
        if None in row or not site or not taxon or not raw.isascii() or not raw.isdigit():
            raise ValueError(f"Invalid record on row {i}. Counts must be nonnegative integers.")
        counts=sites.setdefault(site,{})
        counts[taxon]=counts.get(taxon,0)+int(raw)
    if not sites or len(sites)>150:
        raise ValueError("Use between 1 and 150 sites.")
    if any(sum(s.values())>10_000_000 for s in sites.values()):
        raise ValueError("This implementation supports at most ten million observations per site.")
    return sites


def rarefied(counts, draw):
    total=sum(counts)
    if not 0<=draw<=total:
        raise ValueError("Rarefaction depth outside sample.")
    if draw==0:
        return 0.0
    expected=0.0
    for n in counts:
        if not n:
            continue
        if n+draw>total:
            expected+=1
        else:
            # Probability that all draws miss this taxon, using the shorter product.
            k,other=min(n,draw),max(n,draw)
            if k < 1000:
                log_miss=math.fsum(math.log1p(-other/(total-i)) for i in range(k))
            else:
                log_miss=(math.lgamma(total-other+1)-math.lgamma(total-other-k+1)
                          -math.lgamma(total+1)+math.lgamma(total-k+1))
            expected+=-math.expm1(min(0.0,log_miss))
    return expected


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
        relative=0.5*sum(abs(x.get(k,0)/na-y.get(k,0)/nb) for k in keys) if na and nb else None
        pairs.append({"sites":[a,b],"bray_curtis_counts":raw,"bray_curtis_proportions":relative})
    return {"rarefaction_depth":depth,"sites":summary,"pairs":pairs}


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv",type=Path)
    parser.add_argument("--depth",type=int)
    args=parser.parse_args()
    try:
        with args.csv.open(encoding="utf-8-sig",newline="") as f:
            print(json.dumps(compare_sites(load_sites(f),args.depth),ensure_ascii=False,indent=2))
    except (OSError,ValueError,csv.Error) as e:
        parser.exit(1,str(e)+"\n")
