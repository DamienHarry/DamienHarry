import unittest
from conform import Cue, conform, millis, parse_srt, serialize, stamp


class ConformTests(unittest.TestCase):
    def test_split_and_reorder(self):
        cues = [Cue(500, 2700, "A"), Cue(3000, 5000, "B")]
        self.assertEqual(conform(cues, [(3500,4500),(1000,2000),(2200,2500)]),
                         [Cue(0,1000,"B"), Cue(1000,2000,"A"), Cue(2000,2300,"A")])

    def test_boundaries_and_reused_ranges(self):
        cues = [Cue(100,200,"A"),Cue(200,300,"B")]
        self.assertEqual(conform(cues,[(0,100),(100,200),(100,200)]),
                         [Cue(100,200,"A"),Cue(200,300,"A")])

    def test_multiline_roundtrip(self):
        items = [Cue(100,3700099,"Line one\n第二行")]
        self.assertEqual(parse_srt(serialize(items).replace("\n","\r\n")), items)
        self.assertEqual(millis(stamp(100*3600000)),100*3600000)

    def test_invalid_ranges(self):
        for edits in [[], [(0,0)], [(-1,1)]]:
            with self.subTest(edits=edits), self.assertRaises(ValueError):
                conform([], edits)

    def test_invalid_subrip(self):
        with self.assertRaises(ValueError):
            parse_srt("1\n00:00:60,000 --> 00:01:40,000\nWrong")


class PlanAndAuditTests(unittest.TestCase):
    def test_matches_500_small_naive_timelines(self):
        from random import Random
        rng = Random(321456)
        for _ in range(500):
            def interval():
                left = rng.randrange(40)
                return left, left + rng.randrange(1, 12)
            cues = [Cue(*interval(), str(i)) for i in range(rng.randrange(25))]
            edits = [interval() for _ in range(1 + rng.randrange(20))]
            expected, cursor = [], 0
            for x, y in edits:
                segment = []
                for cue in cues:
                    left = max(x, cue.start)
                    right = min(y, cue.end)
                    if left < right:
                        segment.append(Cue(left - x + cursor, right - x + cursor, cue.text))
                expected.extend(sorted(segment, key=lambda c: (c.start, c.end)))
                cursor += y - x
            self.assertEqual(conform(cues, edits), expected)

    def test_audit_for_repeats_has_no_dialogue(self):
        from conform import conformed_track
        cues = [Cue(100, 300, "PRIVATE_A"), Cue(500, 550, "PRIVATE_B")]
        revised, audit = conformed_track(cues, [(0, 121), (50, 311), (300, 400)], audit=True)
        self.assertNotIn("PRIVATE", repr(audit))
        self.assertEqual(audit["duration"], 482)
        self.assertEqual(audit["unseen_cues"], 1)
        self.assertEqual(audit["clipped_outputs"], 1)
        self.assertEqual(audit["rows"][0]["retained"], [100, 121])
        self.assertEqual(audit["rows"][1]["after"], [171, 371])
        self.assertEqual([r.text for r in revised], ["PRIVATE_A", "PRIVATE_A"])

    def test_overlapping_inputs_preserve_original_order_on_exact_output_ties(self):
        src = [Cue(5, 17, "1"), Cue(1, 20, "2"), Cue(5, 17, "3")]
        self.assertEqual([c.text for c in conform(src, [(7, 12)])], ["1", "2", "3"])

    def test_sparse_long_edit_list(self):
        cues = [Cue(i * 100, i * 100 + 40, str(i)) for i in range(20000)]
        edits = [(i * 200 + 25, i * 200 + 90) for i in reversed(range(10000))]
        result = conform(cues, edits)
        self.assertEqual(len(result), 10000)
        self.assertEqual(result[0], Cue(0, 15, "19998"))
        self.assertEqual(result[-1], Cue(9999 * 65, 9999 * 65 + 15, "0"))

    def test_invalid_and_unbounded_timelines_do_not_expand(self):
        for bad in [
            "1\n00:00:00,300 --> 00:00:03,000\n \n",
            "1\n00:00:00,300 --> 00:00:03,000\nA\n2\n00:00:03,000 --> 00:00:04,000\nB",
            "1\n00:00:00,300 --> 00:00:03,000\nA\0",
        ]:
            with self.assertRaises(ValueError):
                parse_srt(bad)
        with self.assertRaises(ValueError):
            conform([Cue(0, 99, "x")]*500, [(0, 100)]*201)
        with self.assertRaises(ValueError):
            conform([Cue(0, 99, "x"*10000)], [(0, 100)]*3400)

    def test_cli_reads_cueharbor_ranges_and_refuses_to_overwrite(self):
        import json
        import subprocess
        import sys
        import tempfile
        from pathlib import Path
        exe = Path(__file__).resolve().with_name("conform.py")
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            src, edits, out = [root/name for name in ("test.srt", "cuts.csv", "out.srt")]
            src.write_text("\ufeff1\n00:00:00,500 --> 00:00:03,000\n【甲】PRIVATE\n", encoding="utf-8")
            edits.write_text("in_ms,out_ms\n200,3200\n", encoding="utf-8")

            def run(*options):
                return subprocess.run([sys.executable, "-B", str(exe), str(src), str(edits), *options],
                                      capture_output=True, text=True, encoding="utf-8", timeout=8)

            result = run("--format", "audit")
            self.assertEqual(result.returncode, 0)
            self.assertNotIn("PRIVATE", result.stdout)
            self.assertEqual(json.loads(result.stdout)["rows"][0]["after"], [300, 2800])
            self.assertEqual(run("-o", str(out)).returncode, 0)
            self.assertEqual(parse_srt(out.read_text(encoding="utf-8")), [Cue(300, 2800, "【甲】PRIVATE")])
            self.assertEqual(run("-o", str(out)).returncode, 2)
            self.assertEqual(run("-o", str(src)).returncode, 2)
            self.assertTrue(src.read_text(encoding="utf-8").startswith("\ufeff1"))
            for raw in ("in_ms,out_ms,out_ms\n0,1,2\n", "in_ms,out_ms\n0,1,other\n",
                        "in_ms,out_ms\n0,1_000\n", 'in_ms,out_ms\n"1,2\n'):
                edits.write_text(raw, encoding="utf-8")
                bad = run()
                self.assertEqual(bad.returncode, 2)
                self.assertNotIn("Traceback", bad.stderr)
                self.assertFalse(bad.stdout)
