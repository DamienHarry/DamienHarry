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
