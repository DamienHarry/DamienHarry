import csv
import io
import math
import random
import unittest
from fractions import Fraction
from pathlib import Path
from xml.etree import ElementTree

from transects import effort_curve, load_sites, rarefied, svg

HERE = Path(__file__).resolve().parent


class EffortTests(unittest.TestCase):
    def setUp(self):
        with (HERE / "crossing.csv").open() as f:
            self.sites = load_sites(f)

    def test_direction_changes_only_between_reported_samples(self):
        curve = effort_curve(self.sites,list(range(1,11)))
        self.assertEqual(curve["reversals"],[{"sites":["Even","Patchy"],"from_depth":4,
                         "to_depth":5,"higher_before":"Even","higher_after":"Patchy"}])
        self.assertEqual(curve["empty_sites"],["Control"])
        self.assertEqual(curve["expected_richness"]["Even"][-1],2)
        self.assertEqual(curve["expected_richness"]["Patchy"][-1],3)
        coarse = effort_curve(self.sites,[1,2,10])["reversals"][0]
        self.assertEqual((coarse["from_depth"],coarse["to_depth"]),(2,10))

    def test_ties_and_unknown_depth(self):
        same = {"a":{"x":5,"y":5},"b":{"z":5,"y":5}}
        self.assertEqual(effort_curve(same,[1,5,10])["reversals"],[])
        for depths in ([], [2], [1,1], [2,1], [1,11], [False,1], [0,1], [1,2.0]):
            with self.subTest(depths=depths), self.assertRaises(ValueError):
                effort_curve(self.sites,depths)
        with self.assertRaises(ValueError):
            effort_curve({"a":{"x":0}},[1,2])

    def test_300_random_curves_against_exact_hypergeometric_values(self):
        rng = random.Random(410)
        for _ in range(300):
            sites = {name:{str(t):rng.randint(0,9) for t in range(6)} for name in ("A","B")}
            for counts in sites.values():
                counts["base"]=2
            depths = list(range(1,1+min(sum(row.values()) for row in sites.values())))[:32]
            result = effort_curve(sites,depths)
            for site,row in sites.items():
                total = sum(row.values())
                last = 0
                for d,r in zip(depths,result["expected_richness"][site]):
                    exact = sum(1-Fraction(math.comb(total-x,d),math.comb(total,d))
                                for x in row.values())
                    self.assertAlmostEqual(r,float(exact),places=12)
                    self.assertGreaterEqual(r+1e-12,last)
                    last = r

    def test_large_counts_and_iterators(self):
        self.assertAlmostEqual(rarefied(iter([1,9999999]),2000),1.0002,places=12)
        self.assertAlmostEqual(rarefied([5000000,5000000],10000),2)
        self.assertEqual(rarefied([1000000,0],1),1)
        for counts in ([-1,2],[True],[1.5]):
            with self.assertRaises(ValueError):
                rarefied(counts,1)

    def test_figure_is_reproducible_and_cannot_inject_markup(self):
        curve = effort_curve(self.sites,list(range(1,11)))
        self.assertEqual(svg(curve)+"\n",(HERE/"crossing.svg").read_text())
        label = 'A <image>&"'
        curve = effort_curve({label:{"a":2},"Y":{"b":3}},[1,2])
        image = svg(curve)
        self.assertNotIn("<image>",image)
        doc = ElementTree.fromstring(image)
        self.assertIn(label,list(doc.itertext()))
        self.assertEqual(len(doc.findall('.//{*}circle')),4)
        with self.assertRaises(ValueError):
            svg(effort_curve({str(i):{"x":3} for i in range(9)},[1,2]))

    def test_partial_or_unterminated_rows_are_rejected(self):
        for line in ('A,x,1','"A,x,1,2','A\0,x,1,2'):
            with self.assertRaises((ValueError,csv.Error)):
                load_sites(io.StringIO("site,taxon,count,block\n"+line+"\n"))
