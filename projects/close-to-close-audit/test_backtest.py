import io
import unittest
from backtest import read_prices,replay

class BacktestTests(unittest.TestCase):
    rows=[("2025-01-%02d"%i,p) for i,p in enumerate([100,110,130,100,90,105,108],1)]
    def test_signal_and_execution_are_separate(self):
        r=replay(self.rows,2,0,130)
        self.assertEqual([x["trade"] for x in r["ledger"][:5]],["hold","hold","buy","hold","sell"])
        self.assertEqual([x["equity"] for x in r["ledger"][:5]],[130,130,130,100,90])
    def test_prefix_does_not_change(self):
        a=replay(self.rows[:4],2,15)["ledger"]
        b=replay(self.rows,2,15)["ledger"]
        self.assertEqual(a,b[:4])
        for row in b:
            self.assertAlmostEqual(row["equity_before_trade"]-row["fee"],row["equity"],places=7)
    def test_bad_input(self):
        with self.assertRaises(ValueError):read_prices(io.StringIO("date,adj_close\n2025-01-01,20\n2025-01-01,21"))
        with self.assertRaises(ValueError):replay(self.rows,10)
if __name__=="__main__": unittest.main()
