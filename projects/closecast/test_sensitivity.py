"""Offline regression and differential tests for sensitivity.py."""

import json
import random
import subprocess
import sys
import tempfile
import unittest
from datetime import date, timedelta
from fractions import Fraction as F
from pathlib import Path
from xml.etree import ElementTree as ET

from closecast import load_plan, load_prices
from score_plot import render
from sensitivity import MODELS, allowed, analyze, decimal, parse_cap, regions

ROOT = Path(__file__).resolve().parent
PRICES = ROOT / "examples/missing-early-close.csv"
PLAN = ROOT / "examples/plan.json"


def fixture(values, w=2):
    dates = [date(2026, 1, 5) + timedelta(days=i) for i in range(len(values))]
    rows = [(d, F(y)) for d, y in zip(dates, values) if y is not None]
    days = [d.isoformat() for d in dates]
    plan = {
        "schema": "session-lens.plan.v1",
        "expected": days,
        "observed": [d.isoformat() for d, _ in rows],
        "start": days[0],
        "end": days[-1],
        "window": w,
    }
    return rows, plan


def direct(values, w):
    scores = [F(0)] * 3
    n = 0
    for i in range(w, len(values)):
        block = values[i - w : i]
        if values[i] is None or None in block:
            continue
        guesses = [
            block[-1],
            sum(block) / w,
            block[-1] + (block[-1] - block[0]) / (w - 1),
        ]
        scores = [
            total + abs(values[i] - guess) for total, guess in zip(scores, guesses)
        ]
        n += 1
    return n, scores


def cli(*args):
    return subprocess.run(
        [
            sys.executable,
            "-B",
            "sensitivity.py",
            str(PRICES),
            "--plan",
            str(PLAN),
            *args,
        ],
        cwd=ROOT,
        capture_output=True,
        encoding="utf8",
        check=False,
    )


