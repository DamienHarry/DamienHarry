import tempfile
import unittest
from datetime import date, timedelta
from pathlib import Path
from closecast import evaluate, load_prices


class WalkForwardTests(unittest.TestCase):
    def series(self, prices):
        return [(date(2025, 1, 1) + timedelta(days=i), p) for i, p in enumerate(prices)]

    def test_linear_drift(self):
        report = evaluate(self.series([3, 5, 7, 9, 11]), 2)
        self.assertEqual(report["scores"]["window_drift"]["mae"], 0)
        self.assertEqual(report["scores"]["last_close"]["rmse"], 2)
        self.assertEqual(report["next_observation"]["window_drift"], 13)

    def test_future_outlier_cannot_change_previous_predictions(self):
        before = evaluate(self.series([1, 5, 4, 6]), 2)["trials"]
        after = evaluate(self.series([1, 5, 400, 6]), 2)["trials"]
        self.assertEqual(before[0]["predicted"], after[0]["predicted"])
        self.assertEqual(before[0]["train_through"], "2025-01-02")

    def test_invalid_window(self):
        with self.assertRaises(ValueError):
            evaluate(self.series([10, 11]), 2)

    def test_out_of_order_duplicate_and_nonfinite(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "prices.csv"
            for row in ["2024-12-31,7", "2025-01-01,8", "2025-01-02,nan"]:
                path.write_text("date,close\n2025-01-01,10\n" + row)
                with self.subTest(row=row), self.assertRaises(ValueError):
                    load_prices(path)

    def test_paired_error_counts_explain_why_more_wins_can_still_lose_on_mae(self):
        report = evaluate(load_prices(Path(__file__).with_name('example.csv')), 3)
        drift = report["scores"]["window_drift"]
        self.assertGreater(drift["mae"], report["scores"]["last_close"]["mae"])
        self.assertEqual(drift["absolute_error_vs_last_close"], {"lower": 5, "equal": 1, "higher": 3})

    def test_all_gap_patterns_agree_with_independent_slicing(self):
        from closecast import predict
        base = self.series([100, 102, 104, 78, 106, 108, 110])
        dates = [d.isoformat() for d, _ in base]
        for w in range(2, 8):
            for mask in range(128):
                rows = [pair for i, pair in enumerate(base) if (mask >> i) & 1]
                seen = [d.isoformat() for d, _ in rows]
                plan = {"schema": "session-lens.plan.v1", "window": w,
                        "start": dates[0], "end": dates[-1], "expected": dates, "observed": seen}
                report = evaluate(rows, plan=plan)
                included = [i for i in range(w, len(dates)) if set(dates[i-w:i+1]) <= set(seen)]
                self.assertEqual([e["date"] for e in report["trials"]], [dates[i] for i in included])
                for i, trial in zip(included, report["trials"]):
                    self.assertEqual(trial["predicted"], predict([x for d, x in base[i-w:i]]))
                self.assertEqual(report["folds"] + len(report["coverage"]["excluded"]), 7-w)
                self.assertEqual(report["next_observation"] is not None, set(dates[-w:]) <= set(seen))
                if not included:
                    self.assertEqual(report["scores"], {})

    def test_rolling_average_recovers_after_a_large_value_and_matches_exact_fractions(self):
        from fractions import Fraction
        import random
        rng = random.Random(14)
        prices = [1e120, 0.5, 1.5] + [rng.uniform(0.001, 9) * 10**rng.randint(-15, 15) for _ in range(100)]
        for width in [2, 3, 12, 37]:
            report = evaluate(self.series(prices), width)
            for i, trial in enumerate(report['trials'], width):
                expected = float(sum(map(Fraction, prices[i-width:i])) / width)
                self.assertEqual(trial['predicted']['window_mean'], expected)
        self.assertEqual(evaluate(self.series([1e308] * 8), 4)['scores']['window_mean']['mae'], 0.0)

    def test_calendar_alignment_excludes_replacement_holidays_and_stale_plans(self):
        import json
        root = Path(__file__).parent / "examples"
        plan = json.loads((root / 'plan.json').read_text(encoding="utf-8"))
        rows = load_prices(root / 'missing-early-close.csv')
        self.assertEqual(evaluate(rows, plan=plan)["folds"], 2)
        extra = sorted(rows + [(date(2026, 12, 25), 1_000_000)])
        with self.assertRaisesRegex(ValueError, 'no longer match'):
            evaluate(extra, plan=plan)
        other = {**plan, "observed": sorted(plan["observed"] + ["2026-12-25"])}
        report = evaluate(extra, plan=other)
        self.assertEqual(report["coverage"]["ignored_unexpected"], ["2026-12-25"])
        self.assertEqual(report["trials"], evaluate(rows, plan=plan)["trials"])
        for change in ({"window": True}, {"expected": plan["expected"][::-1]}, {"start": "20261221"},
                       {"expected": ["2026-12-22"] * 2}, {"eligible": True}):
            with self.assertRaises(ValueError):
                evaluate(rows, plan={**plan, **change})
        with self.assertRaisesRegex(ValueError, "disagrees"):
            evaluate(rows, 3, plan=plan)

    def test_rejects_flexible_dates_headers_and_invalid_rows(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "sample.csv"
            for sample in ["date,close,close\n2025-01-02,2,3", "date,close\n2025-01-02,3,4",
                           "date,close\n2025-W01-2,4", "date,close\n2025-01-01,1_000",
                           "date,close\n20250101,40"]:
                path.write_text(sample, encoding='utf8')
                with self.assertRaises(ValueError):
                    load_prices(path)
        for rows in [self.series([1, 2, 0]), self.series([1, 2, 3])[::-1], self.series([1, True, 4])]:
            with self.assertRaises(ValueError):
                evaluate(rows, 2)

    def test_cli_plan_stdin_and_duplicate_key_error(self):
        import json
        import sys
        import subprocess
        root = Path(__file__).resolve().parent
        args = [sys.executable, str(root / "closecast.py"), str(root / "examples/missing-early-close.csv"),
                "--plan", "-"]
        plan = (root / "examples/plan.json").read_bytes()
        result = subprocess.run(args, input=plan, capture_output=True)
        self.assertEqual(json.loads(result.stdout)["folds"], 2)
        for sample in [b'null', b'{"a":1,"a":2}', b'[', b'\xff', b'[]']:
            result = subprocess.run(args, input=sample, capture_output=True)
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, b'')
            self.assertNotIn(b'Traceback', result.stderr)
