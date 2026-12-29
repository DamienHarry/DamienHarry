import json
from pathlib import Path
import random
import subprocess
import sys
import tempfile
import unittest

from provider_inventory import compare, summary, validate

ROOT = Path(__file__).resolve().parent
TEMPLATE = {"providers": 1, "marked_current": 1, "in_failover_queue": 0}


def run(*args):
    return subprocess.run([sys.executable, "-B", str(ROOT / "provider_inventory.py"),
                           "diff", *args, "--counts-only", "--check"],
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=10)


class SummaryTests(unittest.TestCase):
    def test_cancelling_changes_are_visible_without_labels(self):
        a, b = ROOT / "examples/before.json", ROOT / "examples/after.json"
        proc = run(a, b)
        self.assertEqual(proc.returncode, 1)
        self.assertFalse(proc.stderr)
        self.assertNotIn(b"lab-", proc.stdout)
        report = json.loads(proc.stdout)
        self.assertEqual(report["applications"]["changed"], 2)
        self.assertEqual(report["totals"]["providers"], {"before": 3, "after": 3, "delta": 0})
        self.assertEqual(run(a, a).returncode, 0)

    def test_deltas_reconcile_across_200_pairs(self):
        rng = random.Random(707)
        def draw():
            apps = {}
            for i in range(16):
                if rng.randrange(3):
                    n = rng.randint(1, 9)
                    apps[f"local-label-{i}"] = dict(providers=n, marked_current=rng.randint(0,n),
                                                   in_failover_queue=rng.randint(0,n))
            return {"schema": 1, "apps": apps}
        for _ in range(200):
            a,b = draw(),draw()
            detail = compare(a,b)
            info = summary(a,b)
            self.assertNotIn("local-label",json.dumps(info))
            counts = info["applications"]
            self.assertEqual(counts["added"]-counts["removed"],len(b["apps"])-len(a["apps"]))
            self.assertEqual(sum(counts[k] for k in ("changed","added","removed")),len(detail))
            for key,row in info["totals"].items():
                self.assertEqual(row["delta"],sum(d["delta"][key] for d in detail))

    def test_invalid_snapshots_do_not_echo_labels_or_paths(self):
        with tempfile.TemporaryDirectory() as folder:
            target = Path(folder)/"private-snapshot.json"
            for data in (b'{"schema":1,"apps":{"private":1,"private":2}}',
                         b'{"schema":1,"schema":1,"apps":{}}',b'\xff',b'x'*(2*1024*1024+1)):
                target.write_bytes(data)
                proc = run(target, target)
                self.assertEqual(proc.returncode, 2)
                self.assertNotIn(b"private", proc.stderr)
                self.assertNotIn(b"Traceback", proc.stderr)
                self.assertFalse(proc.stdout)
            proc = run(target.with_name("private-missing.json"),target)
            self.assertEqual(proc.returncode,2)
            self.assertNotIn(b"private",proc.stderr)

    def test_only_supported_shapes_and_integer_counts(self):
        for bad in ({"schema":True,"apps":{}}, {"schema":1,"apps":{},"extra":"note"},
                    {"schema":1,"apps":{"":TEMPLATE}},
                    {"schema":1,"apps":{"x\n":TEMPLATE}},
                    {"schema":1,"apps":{"x":dict(TEMPLATE,marked_current=2)}},
                    {"schema":1,"apps":{"x":dict(TEMPLATE,providers=True)}}):
            with self.assertRaises(ValueError):
                validate(bad)
