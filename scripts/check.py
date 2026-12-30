"""Exercise the directory and every bundled project from a fresh checkout."""
import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def stages():
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Install Node.js 22 or later")
    yield ROOT, [sys.executable, "-B", "scripts/demos.py", "--check"]
    yield ROOT, [node, "scripts/cards.cjs", "--check"]
    yield ROOT, [sys.executable, "-B", "scripts/portable/build.py", "--check"]
    yield ROOT, [sys.executable, "-B", "-m", "unittest", "discover", "-s", "scripts/commands"]
    yield ROOT, [node, "--test", "tools.test.cjs", "portable.test.cjs"]
    for folder in sorted((ROOT / "projects").iterdir()):
        if not folder.is_dir() or folder.name.startswith("."):
            continue
        if folder.is_symlink():
            raise RuntimeError(f"Unexpected linked project folder {folder.name}")
        python_tests = sorted(f.name for f in folder.glob("test_*.py"))
        node_tests = sorted(f.name for f in folder.glob("*.test.cjs"))
        if (folder / "test.cjs").is_file():
            node_tests.append("test.cjs")
        if (folder / "build.cjs").is_file():
            yield folder, [node, "build.cjs", "--check"]
        if folder.name == "rowtrail":
            yield folder, [sys.executable, "-B", "checks/test_proof.py"]
        if python_tests:
            yield folder, [sys.executable, "-B", "-m", "unittest", *python_tests]
        if node_tests:
            yield folder, [node, "--test", *node_tests]
        if not (python_tests or node_tests):
            raise RuntimeError(f"No test for {folder.name}")


def main():
    failures = []
    tested = set()
    for folder, command in stages():
        name = str(folder.relative_to(ROOT))
        print(f"\n[{name}] {Path(command[0]).name} {' '.join(command[1:])}", flush=True)
        if folder != ROOT:
            tested.add(name)
        try:
            result = subprocess.run(command, cwd=folder, timeout=90,
                                    env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "PYTHON": sys.executable})
            if result.returncode:
                failures.append(name)
        except subprocess.TimeoutExpired:
            failures.append(name + " (timeout)")
    if failures:
        print("\nFailed stages in " + ", ".join(failures), file=sys.stderr)
        return 1
    print(f"\nDirectory and {len(tested)} projects passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
