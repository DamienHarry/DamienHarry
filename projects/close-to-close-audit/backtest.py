"""Reconstruct a long/cash moving-average rule with next-close execution and fees."""
import argparse
import csv
import json
import math
from collections import deque
from datetime import date
from pathlib import Path


def read_prices(stream):
    reader=csv.DictReader(stream)
    if not reader.fieldnames or len(set(reader.fieldnames))!=len(reader.fieldnames) or not {"date","adj_close"}.issubset(reader.fieldnames):
        raise ValueError("Expected date,adj_close headers.")
    prices=[]
    for i,row in enumerate(reader,2):
        if None in row or not row["date"] or not row["adj_close"]:
            raise ValueError(f"Missing date or adjusted close at row {i}.")
        day=date.fromisoformat(row["date"]).isoformat()
        p=float(row["adj_close"])
        if day!=row["date"] or not math.isfinite(p) or p<=0 or (prices and day<=prices[-1][0]):
            raise ValueError(f"Invalid price or non-increasing date on row {i}.")
        prices.append((day,p))
    return prices


def replay(prices, window=20, fee_bps=10.0, initial=10000.0):
    if type(window) is not int or not 2<=window<len(prices):
        raise ValueError("Use a window of at least two and more rows than the window.")
    if not (0<=fee_bps<10000 and math.isfinite(initial) and initial>0):
        raise ValueError("Invalid fee or starting capital.")
    fee=fee_bps/10000
    cash=initial
    units=0.0
    bench_units=initial/((1+fee)*prices[0][1])
    queue=deque(maxlen=window)
    prev_signal=None
    ledger=[]
    peak=initial
    worst=0.0
    for day,p in prices:
        pretrade=cash+units*p
        trade="hold"
        charge=0.0
        if prev_signal is True and units==0:
            units=cash/(p*(1+fee))
            charge=units*p*fee
            cash=0.0
            trade="buy"
        elif prev_signal is False and units>0:
            charge=units*p*fee
            cash=units*p-charge
            units=0.0
            trade="sell"
        queue.append(p)
        sma=math.fsum(queue)/window if len(queue)==window else None
        signal=p>sma if sma is not None else None
        equity=cash+units*p
        peak=max(peak,equity)
        worst=min(worst,equity/peak-1)
        ledger.append(dict(date=day,adj_close=p,input_signal=prev_signal,trade=trade,fee=charge,
                           equity_before_trade=pretrade,equity=equity,position_after_close=int(units>0),
                           sma=sma,signal_for_next_close=signal,benchmark_equity=bench_units*p))
        prev_signal=signal
    return {"initial":initial,"fee_bps":fee_bps,"window":window,
            "strategy_return":ledger[-1]["equity"]/initial-1,"benchmark_return":ledger[-1]["benchmark_equity"]/initial-1,
            "max_drawdown":worst,"fees_paid":math.fsum(r["fee"] for r in ledger),
            "trades":sum(r["trade"]!="hold" for r in ledger),"ledger":ledger}


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv",type=Path)
    parser.add_argument("--window",type=int,default=20)
    parser.add_argument("--fee-bps",type=float,default=10.0)
    parser.add_argument("--initial",type=float,default=10000)
    args=parser.parse_args()
    try:
        with args.csv.open(encoding="utf-8-sig",newline="") as f:
            print(json.dumps(replay(read_prices(f),args.window,args.fee_bps,args.initial),indent=2,allow_nan=False))
    except (OSError,ValueError,OverflowError,csv.Error) as e:
        parser.exit(1,str(e)+"\n")
