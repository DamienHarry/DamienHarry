"""Export aggregate CC Switch provider inventory without reading provider secrets."""
import argparse
import json
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

FIELDS = ("providers", "marked_current", "in_failover_queue")
MAX_BYTES = 2 * 1024 * 1024


def inventory(path):
    uri = Path(path).expanduser().resolve().as_uri() + "?mode=ro"
    with closing(sqlite3.connect(uri, uri=True)) as db:
        db.execute("PRAGMA query_only = ON")
        db.execute("PRAGMA trusted_schema = OFF")
        columns = {r[1] for r in db.execute("PRAGMA table_info(providers)")}
        needed = {"app_type", "is_current", "in_failover_queue"}
        if not needed.issubset(columns):
            raise ValueError("Unsupported providers schema. Missing: " + ", ".join(sorted(needed - columns)))
        rows = db.execute("""
            SELECT app_type, COUNT(*),
                   SUM(CASE WHEN is_current <> 0 THEN 1 ELSE 0 END),
                   SUM(CASE WHEN in_failover_queue <> 0 THEN 1 ELSE 0 END)
            FROM providers GROUP BY app_type ORDER BY app_type
        """)
        report = {"schema": 1, "apps": {app: dict(zip(FIELDS, values)) for app, *values in rows}}
        validate(report)
        return report


def validate(report):
    if (not isinstance(report, dict) or set(report) != {"schema", "apps"}
            or type(report["schema"]) is not int or report["schema"] != 1
            or not isinstance(report["apps"], dict)):
        raise ValueError("Expected an inventory snapshot with schema 1.")
    for app, counts in report["apps"].items():
        if (not isinstance(app, str) or not app.strip() or not app.isprintable()
                or not isinstance(counts, dict) or set(counts) != set(FIELDS)):
            raise ValueError("Invalid application record.")
        if any(type(counts[f]) is not int or counts[f] < 0 for f in FIELDS):
            raise ValueError("Invalid counts.")
        if max(counts["marked_current"], counts["in_failover_queue"]) > counts["providers"]:
            raise ValueError("Provider counts are inconsistent.")
    return report["apps"]


def compare(old, new):
    a, b = validate(old), validate(new)
    result = []
    for app in sorted(a.keys() | b.keys()):
        delta = {f: b.get(app, {}).get(f, 0) - a.get(app, {}).get(f, 0) for f in FIELDS}
        if a.get(app) != b.get(app):
            result.append({"app": app, "change": "added" if app not in a else "removed" if app not in b else "changed", "delta": delta})
    return result


def summary(old, new):
    """Count changed applications even if the aggregate deltas cancel out."""
    changes = compare(old, new)
    a, b = old["apps"], new["apps"]
    totals = {}
    for field in FIELDS:
        before = sum(row[field] for row in a.values())
        after = sum(row[field] for row in b.values())
        totals[field] = {"before": before, "after": after, "delta": after - before}
    return {"schema": "cc-switch.summary/1",
            "applications": {"before": len(a), "after": len(b),
                             **{kind: sum(c["change"] == kind for c in changes)
                                for kind in ("added", "removed", "changed")}},
            "totals": totals}


def read_snapshot(path):
    def unique(pairs):
        obj = dict(pairs)
        if len(obj) != len(pairs):
            raise ValueError("Duplicate keys in snapshot.")
        return obj
    with path.open("rb") as stream:
        data = stream.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError("Use a snapshot up to 2 MiB.")
    return json.loads(data.decode("utf-8-sig"), object_pairs_hook=unique)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("snapshot").add_argument("db", nargs="?", default="~/.cc-switch/cc-switch.db")
    diff = sub.add_parser("diff")
    diff.add_argument("before", type=Path)
    diff.add_argument("after", type=Path)
    diff.add_argument("--counts-only", action="store_true",
                      help="Omit all application labels and show totals and change counts.")
    diff.add_argument("--check", action="store_true",
                      help="Exit 1 if any application changed, 2 for invalid input.")
    args = parser.parse_args()
    try:
        changed = False
        if args.cmd == "snapshot":
            result = inventory(args.db)
        else:
            before, after = read_snapshot(args.before), read_snapshot(args.after)
            if args.counts_only:
                result = summary(before, after)
                changed = any(result["applications"][key] for key in ("added", "removed", "changed"))
            else:
                result = compare(before, after)
                changed = bool(result)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 1 if args.cmd == "diff" and args.check and changed else 0
    except (OSError, sqlite3.Error, ValueError, RecursionError):
        # Paths, duplicate labels and database diagnostics can be sensitive too.
        parser.exit(2, "Cannot read a supported inventory. Check the file, schema and counts.\n")


if __name__ == "__main__":
    sys.exit(main())
