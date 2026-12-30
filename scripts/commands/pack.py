"""Build or verify the offline command kit from a trusted checkout, with no downloads."""
import argparse
from hashlib import sha256
import io
import json
from pathlib import Path
import re
import stat
import sys
from zipfile import ZipFile, ZipInfo, ZIP_STORED

ROOT = Path(__file__).resolve().parents[2]
REPO = "https://github.com/DamienHarry/"
FOLDER = "Offline-CLI/"
SCRIPTS = {"buildslip.cjs", "notebook-clean.pyz", "compare.cjs", "rowtrail.cjs", "merge.cjs", "updates.cjs"}


def digest(data):
    return sha256(data).hexdigest()


def checked_read(path, limit):
    if not stat.S_ISREG(path.lstat().st_mode):
        raise ValueError("Expected a regular file")
    with path.open("rb") as src:
        data = src.read(limit + 1)
    if len(data) > limit:
        raise ValueError("File larger than expected")
    return data


def manifest(guide):
    def part(name):
        pattern = '<script type="application/json" id="' + name + '">([^<]+)</script>'
        matches = re.findall(pattern, guide.decode("utf-8"))
        if len(matches) != 1:
            raise ValueError("Missing or repeated guide data")
        return json.loads(matches[0])

    assets = part("assets")
    pins = {}
    for key, (tag, filename, size, checksum) in assets.items():
        if not (re.fullmatch(r"[a-z0-9-]+", key)
                and re.fullmatch(r"v[0-9]+\.[0-9]+\.[0-9]+", tag)
                and filename in SCRIPTS and filename not in pins
                and type(size) is int and 0 < size <= 1024 * 1024
                and re.fullmatch("[0-9a-f]{64}", checksum)):
            raise ValueError("Invalid release entry")
        pins[filename] = (size, checksum)
    if pins.keys() != SCRIPTS:
        raise ValueError("Incomplete script list")
    return pins, assets, part("examples")


def documentation(assets, scenes, zh):
    def tr(en, cn):
        return cn if zh else en

    def label(pair):
        return tr(*pair)

    blocks = [
        "# " + tr("Six command-line tools", "六个本地命令行工具"),
        tr("Open index.html for the interactive guide or run these examples here after checking the scripts. All nine use built-in data. No package installation or internet connection is required.",
           "请打开 index.html 查看交互指南，或在核对脚本后，在本目录运行以下示例。九个示例均使用内置数据，无需安装额外依赖或联网。"),
        tr("Use Node.js 22 or 24 for the .cjs files. Notebook Output Cleaner needs Python 3.8+ and Git 2.30+. Substitute python3 or py for python if needed. Each pipeline runs in one folder. Its final status comes from BuildSlip.",
           "运行 .cjs 需要 Node.js 22 或 24。Notebook Output Cleaner 需要 Python 3.8+ 和 Git 2.30+。可按需将 python 替换为 python3 或 py。联合示例需在同一文件夹运行，末尾的退出码来自 BuildSlip。"),
    ]
    for i, scene in enumerate(scenes, 1):
        command = scene["command"] + (" --zh" if zh and scene.get("localized") else "")
        summary = " · ".join("`" + k + " = " + v + "`" for k, v in scene["values"])
        blocks += [
            "## " + str(i) + ". " + label(scene["title"]),
            label(scene["detail"]), "```sh\n" + command + "\n```",
            summary, label(scene["meaning"]),
        ]
    blocks.append("## " + tr("Releases and licenses", "发行版本和许可证"))
    for key, (tag, filename, _, checksum) in sorted(assets.items()):
        url = REPO + key + "/releases/tag/" + tag
        blocks.append(f"- [{filename} · {tag}]({url}) · SHA-256 `{checksum}`")
    blocks.append(tr("SHA256SUMS.txt covers the other files here. Check against the original releases as well. LICENSE covers the six projects and this guide. RowTrail includes saxes and xmlchars. See their full license notices in notices/.",
                     "SHA256SUMS.txt 列出本包内其余文件的校验值。请同时核对各上游发行页。LICENSE 适用于这六个项目和本指南。RowTrail 中 saxes 与 xmlchars 的完整许可声明见 notices/。"))
    return ("\n\n".join(blocks) + "\n").encode("utf-8")


def archive(files):
    """Also return byte positions in our own uncompressed output."""
    output = io.BytesIO()
    slots = {}
    with ZipFile(output, "w", compression=ZIP_STORED, allowZip64=False) as z:
        for name, data in sorted(files.items()):
            entry = ZipInfo(FOLDER + name, (1980, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = (stat.S_IFREG | 0o644) << 16
            z.writestr(entry, data)
            slots[name] = slice(output.tell() - len(data), output.tell())
    return output.getvalue(), slots


def sources():
    def lf(path):
        return (ROOT / path).read_bytes().replace(b"\r\n", b"\n")

    guide = lf("commands.html")
    pins, assets, scenes = manifest(guide)
    base = {"index.html": guide, "LICENSE": lf("LICENSE")}
    for library in ("saxes", "xmlchars"):
        name = library + "-LICENSE.txt"
        base["notices/" + name] = lf("projects/rowtrail/vendor/" + name)
    for zh, name in [(False, "README.md"), (True, "README.zh-CN.md")]:
        base[name] = documentation(assets, scenes, zh)
    return base, pins


def package(base, scripts):
    contents = {**base, **scripts}
    contents["SHA256SUMS.txt"] = "".join(
        f"{digest(data)}  {name}\n" for name, data in sorted(contents.items())
    ).encode("ascii")
    return archive(contents)


def verified(base, pins, scripts):
    if scripts.keys() != pins.keys():
        raise ValueError("Missing or extra script")
    for name, data in scripts.items():
        if (len(data), digest(data)) != pins[name]:
            raise ValueError("Different release bytes in " + name)
    return package(base, scripts)[0]


def check(path, base, pins):
    # No ZIP parser reads the candidate. Locate the six expected byte ranges
    # using a placeholder archive with the same lengths, then compare every byte.
    model, slots = package(base, {name: bytes(size) for name, (size, _) in pins.items()})
    candidate = checked_read(path, len(model))
    scripts = {name: candidate[slots[name]] for name in pins}
    if candidate != verified(base, pins, scripts):
        raise ValueError("ZIP differs from this guide or the canonical archive layout")
    return digest(candidate)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    ops = parser.add_mutually_exclusive_group(required=True)
    ops.add_argument("--list", action="store_true", help="print the six pinned downloads")
    ops.add_argument("--out", type=Path, help="create a new ZIP without replacing a file")
    ops.add_argument("--check", type=Path, help="check the complete ZIP against this checkout")
    parser.add_argument("--from-dir", type=Path, help="directory containing the six release scripts")
    opts = parser.parse_args(argv)
    if bool(opts.out) != bool(opts.from_dir):
        parser.error("use --out and --from-dir together")
    try:
        base, pins = sources()
        if opts.list:
            for key, (tag, name, _, checksum) in sorted(manifest(base["index.html"])[1].items()):
                print(checksum, REPO + key + "/releases/download/" + tag + "/" + name)
        elif opts.check:
            print("Verified SHA-256", check(opts.check, base, pins))
        else:
            scripts = {n: checked_read(opts.from_dir / n, size) for n, (size, _) in pins.items()}
            raw = verified(base, pins, scripts)
            with opts.out.open("xb") as dest:
                dest.write(raw)
            print("Created SHA-256", digest(raw))
    except (OSError, ValueError) as error:
        print(str(error), file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