class TestSensitivity(unittest.TestCase):
    def setUp(self):
        self.prices = load_prices(PRICES, parse_decimal=decimal, two_columns=True)
        self.plan = load_plan(PLAN)

    def test_the_two_boundaries_each_preserve_exact_ties(self):
        info, full, _ = analyze(self.prices, self.plan, 3600, probe=F(108))
        self.assertEqual(
            {**info, **full}, json.loads((ROOT / "examples/mae.json").read_bytes())
        )
        self.assertEqual(full["trial"]["mae"], dict.fromkeys(MODELS, "12/5"))
        self.assertEqual(
            full["regions"][1],
            {
                "from": "102/1",
                "to": "102/1",
                "includeFrom": True,
                "includeTo": True,
                "winners": ["last_close", "window_drift"],
            },
        )
        self.assertEqual(full["feasible"], ["1325/17", "3536/25"])
        self.assertEqual(info["restored"], 3)
        self.assertEqual(info["priorWinners"], ["window_drift"])
        self.assertEqual(info["alwaysAmongBest"], [])

    def test_winners_at_and_just_to_either_side_of_crossings(self):
        a, b, c = MODELS
        for value, who in [
            ("78", [a]),
            ("101.999999999999", [a]),
            ("102", [a, c]),
            ("102.000000000001", [c]),
            ("107.999999999999", [c]),
            ("108", [a, b, c]),
            ("108.000000000001", [b]),
            ("141.44", [b]),
        ]:
            report = analyze(self.prices, self.plan, 3600, probe=F(value))[1]
            self.assertEqual(report["trial"]["winners"], who)
        with self.assertRaises(ValueError):
            analyze(self.prices, self.plan, 3600, probe=F("77.94"))
        exact = analyze(self.prices, self.plan, 3600, probe=F(78))[1]
        self.assertEqual(exact["trial"]["mae"]["window_drift"], "108/5")

    def test_other_gaps_still_exclude_targets(self):
        rows, plan = fixture([100, None, None, 105, 101, 98])
        with self.assertRaises(ValueError):
            analyze(rows, plan, 1000)
        info, full, _ = analyze(rows, plan, 1000, "2026-01-06")
        self.assertEqual(
            (info["before"], info["after"], info["remainingGaps"]), (1, 1, 1)
        )
        self.assertEqual(full["restoredTargets"], [])
        self.assertEqual(info["status"], "stable")
        info, full, _ = analyze(rows, plan, 1000, "2026-01-07")
        self.assertEqual((info["before"], info["restored"], info["after"]), (1, 1, 2))
        self.assertEqual(full["restoredTargets"], ["2026-01-09"])

    def test_no_targets_and_singular_domain(self):
        info, full, points = analyze(*fixture([None, 100], 4), 100, probe=F(100))
        self.assertEqual(info["status"], "no-targets")
        self.assertEqual(full["regions"], [])
        self.assertEqual(full["trial"]["winners"], [])
        with self.assertRaises(ValueError):
            render(info, full, points)
        info, full, points = analyze(*fixture([100, None, 100]), 0)
        self.assertEqual(info["alwaysAmongBest"], list(MODELS))
        self.assertEqual(len(points), 1)
        self.assertEqual(full["feasible"], ["100/1", "100/1"])
        with self.assertRaises(ValueError):
            render(info, full, points)

    def test_the_cap_also_applies_to_remote_anchors(self):
        rows, plan = fixture([None, 100, 105, 106, 200])
        with self.assertRaisesRegex(ValueError, "conflicts"):
            analyze(rows, plan, 1000)
        self.assertEqual(allowed([None, F(100), None], 0, 2000), (F(250, 3), F(125)))
        self.assertEqual(allowed([None, F(100), None], 2, 2000), (F(80), F(120)))
        with self.assertRaises(ValueError):
            allowed([None] * 97 + [F(100)], 0, 2000)

    def test_coverage_and_shape_checks(self):
        with self.assertRaises(ValueError):
            analyze(*fixture([100, 102]), 1000)
        with self.assertRaises(ValueError):
            analyze(self.prices[1:], self.plan, 3600)
        with self.assertRaises(ValueError):
            analyze(self.prices, self.plan, 3600, "2026-12-25")
        for raw in [
            "0",
            "1e-13",
            "1e10000",
            "1e000000002",
            "nan",
            "1/3",
            "1000000000001",
            "-9",
        ]:
            with self.assertRaises(ValueError):
                decimal(raw)
        self.assertEqual(decimal("1e-12"), F(1, 10**12))
        for raw in ["0.001", "99.01", "-1", "1e1"]:
            with self.assertRaises(ValueError):
                parse_cap(raw)
        self.assertEqual(parse_cap("35.89"), 3589)
        with tempfile.TemporaryDirectory() as folder:
            data = Path(folder) / "two.csv"
            data.write_text(
                "date,close,Adj Close\n2026-01-01,100,12\n", encoding="utf-8"
            )
            with self.assertRaises(ValueError):
                load_prices(data, parse_decimal=decimal, two_columns=True)

    def test_tied_lines_coalesce_and_isolated_ties_survive(self):
        curves = [(F(x), (F(1), F(1), F(v))) for x, v in [(1, 2), (2, 1), (3, 2)]]
        parts = regions(curves)
        self.assertEqual(len(parts), 3)
        self.assertEqual(parts[0]["winners"], list(MODELS[:2]))
        self.assertEqual(parts[1]["winners"], list(MODELS))
        self.assertFalse(parts[0]["includeTo"])
        self.assertFalse(parts[2]["includeFrom"])

    def test_simulation_compares_knots_and_interiors_with_direct_forecasts(self):
        rng = random.Random(1324)
        checks = 0
        for _ in range(90):
            n = rng.randrange(5, 20)
            w = rng.randrange(2, 7)
            values = [
                None if rng.random() < 0.08 else F(rng.randrange(91, 111))
                for _ in range(n)
            ]
            k = rng.randrange(n)
            values[k] = None
            rows, plan = fixture(values, w)
            info, full, points = analyze(rows, plan, 3000, plan["expected"][k])
            for i, (x, sums) in enumerate(points):
                probes = [(x, sums)]
                if i:
                    y, prev = points[i - 1]
                    probes.append(
                        ((x + y) / 2, [(a + b) / 2 for a, b in zip(prev, sums)])
                    )
                for price, errors in probes:
                    trial = values.copy()
                    trial[k] = price
                    count, exact = direct(trial, w)
                    self.assertEqual(count, info["after"])
                    self.assertEqual(exact, list(errors))
                    match = [
                        piece["winners"]
                        for piece in full["regions"]
                        if (
                            F(piece["from"]) < price
                            or piece["includeFrom"]
                            and F(piece["from"]) == price
                        )
                        and (
                            F(piece["to"]) > price
                            or piece["includeTo"]
                            and F(piece["to"]) == price
                        )
                    ]
                    self.assertEqual(
                        match, [[m for m, v in zip(MODELS, exact) if v == min(exact)]]
                    )
                    checks += 1
        self.assertGreater(checks, 400)

    def test_svg_viewport_keeps_both_winner_changes(self):
        info, full, points = analyze(self.prices, self.plan, 3600)
        svg = render(info, full, points, (F(99), F(111)))
        self.assertEqual(
            svg, (ROOT / "docs/mae.svg").read_text(encoding="utf-8").strip()
        )
        dom = ET.fromstring(svg)
        self.assertEqual(len(dom.findall(".//{*}polyline")), 3)
        self.assertEqual(len(dom.findall(".//{*}circle")), 2)
        self.assertNotIn("script", svg)
        with self.assertRaises(ValueError):
            render(info, full, points, (F(98), F(98)))

    def test_cli_counts_and_exits(self):
        p = cli("--cap", "36", "--counts", "--check")
        self.assertEqual(p.returncode, 1)
        self.assertEqual(json.loads(p.stdout)["status"], "sensitive")
        for needle in ("2026-", "feasible", "regions", "priorMAE", "trial"):
            self.assertNotIn(needle, p.stdout)
        self.assertEqual(cli("--cap", "2", "--check").returncode, 0)
        self.assertEqual(cli("--cap", "1", "--check").returncode, 2)
        self.assertEqual(cli("--cap", "36", "--at", "94", "--counts").returncode, 2)
        self.assertEqual(cli("--cap", "36", "--focus", "99", "111").returncode, 2)
        self.assertEqual(cli("--cap", "36", "--svg").returncode, 0)


if __name__ == "__main__":
    unittest.main()
