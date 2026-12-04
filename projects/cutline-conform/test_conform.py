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
