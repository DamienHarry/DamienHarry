"""Reconstruct a long/cash moving-average rule with next-close execution and fees."""
import argparse
from collections import deque
import csv
from datetime import date
from decimal import Decimal, InvalidOperation
from fractions import Fraction
import json
import math
from pathlib import Path
import re

PRICE = re.compile(r"[+]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)(?:[eE][+-]?[0-9]+)?")


def checked_price(value):
    text = str(value)
    if len(text)>128 or not PRICE.fullmatch(text):
        raise ValueError("Expected a positive decimal price.")
    try:
        price = Decimal(text)
        if price <= 0 or not -324 <= price.adjusted() <= 308:
            raise ValueError("Price outside numeric range.")
        as_float = float(price)
        if not math.isfinite(as_float) or as_float <= 0:
            raise ValueError("Price outside numeric range.")
    except (InvalidOperation, OverflowError):
        raise ValueError("Price outside numeric range.") from None
    return price


def checked_day(day, previous):
    if (not isinstance(day,str) or len(day)!=10 or date.fromisoformat(day).isoformat()!=day
            or (previous is not None and day<=previous)):
        raise ValueError("Expected strictly increasing YYYY-MM-DD dates.")


def read_prices(stream):
    reader = csv.reader(stream,strict=True)
    header = next(reader,[])
    if (not all(header) or len(set(header))!=len(header)
            or not {"date","adj_close"}.issubset(header)):
        raise ValueError("Expected unique date,adj_close headers.")
    i, j = header.index("date"), header.index("adj_close")
    prices = []
    for row in reader:
        if len(row)!=len(header):
            raise ValueError(f"Wrong number of fields on line {reader.line_num}.")
        try:
            day = row[i]
            checked_day(day,prices[-1][0] if prices else None)
            prices.append((day,checked_price(row[j])))
        except ValueError:
            raise ValueError(f"Invalid price or non-increasing date on line {reader.line_num}.") from None
    return prices


def positive(value):
    if not math.isfinite(value) or value<=0:
        raise ValueError("Position value outside floating-point range.")
    return value


def replay(prices, window=20, fee_bps=10.0, initial=10000.0):
    if type(window) is not int or not 2<=window<len(prices):
        raise ValueError("Use a window of at least two and more rows than the window.")
    if (type(initial) not in (int,float) or type(fee_bps) not in (int,float)
            or not (0<=fee_bps<10000 and math.isfinite(initial) and initial>0)):
        raise ValueError("Invalid fee or starting capital.")
    fee = fee_bps / 10000
    cash, units = initial, 0.0
    first = float(checked_price(prices[0][1]))
    bench_units = positive(initial / (1+fee) / first)
    queue, total = deque(), Fraction(0)
    prev_signal = prev_day = None
    ledger = []
    peak, worst = initial, 0.0
    for day, raw in prices:
        checked_day(day,prev_day)
        value = checked_price(raw)
        p = float(value)
        pretrade = positive(cash+units*p)
        trade, charge = "hold", 0.0
        if prev_signal is True and units==0:
            units = positive(cash / (1+fee) / p)
            charge = units*p*fee
            cash = 0.0
            trade = "buy"
        elif prev_signal is False and units>0:
            charge = units*p*fee
            cash = positive(units*p-charge)
            units = 0.0
            trade = "sell"

        # Decide only after executing the previous signal. Compare the decimal
        # price against the exact rolling sum before rounding for display.
        exact = Fraction(value)
        if len(queue)==window:
            total -= queue.popleft()
        queue.append(exact)
        total += exact
        sma = signal = relation = precision = None
        if len(queue)==window:
            sma = float(total/window)
            scaled = exact*window
            relation = "above" if scaled>total else "below" if scaled<total else "equal"
            signal = relation=="above"
            if p == sma and relation != "equal":
                precision = {"decimal_close":str(value), "sma_fraction":str(total/window)}
        equity = positive(cash+units*p)
        peak = max(peak,equity)
        worst = min(worst,equity/peak-1)
        ledger.append(dict(date=day,adj_close=p,input_signal=prev_signal,trade=trade,fee=charge,
                           signal_date=prev_day if prev_signal is not None else None,
                           equity_before_trade=pretrade,equity=equity,position_after_close=int(units>0),
                           sma=sma,comparison=relation,signal_for_next_close=signal,
                           precision_note=precision,
                           benchmark_equity=positive(bench_units*p)))
        prev_signal, prev_day = signal, day

    return {"initial":initial,"fee_bps":fee_bps,"window":window,
            "strategy_return":positive(ledger[-1]["equity"]/initial)-1,
            "benchmark_return":positive(ledger[-1]["benchmark_equity"]/initial)-1,
            "max_drawdown":worst,"fees_paid":math.fsum(r["fee"] for r in ledger),
            "trades":sum(r["trade"]!="hold" for r in ledger),"ledger":ledger}


def orders(report):
    """Show each executed order and any trade still awaiting a future observation."""
    ledger = report["ledger"]
    def decision(row):
        return {"signal_date":row["date"], "signal_close":row["adj_close"],
                "sma":row["sma"], "comparison":row["comparison"], "precision_note":row["precision_note"],
                "trade":"buy" if row["signal_for_next_close"] else "sell"}
    filled = []
    for prior,current in zip(ledger,ledger[1:]):
        if current["trade"]=="hold":
            continue
        instruction = decision(prior)
        instruction.update(fill_date=current["date"], fill_close=current["adj_close"], fee=current["fee"],
                           close_move=positive(current["adj_close"]/prior["adj_close"])-1)
        filled.append(instruction)
    last = ledger[-1]
    pending = None
    if last["signal_for_next_close"] is not None and last["signal_for_next_close"]!=bool(last["position_after_close"]):
        pending = decision(last)
    return {"format":"close-to-close.orders/1",
            **{key:value for key,value in report.items() if key!="ledger"},
            "orders":filled,"pending":pending}


if __name__=="__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("csv",type=Path)
    parser.add_argument("--window",type=int,default=20)
    parser.add_argument("--fee-bps",type=float,default=10.0)
    parser.add_argument("--initial",type=float,default=10000)
    parser.add_argument("--orders-only",action="store_true",help="Pair signal and fill dates, including the pending order.")
    args = parser.parse_args()
    try:
        with args.csv.open(encoding="utf-8-sig",newline="") as f:
            report = replay(read_prices(f),args.window,args.fee_bps,args.initial)
        print(json.dumps(orders(report) if args.orders_only else report,indent=2,allow_nan=False))
    except (OSError,ValueError,OverflowError,csv.Error) as e:
        parser.exit(1,str(e)+"\n")
