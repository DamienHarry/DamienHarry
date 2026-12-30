"""Build the small self-contained gallery from local checkouts. No fetching."""
import argparse
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "demos"
ASSETS = {
    "cueharbor": ["cueharbor.js", "app.js"],
    "duet-evidence": [],
    "fieldatlas": [],
    "yieldtrace": [],
    "heading-bridge": [],
    "omitmap": [],
    "lagproof": [],
    "pluraldeck": [],
    "papertrail-bridge": [],
    "rehearsal-delta": [],
    "maskpair": [],
    "phase-loom": ["orbit.js", "ui.js"],
    "streamloom": [],
    "suite-delta": [],
    "buildslip": [],
}


def content_hash(text):
    return "'sha256-" + b64encode(sha256(text.encode()).digest()).decode() + "'"


def edition(path, scripts):
    raw = (path / "index.html").read_text(encoding="utf-8")
    if not scripts:
        return raw
    style = (path / "style.css").read_text(encoding="utf-8")
    css = '<link rel="stylesheet" href="style.css">'
    if raw.count(css) != 1 or "</style" in style.lower():
        raise ValueError("Unexpected stylesheet in " + path.name)
    raw = raw.replace(css, "<style>" + style + "</style>")
    raw = raw.replace("style-src 'self'", "style-src " + content_hash(style))
    blocks = []
    for filename in scripts:
        js = (path / filename).read_text(encoding="utf-8")
        pattern = r'<script src="' + re.escape(filename) + r'"(?: defer)?></script>'
        raw, matched = re.subn(pattern, "", raw)
        if matched != 1 or "</script" in js.lower():
            raise ValueError("Unexpected script in " + path.name)
        blocks.append(js)
    if re.search(r'<script\b', raw, re.I) or raw.count("</body>") != 1:
        raise ValueError("Unexpected page structure in " + path.name)
    allow = " ".join(map(content_hash, blocks))
    raw = raw.replace("script-src 'self'", "script-src " + allow)
    return raw.replace("</body>", "".join("<script>" + js + "</script>" for js in blocks) + "</body>")


def check(name, raw):
    if re.search(r'<(?:link[^>]*rel="stylesheet"|script[^>]*src=)', raw, re.I):
        raise ValueError(f"{name} requires an external file")
    if "connect-src 'none'" not in raw and "default-src 'none'" not in raw:
        raise ValueError(f"{name} has no network policy")
    if name in ("maskpair", "suite-delta", "buildslip"):
        code = re.search('<script id="runtime">(.*?)</script>', raw, re.S)
        if not code or content_hash(code[1]) not in raw.split("<title>")[0]:
            raise ValueError(f"{name} script digest mismatch")
    if name in ("suite-delta","lagproof"):
        if not all(t in raw for t in ("saxes 6.0.0","xmlchars 2.2.0","Isaac Z. Schlueter and Contributors")):
            raise ValueError("Keep the XML parser notices in the app")
    if name == "pluraldeck":
        if raw.count("<style>") != 2 or raw.count("<script>") != 1:
            raise ValueError("Expected both PluralDeck screens and a shared runtime")
        if not all(t in raw for t in ("@formatjs/icu-messageformat-parser 3.5.24", "@formatjs/icu-skeleton-parser 2.2.0",
                                     "@formatjs/fast-memoize 3.1.8", "intl-messageformat 13.1.0 (BSD-3-Clause)",
                                     "Copyright (c) 2023, Oath Inc.", "Copyright (c) 2023 FormatJS")):
            raise ValueError("Keep the ICU parser and formatter notices in the app")
    if name=="maskpair":
        if "Copyright (c) 2025, Mapbox" not in raw or "ISC License" not in raw:
            raise ValueError("Keep the pixelmatch attribution in the app")
    if name == "heading-bridge":
        for text in ("@lezer/markdown 1.8.3", "github-slugger 2.0.0", "entities 9.0.0", "parse5 8.1.1",
                     "Marijn Haverbeke", "Dan Flettre", "Felix Böhm", "Ivan Nikulin"):
            if text not in raw:
                raise ValueError("Keep the Markdown and HTML parser notices in the app")
    if ASSETS[name] or name in ("fieldatlas", "yieldtrace", "duet-evidence", "heading-bridge", "omitmap", "lagproof", "pluraldeck", "papertrail-bridge", "rehearsal-delta"):
        for tag in ("style", "script"):
            blocks = re.findall(f"<{tag}>(.*?)</{tag}>", raw, re.S)
            if not blocks:
                raise ValueError(f"{name} missing inline {tag}")
            for code in blocks:
                if content_hash(code) not in raw.split("<title>")[0]:
                    raise ValueError(f"{name} missing content hash for {tag}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sources", type=Path, help="folder containing sibling project checkouts")
    parser.add_argument("--check", action="store_true", help="verify saved content without writing")
    args = parser.parse_args()
    if not args.check and not args.sources:
        parser.error("supply --sources or --check")
    inventory = {}
    for name, files in ASSETS.items():
        dest = OUTPUT / name
        src = args.sources / name if args.sources else None
        if args.check:
            text = (dest / "index.html").read_text(encoding="utf-8")
            license_text = (dest / "LICENSE").read_text(encoding="utf-8")
            if src and (text != edition(src, files)
                        or license_text != (src / "LICENSE").read_text(encoding="utf-8")):
                raise ValueError("Stale gallery copy of " + name)
        else:
            text = edition(src, files)
            license_text = (src / "LICENSE").read_text(encoding="utf-8")
            dest.mkdir(parents=True, exist_ok=True)
            for filename, data in (("index.html", text), ("LICENSE", license_text)):
                (dest / filename).write_bytes(data.encode())
        check(name, text)
        inventory[name] = {"source": "https://github.com/DamienHarry/" + name,
                           "html_sha256": sha256(text.encode()).hexdigest(),
                           "license_sha256": sha256(license_text.encode()).hexdigest()}
    manifest = OUTPUT / "manifest.json"
    if args.check:
        if json.loads(manifest.read_text(encoding="utf-8")) != inventory:
            raise ValueError("Gallery checksums changed. Rebuild from source.")
    else:
        manifest.write_bytes((json.dumps(inventory, indent=2) + "\n").encode())
    print("Verified", len(inventory), "standalone demos.")


if __name__ == "__main__":
    main()
