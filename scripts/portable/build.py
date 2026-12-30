"""Build the offline picker without downloading or executing a tool."""
import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUTPUT = ROOT / "offline.html"
LOCK = HERE / "manifest.json"
GITHUB = "https://github.com/DamienHarry/"
COMPANIONS = {
    "anki-updates": ("bilingual-subtitle-weaver", "updates.html"),
    "notebook-merge": ("ipynb-diff-desk", "merge.html"),
}


def text(path):
    return path.read_text(encoding="utf-8")


def digest(raw):
    return sha256(raw).hexdigest()


def catalog():
    # Keep all product text in the main directory. The table uses one JSON
    # array per line. Production builds and CI never evaluate JavaScript.
    page = text(ROOT / "tools.html")
    extras = json.loads("[" + page.split("const companions=[", 1)[1].split("\n];", 1)[0] + "]")
    if [(p[1], (p[0], p[2])) for p in extras] != list(COMPANIONS.items()):
        raise ValueError("Unexpected extra HTML files")
    raw = page.split("const collection=[", 1)[1].split("\n];", 1)[0]
    lines = (line.strip() for line in raw.splitlines())
    rows = [json.loads(line.removesuffix(",")) for line in lines if line and not line.startswith("//")]
    items = {}
    for row in rows:
        if len(row) != 7:
            continue
        section, id_, name, en, zh, tags, _ = row
        slug = id_.removeprefix("@")
        if slug == "antigravity-family-pulse":
            continue
        if slug in items or not re.fullmatch("[a-z0-9][a-z0-9-]+", slug):
            raise ValueError(f"Invalid tool name: {slug}")
        local = id_.startswith("@")
        repo = ("DamienHarry/tree/main/projects/" if local and slug not in
                ("rowtrail", "har-silhouette") else "") + slug
        items[slug] = dict(id=slug, name=name, en=en, zh=zh, tags=tags,
                           section=section, repo=GITHUB+repo)
        for parent, child, _, label, task, chinese, keywords in extras:
            if parent == slug:
                if child in items:
                    raise ValueError(f"Duplicate app: {child}")
                items[child] = dict(id=child, name=label, en=task, zh=chinese, tags=keywords,
                                    section=section, repo=GITHUB+repo)
    if not set(COMPANIONS).issubset(items):
        raise ValueError("Missing companion app")
    return items


def extract():
    """Recover exact external inputs for a standalone checkout's --check."""
    body = text(OUTPUT).split('<script type="application/json" id="payload">', 1)[1]
    data = json.loads(body.split("</script>", 1)[0])
    return {app["id"]: (base64.b64decode(app["data"], validate=True),
                        data["licenses"][app["license"]].encode())
            for app in data["apps"]}


def load_inputs(items, sources):
    existing = extract() if not sources else {}
    gallery = json.loads(text(ROOT / "demos/manifest.json"))
    for slug in items:
        project, filename = COMPANIONS.get(slug, (slug, "index.html"))
        folder = ROOT / "projects" / project
        if project in gallery:
            folder = ROOT / "demos" / project
        elif not folder.is_dir():
            if not sources:
                yield slug, *existing[slug]
                continue
            folder = sources / project
        yield slug, text(folder / filename).encode(), text(folder / "LICENSE").encode()


def build(sources):
    apps = catalog()
    licenses = {}
    checksums = {}
    for slug, raw, license_file in load_inputs(apps, sources):
        if not 0 < len(raw) < 512 * 1024:
            raise ValueError(f"{slug} must be a small standalone page")
        page = raw.decode("utf-8")
        if ("<html" not in page.lower() or re.search(
                r'<(?:script\b[^>]*\bsrc=|link\b[^>]*\brel=["\x27]?stylesheet|'
                r'(?:img|iframe|audio|video)\b[^>]*\bsrc=["\x27]https?:)', page, re.I)):
            raise ValueError(f"{slug} is not self-contained")
        if not license_file.startswith(b"MIT License") or b"Copyright" not in license_file:
            raise ValueError(f"Review the license for {slug}")
        if slug in ("rowtrail","suite-delta","lagproof") and not ("saxes 6.0.0" in page and "xmlchars 2.2.0" in page and
                                        "Isaac Z. Schlueter and Contributors" in page):
            raise ValueError("Missing XML reader notices")
        if slug == "pluraldeck" and not all(t in page for t in (
                "FormatJS", "Oath Inc.", "@formatjs/icu-messageformat-parser", "intl-messageformat", "BSD-3-Clause")):
            raise ValueError("Missing PluralDeck parser or runtime notices")
        if slug == "maskpair" and not ("pixelmatch 8.0.0" in page and "Mapbox" in page):
            raise ValueError("Missing pixelmatch notice")
        if slug == "heading-bridge" and not all(x in page for x in (
                "Marijn Haverbeke", "Dan Flettre", "Felix Böhm", "Ivan Nikulin", "BSD-2-Clause")):
            raise ValueError("Missing Markdown and HTML parser notices")
        key = digest(license_file)
        licenses[key] = license_file.decode()
        apps[slug].update(data=base64.b64encode(raw).decode(), license=key, bytes=len(raw),
                          sha256=digest(raw), storage="localStorage" in page)
        checksums[slug] = dict(html_sha256=digest(raw), license_sha256=key, bytes=len(raw),
                               project=apps[slug]["repo"])
    payload = dict(apps=list(apps.values()), licenses=licenses, directory=text(ROOT/"LICENSE"))
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
    page = text(HERE/"shell.html")
    for key, value in [("STYLE", text(HERE/"style.css")), ("ZIP", text(HERE/"zip.js")),
                       ("APP", text(HERE/"app.js")), ("PAYLOAD", data)]:
        token = "@@"+key+"@@"
        if page.count(token) != 1 or re.search(r"</style" if key=="STYLE" else r"</script", value, re.I):
            raise ValueError(f"Unexpected content in {key}")
        page = page.replace(token, value)
    lock = json.dumps(checksums, ensure_ascii=False, indent=2, sort_keys=True)+"\n"
    return page, lock, len(apps)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sources", type=Path, help="parent folder of reviewed sibling repositories")
    parser.add_argument("--check", action="store_true", help="do not modify the output")
    args = parser.parse_args()
    if not args.check and not args.sources:
        parser.error("Regeneration requires --sources pointing to reviewed source checkouts.")
    html, manifest, count = build(args.sources)
    if args.check:
        if manifest != text(LOCK) or html != text(OUTPUT):
            raise SystemExit("Stale offline tools or licenses. Check the reviewed sources before rebuilding.")
    else:
        OUTPUT.write_bytes(html.encode())
        LOCK.write_bytes(manifest.encode())
    print(f"{'Verified' if args.check else 'Packed'} {count} HTML tools and licenses.")


if __name__ == "__main__":
    main()
