"""Independent checks for the example proof and text-only workbook."""
import io
import json
from pathlib import Path
from subprocess import check_output
from unittest import TestCase, main
from zipfile import ZipFile
from xml.etree import ElementTree

from proof import verify

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "examples" / "merge"


def fixture(name):
    return json.loads((DATA / (name + ".proof.json")).read_text("utf-8"))


class Verify(TestCase):
    def test_numbers(self):
        example = fixture("studio")
        self.assertIn("equal 2", verify(example))
        for key, value in [
            ("format", "unknown"), ("units", []), ("width", True), ("width", -1),
            ("loss", 1), ("prices", [0] * 9), ("prices", [-1] * 9),
            ("choice", [0] * 8), ("choice", [True] * 8), ("choice", [3] * 8),
            ("status", "unknown"), ("unexpected", 0),
        ]:
            with self.assertRaises(ValueError):
                verify({**example, key: value})
        altered = fixture("studio")
        altered["units"][0][0][1] = -1
        with self.assertRaises(ValueError):
            verify(altered)

    def test_hall(self):
        example = fixture("blocked")
        self.assertIn("2 units", verify(example))
        for units, slots in [([1, 1], [2]), ([1], [2]), ([], []), ([1, 4], []), ([1, 4], [9]), ([1, 4], [1])]:
            with self.assertRaises(ValueError):
                verify({**example, "shortage": {"units": units, "slots": slots}})

    def test_text(self):
        values = ["0012", "=SUM(A1:B2)", " \tvalue  ", "中😎\nQ", "&<>", "09:00",
                  "0.7", "1E+20", "https://example.com", "012334237978677012476519653961"]
        values.extend("r" + str(i) for i in range(len(values), 256))
        header = ["c" + str(i) for i in range(len(values))]
        data = json.dumps({"header": header, "rows": [values]}).encode("ascii")
        source = (
            'const t=JSON.parse(require("node:fs").readFileSync(0,"utf8"));'
            'process.stdout.write(require("./src/text-book.js").write(t));'
        )
        raw = check_output(["node", "-e", source], cwd=ROOT, input=data)
        with ZipFile(io.BytesIO(raw)) as book:
            self.assertIsNone(book.testzip())
            self.assertEqual(len(book.namelist()), 6)
            xml = ElementTree.fromstring(book.read("xl/worksheets/sheet1.xml"))
            self.assertFalse(xml.findall(".//{*}f"))
            self.assertFalse(xml.findall(".//{*}hyperlink"))
            self.assertEqual([c.text for c in xml.findall(".//{*}t")], header + values)
            self.assertTrue(all(c.attrib["t"] == "inlineStr" for c in xml.findall(".//{*}c")))
        # Optional interop check. Run with openpyxl 3.1.5 installed.
        try:
            import openpyxl
        except ImportError:
            return
        book = openpyxl.load_workbook(io.BytesIO(raw), data_only=False)
        sheet = book.active
        self.assertEqual(list(map(list, sheet.values)), [header, values])
        self.assertTrue(all(c.data_type == "s" and c.hyperlink is None for row in sheet for c in row))
        self.assertEqual(sheet.auto_filter.ref, "A1:IV2")
        self.assertEqual(sheet.freeze_panes, "A2")
        book.close()


if __name__ == "__main__":
    main()
