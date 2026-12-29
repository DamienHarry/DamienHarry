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

    def test_exact_contact_is_counted_once_and_later_crossings_are_disclosed(self):
        points = [(0, 0), (.001, 100), (.002, 200), (.004, 200), (.005, 300),
                  (.006, 450), (.007, 440)]
        result = analyze(points, .002, source_lines=[2, 4, 5, 9, 10, 12, 15])
        self.assertEqual(result["crossing_count"], 2)
        first = result["proof_point"]
        self.assertEqual(first["bracket_samples"], [3, 4])
        self.assertEqual(first["bracket_source_lines"], [5, 9])
        self.assertEqual(first["bracket_gaps_mpa"][1], 0)
        self.assertEqual(first["strain"], .004)
        self.assertEqual(first["fraction"], 1)

    def test_known_bilinear_solutions_for_400_measured_curves(self):
        import random
        rng = random.Random(84)
        for _ in range(400):
            stiffness = rng.uniform(45000, 225000)
            hardening = stiffness * rng.uniform(0.01, 0.35)
            transition = rng.uniform(.001, .003)
            intercept = rng.uniform(-10, 20)
            offset = rng.uniform(.001, .003)
            def measured(x):
                return intercept + stiffness * min(transition, x) + hardening * max(0, x-transition)
            points = [(x, measured(x)) for x in (0, transition/3, transition/2, transition, .009, .012)]
            result = analyze(points, transition, offset)
            analytic = transition + stiffness * offset / (stiffness - hardening)
            proof = result["proof_point"]
            self.assertAlmostEqual(proof["strain"], analytic, places=13)
            self.assertAlmostEqual(proof["stress_mpa"], measured(analytic), places=8)
            self.assertTrue(0 <= proof["fraction"] <= 1)
            self.assertEqual(result["crossing_count"], 1)

    def test_windows_preserve_primary_and_report_insufficient_data(self):
        from pathlib import Path
        from yieldtrace import compare_windows, load
        points = load(Path(__file__).with_name("example.csv"))
        result = compare_windows(points, .0015, [.0001, .001, .002, .008])
        self.assertEqual(result["proof_point"], analyze(points, .0015)["proof_point"])
        comparison = result["window_comparison"]
        self.assertIn("error", comparison["windows"][1])
        self.assertIsNone(comparison["windows"][-1]["stress_mpa"])
        self.assertAlmostEqual(comparison["observed_range_mpa"][1], 339.240506329114)
        with self.assertRaises(ValueError):
            compare_windows(points, .0015, [.0015])

    def test_physical_brackets_survive_multiline_fields_and_explicit_source_numbers(self):
        from io import StringIO
        from yieldtrace import read_curve
        text = 'strain,stress_mpa,note\n0,0,"top\nmore"\n.001,100,x\n.002,200,y\n.004,200,z\n'
        points, lines = read_curve(StringIO(text))
        self.assertEqual(lines, [2, 4, 5, 6])
        self.assertEqual(analyze(points, .002, source_lines=lines)["proof_point"]["bracket_source_lines"], [5,6])
        for bad in ["strain,strain,stress_mpa\n0,0,0", "strain,stress_mpa\n.1,NaN",
                    "strain,stress_mpa,source_line\n0,0,5\n.1,1,2", "strain,stress_mpa\n.1,1,2",
                    "strain,stress_mpa,source_line\n0,0,1.2"]:
            with self.assertRaises(ValueError):
                read_curve(StringIO(bad))

    def test_svg_is_a_static_plot_with_measurements_and_no_file_metadata(self):
        from plot import plot
        from xml.etree import ElementTree as ET
        from pathlib import Path
        from yieldtrace import load_curve
        points, lines = load_curve(Path(__file__).with_name("example.csv"))
        example = plot(points, analyze(points, .0015, source_lines=lines))
        self.assertEqual(ET.fromstring(example).tag, "{http://www.w3.org/2000/svg}svg")
        self.assertIn("336.84 MPa", example)
        self.assertIn("Source lines   7 / 8", example)
        for value in ["<script", "href=", "example.csv", "<foreignObject"]:
            self.assertNotIn(value, example)
        none = plot(points[:4], analyze(points[:4], .0015))
        self.assertIn("No crossing", none)
        self.assertNotIn("Source lines", none)

    def test_cli_stream_and_check_exit_codes(self):
        import subprocess
        from pathlib import Path
        import sys
        import json
        script = Path(__file__).with_name("yieldtrace.py")
        base = "strain,stress_mpa,source_line\n0,0,2\n0.001,100,3\n0.002,200,5\n"
        for extra, status in [("",1),("0.004,200,8\n",0),
                              ("0.004,200,8\n0.005,320,9\n0.006,330,10\n",1),("0.002,202,6\n",2)]:
            output = subprocess.run([sys.executable, str(script), "-", "--fit-end", ".002", "--check"],
                                    input=base+extra,capture_output=True,text=True)
            self.assertEqual(output.returncode,status,output.stderr)
            if status == 0:
                self.assertEqual(json.loads(output.stdout)["proof_point"]["bracket_source_lines"],[5,8])
            if status == 2:
                self.assertEqual(output.stdout, "")
