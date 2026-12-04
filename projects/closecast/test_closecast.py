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
