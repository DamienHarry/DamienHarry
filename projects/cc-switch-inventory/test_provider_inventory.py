import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from provider_inventory import compare, inventory


class InventoryTests(unittest.TestCase):
    def test_redacted_snapshot_and_delta(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "cc switch.db"
            with sqlite3.connect(path) as db:
                db.execute("CREATE TABLE providers(app_type, is_current, in_failover_queue, settings_config)")
                db.executemany("INSERT INTO providers VALUES(?,?,?,?)", [
                    ("claude", 1, 0, "private-test-value"), ("claude", 0, 1, "other-secret")])
            before = path.read_bytes()
            report = inventory(path)
            self.assertEqual(path.read_bytes(), before)
            self.assertNotIn("secret", json.dumps(report))
            self.assertEqual(report["apps"]["claude"], dict(providers=2,marked_current=1,in_failover_queue=1))
            self.assertEqual(compare(report, report), [])
            self.assertEqual(compare(report, {"schema":1,"apps":{}})[0]["delta"]["providers"], -2)

    def test_invalid_input(self):
        with self.assertRaises(ValueError):
            compare({}, {})
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "missing.db"
            with self.assertRaises(sqlite3.Error):
                inventory(path)
            self.assertFalse(path.exists())

if __name__ == "__main__":
    unittest.main()
