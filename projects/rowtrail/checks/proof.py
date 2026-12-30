"""Check a rowtrail-assignment/1 certificate, using Python 3 stdlib only.

The public instance is a graph. This checks the claimed minimum or
infeasibility of that instance. It cannot verify how a private sheet was
mapped to the graph. Re-export locally for that.
"""
import json
from pathlib import Path
import sys


def require(condition):
    if not condition:
        raise ValueError("Invalid assignment certificate.")


def number(value, upper):
    require(type(value) is int and 0 <= value < upper)
    return value


def vector(items, size, bound):
    require(type(items) is list and len(items) == size)
    return [number(n, bound) for n in items]


def unique(items, bound):
    require(type(items) is list and len(items) <= bound)
    checked = set(vector(items, len(items), bound))
    require(len(checked) == len(items))
    return checked


def verify(data):
    require(type(data) is dict and data["format"] == "rowtrail-assignment/1")
    width = number(data["width"], 360001)
    units = data["units"]
    require(type(units) is list and len(units) <= 120000)
    for options in units:
        require(type(options) is list and len(options) <= 3)
        for option in options:
            require(type(option) is list and len(option) == 2)
            number(option[0], width)
            number(option[1], 3)

    fields = {"format", "width", "units", "status"}
    if data["status"] == "blocked":
        require(set(data) == fields | {"shortage"})
        witness = data["shortage"]
        require(type(witness) is dict and set(witness) == {"units", "slots"})
        affected = unique(witness["units"], len(units))
        available = unique(witness["slots"], width)
        # Hall's condition fails, so no assignment can cover these units.
        require(available == {j for i in affected for j, _ in units[i]})
        require(len(available) < len(affected))
        return f"Blocked. {len(affected)} units have only {len(available)} targets."

    require(data["status"] == "optimal" and set(data) == fields | {"choice", "loss", "prices"})
    choice = vector(data["choice"], len(units), 3)
    prices = vector(data["prices"], width, 1000001)
    loss = number(data["loss"], 100001)
    used = set()
    cost = 0
    lower = -sum(prices)
    for options, selected in zip(units, choice):
        require(selected < len(options))
        target, penalty = options[selected]
        require(target not in used)
        used.add(target)
        cost += penalty
        # Every assignment pays at least this much after adding target
        # prices. Each nonnegative price may be charged at most once.
        lower += min(c + prices[j] for j, c in options)
    require(cost == lower == loss)
    return f"Optimal. Cost and lower bound both equal {cost}."


def no_duplicates(entries):
    result = dict(entries)
    require(len(result) == len(entries))
    return result


if __name__ == "__main__":
    if len(sys.argv) > 2:
        sys.exit("Usage: python3 checks/proof.py [proof.json]")
    try:
        size = 16 * 1024 * 1024
        if len(sys.argv) == 2:
            with Path(sys.argv[1]).open("rb") as source:
                raw = source.read(size + 1)
        else:
            raw = sys.stdin.buffer.read(size + 1)
        require(len(raw) <= size)
        print(verify(json.loads(raw.decode("utf-8-sig"), object_pairs_hook=no_duplicates)))
    except (KeyError, ValueError, OSError, RecursionError, TypeError):
        sys.exit("Invalid or unreadable assignment certificate.")
