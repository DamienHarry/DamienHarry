import itertools
import unittest
from canopy import expected_presence, summarize


class EcologyTests(unittest.TestCase):
    def test_rarefaction_matches_enumeration(self):
        individuals = "AABBC"
        for depth in range(1, 6):
            draws = list(itertools.combinations(individuals, depth))
            expected = sum(len(set(d)) for d in draws) / len(draws)
            actual = sum(expected_presence(5, individuals.count(s), depth) for s in set(individuals))
            self.assertAlmostEqual(actual, expected)

    def test_even_sites(self):
        r = summarize({"Marsh": {"A": 4, "B": 4}, "Ridge": {"C": 2, "D": 2}})
        self.assertEqual(r["depth"], 4)
        for site in r["sites"]:
            self.assertAlmostEqual(site["effective_shannon_species"], 2)
            self.assertAlmostEqual(site["effective_simpson_species"], 2)

    def test_uneven_effort_rejected(self):
        with self.assertRaises(ValueError):
            summarize({"A": {"oak": 1}}, 2)

    def test_empty_site(self):
        with self.assertRaises(ValueError):
            summarize({"A": {"oak": 0}})

    def test_subset_and_replacement_have_different_components(self):
        subset = summarize({"A":{"x":2}, "B":{"x":1,"y":1}})["incidence_pairs"][0]
        self.assertEqual(subset["turnover"], 0)
        self.assertAlmostEqual(subset["nestedness_component"], 1/3)
        separate = summarize({"A":{"x":4}, "B":{"y":1}})["incidence_pairs"][0]
        self.assertEqual(separate["turnover"], 1)
        self.assertEqual(separate["nestedness_component"], 0)
        self.assertEqual(separate["right_only"], ["y"])

    def test_identical_species_lists_can_hide_opposite_abundances(self):
        pair = summarize({"A":{"oak":9,"elm":1}, "B":{"oak":1,"elm":9}})["incidence_pairs"][0]
        self.assertEqual(pair["sorensen"], 0)
        self.assertEqual(pair["abundance"]["bray_curtis_counts"], 0.8)
        self.assertEqual(pair["abundance"]["bray_curtis_proportions"], 0.8)
        double = summarize({"A":{"oak":9,"elm":1}, "B":{"oak":18,"elm":2}})["incidence_pairs"][0]
        self.assertEqual(double["abundance"]["bray_curtis_counts"], 1/3)
        self.assertEqual(double["abundance"]["bray_curtis_proportions"], 0)

    def test_contributions_agree_with_exact_fractions_for_500_pairs(self):
        from fractions import Fraction
        import random
        rng = random.Random(486)
        for _ in range(500):
            x = {str(i):rng.randrange(16) for i in range(12)}
            y = {str(i):rng.randrange(16) for i in range(3,15)}
            a,b = sum(x.values()),sum(y.values())
            taxa = x.keys() | y.keys()
            expected = sum(abs(Fraction(x.get(k,0),a)-Fraction(y.get(k,0),b)) for k in taxa)/2
            pair = summarize({"x":x, "y":y}, explain=100)["incidence_pairs"][0]
            report = pair["abundance"]
            parts = report["largest_share_changes"]
            self.assertAlmostEqual(report["bray_curtis_proportions"],float(expected))
            self.assertAlmostEqual(sum(p["count_contribution"] for p in parts),report["bray_curtis_counts"])
            self.assertAlmostEqual(sum(p["proportion_contribution"] for p in parts),float(expected))
            self.assertAlmostEqual(pair["turnover"]+pair["nestedness_component"],pair["sorensen"])
            self.assertTrue(all(p["proportion_contribution"] >= q["proportion_contribution"]
                                for p,q in zip(parts,parts[1:])))

    def test_population_validation_and_probability_extremes(self):
        import math
        for n in range(1,25):
            for c in range(n+1):
                for k in range(n+1):
                    self.assertAlmostEqual(expected_presence(n,c,k),1-math.comb(n-c,k)/math.comb(n,k))
        self.assertEqual(expected_presence(1_000_000_000,500_000_000,300_000_000),1.0)
        for value in [True,-1,1.5,1_000_000_001]:
            with self.assertRaises(ValueError):
                summarize({"S":{"T":value}})
        self.assertTrue(summarize({"A":{"a":3},"B":{"b":2}}, sites_only=True)["pairs_omitted"])

    def test_pooled_report_recomputes_instead_of_accepting_saved_results(self):
        from canopy import load_pooled
        from tempfile import TemporaryDirectory
        from pathlib import Path
        import json
        site = {"name":"X","pooled_counts":[2,2],"total_individuals":4,"individual_richness":"9999"}
        data = {"schema":"quadrat-lens.pooled.v1","taxa":["A","B"],"sites":[site],"individuals":2}
        with TemporaryDirectory() as d:
            path = Path(d)/"pooled.json"
            path.write_text(json.dumps(data),encoding="utf-8")
            sites, depth = load_pooled(path)
            self.assertAlmostEqual(summarize(sites,depth)["sites"][0]["expected_richness_at_depth"],5/3)
            for changed in [{"taxa":["A","A"]},{"sites":[site,site]}, {"individuals":True},
                            {"sites":[{**site,"pooled_counts":[False,4]}]},
                            {"sites":[{**site,"total_individuals":8}]}]:
                path.write_text(json.dumps({**data,**changed}),encoding="utf-8")
                with self.assertRaises(ValueError):
                    load_pooled(path)

    def test_bad_input_never_silently_replaces_counts(self):
        from canopy import load
        from pathlib import Path
        import tempfile
        with tempfile.TemporaryDirectory() as folder:
            p=Path(folder)/"observations.csv"
            for sample in ["site,species,count,count\nA,X,2,5", "site,species,count\nA,X,1_0",
                           "site,species,count\nB,Birch", "site,species,count\nA,Elm,1,2"]:
                p.write_text(sample,encoding="utf-8")
                with self.assertRaises(ValueError):
                    load(p)
