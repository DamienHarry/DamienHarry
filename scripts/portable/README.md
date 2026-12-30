# Build your offline toolbox

[Open in English](https://damienharry.github.io/DamienHarry/offline.html#en) · [中文打包页面](https://damienharry.github.io/DamienHarry/offline.html#zh) · [Standalone page](../../offline.html) · [Source and license checksums](manifest.json)

Prepare tools for a class, a build review or a long journey. Choose a set, adjust the checkboxes and download a ZIP. Extract the entire folder and open `index.html`. Use **Selected only** to check the contents before exporting. The ZIP has a bilingual static index, the original HTML pages, license notices and a SHA-256 list for the tools. Select **中文** or **English** in the extracted directory to change language without repacking. The directory works without JavaScript. The interactive apps require JavaScript. It has no installer. The bundled examples are synthetic.

The picker holds the tool files in memory. It never receives what you import into a tool. It does not send searches or selections to a server. Launch links open original HTML bytes in a new tab without an opener. Source links go to GitHub. Saving notes depends on the browser and the way it scopes storage for local files. Keep a backup and use the same extracted file to reopen saved notes. Review screenshots, reports and text before sharing them.

Two projects each offer a second page that you can select separately. **Review data** includes the notebook comparison and `notebook-merge`. **Edit subtitles** includes both the card maker and `anki-updates`. In the extracted folder try `notebook-merge.html#loop` and `anki-updates.html#identity`. Both examples use fictional files. In Branch Reader you can also open `chat-export-branch-reader.html#mask` to see why three spellings survive a literal mask.

## Rebuild or check a ZIP

Run the packer from a trusted checkout with Node.js 22 or later. Use the same revision as the browser page or release you want to check. The packer uses the HTML, licenses and manifest in this checkout. It works offline and needs no package install.

```sh
node scripts/portable/pack.cjs --list
node scripts/portable/pack.cjs --out DamienHarry-Tools.zip
node scripts/portable/pack.cjs --check DamienHarry-Tools.zip
```

If you already have a ZIP, skip the `--out` command. The packer never replaces a file. A successful check compares all bytes of the ZIP, including its directory, without extracting anything. It verifies a match to your checkout. It cannot establish whether the checkout itself is trustworthy.

To take all four subtitle and study tools with a Chinese index, use the IDs in the first column of `--list`. The ZIP follows catalog order regardless of argument order. You can still switch languages after extracting it.

```sh
node scripts/portable/pack.cjs --out subtitles.zip --lang zh cueharbor subtitle-offset-studio bilingual-subtitle-weaver anki-updates
node scripts/portable/pack.cjs --check subtitles.zip --lang zh cueharbor subtitle-offset-studio bilingual-subtitle-weaver anki-updates
```

The exit code is 0 on success, 1 for a different ZIP and 2 for a file or input error. A different revision, an extra tool, a different starting language or recompressing the archive can all change its bytes.

## Check a checkout

Use Python 3.12 and Node.js 22 or later. The core checks need no package installation.

```sh
python3 scripts/portable/build.py --check
node --test portable.test.cjs
```

The builder reads the JSON rows in [the directory](../../tools.html). It uses checked-in sources in `projects/` and `demos/` where available. In a standalone checkout, it recovers the remaining HTML and licenses from `offline.html` and checks them against the manifest. This checks internal consistency. It does not determine whether an external source has changed.

For a full source comparison, place the repositories listed in the manifest next to this checkout. Use reviewed revisions. Refresh the [portable gallery](../../demos/) first if those projects have changed. Run these commands from the profile repository root.

```sh
python3 scripts/portable/build.py --sources .. --check
# After reviewing upstream changes, regenerate with
python3 scripts/portable/build.py --sources ..
python3 scripts/check.py
```

No source is fetched during the build. The builder normalizes line endings to LF. Read the changes to `manifest.json` as well as the sources. The ZIP writer only accepts the simple filenames used in the collection. Its uncompressed entries use a fixed DOS date for repeatable archives. Python's ZIP reader independently checks each file and CRC. The checksums detect drift, and should be compared to a separately trusted checkout if you need to verify provenance.

## Optional browser checks

Install Python Playwright and its browser engines. Run `python3 scripts/portable/browser_test.py`. The default is Chromium. Set `TEST_ENGINE=firefox` or `TEST_ENGINE=webkit` to run the same checks with other Playwright engines. The test serves only the local fixture and fails if a tool makes an unexpected external request.

## 中文使用

「数据审阅」包含笔记本对比和合并工具。「字幕整理」包含制卡与修订工具。两个附加工具的编号分别是 `notebook-merge` 和 `anki-updates`，也可以单独打包。

勾选想带走的工具，也可以选择一组预设后增减。点击「只看已选」复核，再下载 ZIP。先解压，再打开 `index.html`。中英文目录可随时切换，无需重新打包。文件夹里包含原版工具、来源与许可，以及逐个工具的 SHA-256 校验清单。生成压缩包时不会加入你在其他页面导入的资料。需要长期保留笔记时请使用固定路径并另做备份。

使用与下载版本一致且可信的源码，在仓库根目录运行 `node scripts/portable/pack.cjs --check DamienHarry-Tools.zip`，无需解压即可核对整个文件。用 `--out` 生成新的压缩包，已有文件不会被覆盖。默认打包全部工具，目录先显示英文。使用 `--lang zh` 生成中文入口，命令末尾可列出需要的工具编号。核对时请使用相同的语言和工具列表。
