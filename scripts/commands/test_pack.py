"""Offline checks using tiny test inputs. Never execute any archive contents."""
import contextlib
import io
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import pack


class CommandKit(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.folder = Path(temp.name)
        self.base, _ = pack.sources()
        self.scripts = {name: ("synthetic " + name).encode() for name in pack.SCRIPTS}
        self.pins = {n: (len(b), pack.digest(b)) for n, b in self.scripts.items()}
        self.path = self.folder / "kit.zip"
        self.raw = pack.verified(self.base, self.pins, self.scripts)

    def test_both_languages_and_the_standalone_page(self):
        _, assets, examples = pack.manifest(self.base["index.html"])
        self.assertEqual(len(examples), 9)
        self.assertEqual(len(assets), 6)
        self.assertEqual(len({item["id"] for item in examples}), 9)
        for case in examples:
            for key in case["tools"]:
                self.assertIn(assets[key][1], case["command"])
            for language, file in enumerate(("README.md", "README.zh-CN.md")):
                text = self.base[file].decode()
                self.assertIn(case["title"][language], text)
                command = case["command"] + (" --zh" if language and case.get("localized") else "")
                self.assertIn("```sh\n" + command + "\n```", text)
        for file in ("saxes", "xmlchars"):
            self.assertIn(b"Copyright", self.base["notices/" + file + "-LICENSE.txt"])

    def test_fixed_order_bytes_and_checksums(self):
        self.assertEqual(pack.verified(self.base, self.pins, dict(reversed(list(self.scripts.items())))), self.raw)
        self.path.write_bytes(self.raw)
        self.assertEqual(pack.check(self.path, self.base, self.pins), pack.digest(self.raw))
        with ZipFile(io.BytesIO(self.raw)) as z:
            self.assertIsNone(z.testzip())
            lines = z.read(pack.FOLDER + "SHA256SUMS.txt").decode().splitlines()
            self.assertEqual(len(lines), len(self.base) + len(self.scripts))
            self.assertEqual(len(z.namelist()), len(lines) + 1)
            for line in lines:
                checksum, name = line.split("  ", 1)
                self.assertEqual(pack.digest(z.read(pack.FOLDER + name)), checksum)

    def test_no_zip_parser_for_untrusted_input(self):
        self.assertRaises(ValueError, pack.checked_read, self._file(self.raw), 10)
        seen = []

        def writer(*args, **kwargs):
            seen.append(args[1])
            return ZipFile(*args, **kwargs)

        with patch.object(pack, "ZipFile", side_effect=writer):
            pack.check(self._file(self.raw), self.base, self.pins)
            with self.assertRaises(ValueError):
                pack.check(self._file(b"invalid"), self.base, self.pins)
        self.assertTrue(seen)
        self.assertEqual(set(seen), {"w"})

    def _file(self, raw):
        self.path.write_bytes(raw)
        return self.path

    def test_one_byte_changes_to_scripts_metadata_and_directory(self):
        cuts = [0, self.raw.index(b"synthetic compare"), self.raw.index(b"<title>"),
                self.raw.index(b"SHA256SUMS.txt"), self.raw.rfind(b"PK"), len(self.raw) - 1]
        for i in cuts:
            self.assertGreaterEqual(i, 0)
            changed = self.raw[:i] + bytes([self.raw[i] ^ 1]) + self.raw[i+1:]
            with self.subTest(position=i), self.assertRaises(ValueError):
                pack.check(self._file(changed), self.base, self.pins)
        for invalid in (self.raw[:-1], self.raw + b"extra", b""):
            with self.assertRaises(ValueError):
                pack.check(self._file(invalid), self.base, self.pins)

    def test_replacing_checksums_cannot_hide_script_changes(self):
        scripts = dict(self.scripts)
        scripts["compare.cjs"] = b"X" + scripts["compare.cjs"][1:]
        raw = pack.package(self.base, scripts)[0]
        with self.assertRaisesRegex(ValueError, "compare.cjs"):
            pack.check(self._file(raw), self.base, self.pins)

    def test_create_once_and_reject_unpinned_assets(self):
        def call(*args):
            with patch.object(pack, "sources", return_value=(self.base, self.pins)), \
                    contextlib.redirect_stderr(io.StringIO()), contextlib.redirect_stdout(io.StringIO()):
                return pack.main([str(arg) for arg in args])

        args = ("--out", self.path, "--from-dir", self.folder)
        self.assertEqual(call(*args), 1)
        self.assertFalse(self.path.exists())
        for name, raw in self.scripts.items():
            (self.folder / name).write_bytes(raw)
        other = self.folder / "unrelated.csv"
        other.write_text("private data")
        self.assertEqual(call(*args), 0)
        self.assertEqual(call("--check", self.path), 0)
        self.assertNotIn(b"private data", self.path.read_bytes())
        self.path.write_bytes(b"keep me")
        self.assertEqual(call(*args), 1)
        self.assertEqual(self.path.read_bytes(), b"keep me")
        broken = self.folder / "compare.cjs"
        broken.write_bytes(b"x" * len(self.scripts["compare.cjs"]))
        new = self.folder / "new.zip"
        self.assertEqual(call("--from-dir", self.folder, "--out", new), 1)
        self.assertFalse(new.exists())

    def test_invalid_name_size_and_digest_in_the_guide(self):
        guide = self.base["index.html"]
        pins, _, _ = pack.manifest(guide)
        size, checksum = pins["compare.cjs"]
        for old, new in [(b"compare.cjs", b"../compare.cjs"), (str(size).encode(), b"-7"),
                         (checksum.encode(), b"invalid"), (b"compare.cjs", b"buildslip.cjs")]:
            with self.assertRaises(ValueError):
                pack.manifest(guide.replace(old, new))


if __name__ == "__main__":
    unittest.main()
