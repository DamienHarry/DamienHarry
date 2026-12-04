"""Export aggregate CC Switch provider inventory without reading provider secrets."""
import argparse
import json
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

FIELDS = ("providers", "marked_current", "in_failover_queue")


def inventory(path):
    uri = Path(path).expanduser().resolve().as_uri() + "?mode=ro"
    with closing(sqlite3.connect(uri, uri=True)) as db:
        db.execute("PRAGMA query_only = ON")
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
        return {"schema": 1, "apps": {app: dict(zip(FIELDS, values)) for app, *values in rows}}


def validate(report):
    if not isinstance(report, dict) or report.get("schema") != 1 or not isinstance(report.get("apps"), dict):
        raise ValueError("Expected an inventory snapshot with schema 1.")
    for app, counts in report["apps"].items():
        if not isinstance(app, str) or not isinstance(counts, dict) or set(counts) != set(FIELDS):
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="cmd", required=True)
    sub.add_parser("snapshot").add_argument("db", nargs="?", default="~/.cc-switch/cc-switch.db")
    diff = sub.add_parser("diff")
    diff.add_argument("before", type=Path)
    diff.add_argument("after", type=Path)
    args = parser.parse_args()
    try:
        if args.cmd == "snapshot":
            result = inventory(args.db)
        else:
            result = compare(json.loads(args.before.read_text(encoding="utf-8-sig")),
                             json.loads(args.after.read_text(encoding="utf-8-sig")))
        print(json.dumps(result, ensure_ascii=False, indent=2))
    except (OSError, sqlite3.Error, ValueError) as exc:
        parser.exit(1, str(exc) + "\n")


if __name__ == "__main__":
    main()
