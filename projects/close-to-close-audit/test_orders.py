import csv
from datetime import date,timedelta
from decimal import Decimal
from fractions import Fraction
from io import StringIO
import random
import unittest

from backtest import read_prices, replay, orders


def sample(points):
    return [((date(2020,1,1)+timedelta(days=i)).isoformat(),p) for i,p in enumerate(points)]


class OrderTests(unittest.TestCase):
    def test_decimal_tie_stays_in_cash(self):
        points=sample([.1,.3,.2,.3])
        report=replay(points,3)
        self.assertEqual(report["ledger"][2]["comparison"],"equal")
        self.assertFalse(report["ledger"][2]["signal_for_next_close"])
        self.assertFalse(orders(report)["orders"])
        self.assertEqual(orders(report)["pending"]["trade"],"buy")

    def test_two_distinct_prices_with_the_same_display_value(self):
        points=read_prices(StringIO("date,adj_close\n2024-01-01,1\n"
                                   "2024-01-02,1.00000000000000001\n2024-01-03,1.01\n"))
        filled=orders(replay(points,2))["orders"][0]
        self.assertEqual(filled["signal_close"],filled["sma"])
        self.assertEqual(filled["comparison"],"above")
        evidence=filled["precision_note"]
        self.assertGreater(Fraction(evidence["decimal_close"]),Fraction(evidence["sma_fraction"]))

    def test_equity_marked_to_market_and_unfilled_order(self):
        points=sample([100,110,130,100])
        book=orders(replay(points,2,0,130))
        self.assertEqual(len(book["orders"]),1)
        first=book["orders"][0]
        self.assertEqual(first["signal_date"],points[1][0])
        self.assertEqual(first["fill_date"],points[2][0])
        self.assertEqual(first["fill_close"],130)
        self.assertAlmostEqual(first["close_move"],20/110)
        self.assertEqual(book["pending"]["trade"],"sell")
        self.assertNotIn("fill_date",book["pending"])
        self.assertAlmostEqual(book["strategy_return"],100/130-1)
        self.assertNotIn("ledger",book)

    def test_500_generated_ledgers_against_an_integer_window_oracle(self):
        rng=random.Random(157)
        for _ in range(500):
            cents=[rng.randint(50,110) for _ in range(rng.randint(5,36))]
            depth=rng.randint(2,len(cents)-1)
            points=sample([Decimal(x)/100 for x in cents])
            report=replay(points,depth,rng.choice([0,1,20,67]))
            events=orders(report)
            expected=[]
            invested=False
            for i in range(depth-1,len(cents)):
                value=cents[i]*depth
                total=sum(cents[i-depth+1:i+1])
                relation="above" if value>total else "below" if value<total else "equal"
                row=report["ledger"][i]
                self.assertEqual(row["comparison"],relation)
                self.assertAlmostEqual(row["equity_before_trade"]-row["fee"],row["equity"])
                trade=value>total
                if i==len(cents)-1:
                    self.assertEqual(bool(events["pending"]),trade!=invested)
                elif invested!=trade:
                    expected.append((points[i][0],points[i+1][0],"buy" if trade else "sell"))
                    invested=trade
            self.assertEqual(expected,[(r["signal_date"],r["fill_date"],r["trade"]) for r in events["orders"]])
            self.assertEqual(report["trades"],len(expected))
            self.assertAlmostEqual(sum(r["fee"] for r in events["orders"]),report["fees_paid"])

    def test_unrepresentable_numbers_and_bad_csv(self):
        for price in ("NaN","inf","2_000","1e-9999","1e99999","0","-1","1.1,2",'"2'):
            with self.subTest(price=price), self.assertRaises((ValueError,csv.Error)):
                read_prices(StringIO("date,adj_close\n2024-01-01,"+price+"\n"))
        with self.assertRaises(ValueError):
            read_prices(StringIO("date,adj_close,tag\n2024-01-01,1\n"))
        with self.assertRaises(ValueError):
            replay(sample([1,2,0,5]),2)
