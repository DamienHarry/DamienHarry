import unittest
from yieldtrace import analyze


class CurveTests(unittest.TestCase):
    def test_interpolated_yield(self):
        points = [(0, 5), (.001, 105), (.002, 205), (.003, 205), (.005, 205)]
        report = analyze(points, .002)
        self.assertAlmostEqual(report["elastic_modulus_gpa"], 100)
        self.assertAlmostEqual(report["fit_intercept_mpa"], 5)
        self.assertAlmostEqual(report["proof_point"]["strain"], .004)
        self.assertAlmostEqual(report["proof_point"]["stress_mpa"], 205)

    def test_no_crossing(self):
        self.assertIsNone(analyze([(0, 0), (.001, 10), (.002, 20)], .002)["proof_point"])

    def test_rejects_flat_descending_and_short_fits(self):
        for points in [[(0, 0), (.1, 0), (.2, 0)], [(0, 0), (.1, 1), (.05, 2)], [(0, 0), (.2, 1)]]:
            with self.subTest(points=points), self.assertRaises(ValueError):
                analyze(points, .2)

    def test_negative_offset(self):
        with self.assertRaises(ValueError):
            analyze([], .001, -.1)
