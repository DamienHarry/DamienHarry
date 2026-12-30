# Six command-line tools, nine examples

[Open the guide](https://damienharry.github.io/DamienHarry/commands.html#reader) · [Jump to the booking conflict](https://damienharry.github.io/DamienHarry/commands.html#both) · [中文版](https://damienharry.github.io/DamienHarry/commands.html#reader-zh)

The guide helps you check the scripts before running them. Download a file from its release, compare the digest on GitHub and choose **Check files** in the guide. If you have the ZIP, extract the entire folder and open `index.html`. You can also read the two Markdown guides offline. Use a terminal in the folder containing the scripts.

| Script | Runtime | What to try |
| --- | --- | --- |
| [compare.cjs](https://github.com/DamienHarry/chat-export-branch-reader/releases/tag/v1.3.0) | Node.js 22 or 24 | Two accounts have a conversation with the same ID. Find the switched branch. |
| [rowtrail.cjs](https://github.com/DamienHarry/rowtrail/releases/tag/v0.1.0) | Node.js 22 or 24 | Prioritize a booking and measure the extra edit that has to wait. |
| [buildslip.cjs](https://github.com/DamienHarry/buildslip/releases/tag/v0.1.0) | Node.js 22 or 24 | Catch four missing tests and a run that took 430 ms longer. |
| [merge.cjs](https://github.com/DamienHarry/ipynb-diff-desk/releases/tag/v1.2.0) | Node.js 22 or 24 | [Find an order loop](https://damienharry.github.io/DamienHarry/commands.html#merge) without executing a cell. |
| [updates.cjs](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/tag/v1.3.0) | Node.js 22 or 24 | [Detect a replaced Anki note](https://damienharry.github.io/DamienHarry/commands.html#anki) even though the counts match. |
| [notebook-clean.pyz](https://github.com/DamienHarry/notebook-output-cleaner/releases/tag/v0.1.0) | Python 3.8+ and Git 2.30+ | See why two notebooks with the same byte count need separate reviews. |

Two checks to try with the included fictional data

```sh
node merge.cjs --demo loop --witness
node updates.cjs --demo
```

In the first report, follow the three arrows in `witnesses`. Keep the edit from each branch while changing the order in the [merge demo](https://damienharry.github.io/ipynb-diff-desk/merge.html#loop). In the second report, compare `initial` to `latest`. They match, but `reasons.differentId` is 1. [Try the same change in the browser](https://damienharry.github.io/bilingual-subtitle-weaver/updates.html#identity). The two scripts print counts and structure. Both demos leave your files untouched.

## Connect two tools

Run this in a folder with RowTrail and BuildSlip. Both commands use built-in fictional data.

```sh
node rowtrail.cjs --merge --example --format proof | node buildslip.cjs --stdin --max-held 2 --check
```

Two edits must wait. The limit is two and BuildSlip exits with 0. Insert `--keep 5` before `--format` and three must wait. BuildSlip returns 1. Using `--keep 2 --keep 5` requires two simultaneous bookings of one studio. Any numerical limit leaves the conflict unresolved. In a CI job check the status of both commands. For Bash, enable `set -o pipefail`. Review the proof before sharing. It omits raw cells and names but can expose relationships between bookings.

## Check or rebuild the kit

Use Python 3.10 or later in a trusted checkout of the **matching Tool Finder tag**. All paths below start at the repository root. You need no libraries beyond the standard library. To check the entire ZIP without extracting it or running a script from it, use this command.

```sh
python3 -B scripts/commands/pack.py --check Offline-CLI.zip
```

To rebuild, use `--list` to see the six pinned URLs and expected SHA-256 digests. Place those scripts with their original filenames in a directory such as `downloads`. No other files in it are included. Choose a new output filename.

```sh
python3 -B scripts/commands/pack.py --list
python3 -B scripts/commands/pack.py --from-dir downloads --out rebuilt.zip
python3 -B scripts/commands/pack.py --check rebuilt.zip
```

The [packer](pack.py) uses the release sizes and digests embedded in [the guide](../../commands.html). It writes uncompressed entries in a fixed order with a fixed timestamp. To verify, it computes the script positions in a same-size model it built itself. It checks the bytes at those positions, rebuilds the archive and compares the **entire** candidate. It never interprets paths or metadata from the supplied archive. Exit 0 indicates success, 1 a file or content error, and 2 a usage error.

The [browser guide](../../commands.html) only reads the individual files you explicitly choose and only if their size matches a listed script. It uses the browser’s built-in SHA-256 implementation. It does not upload files, print personal filenames, run commands or save your selection. The page shows the expected digests if the API is unavailable. Both checks rely on the integrity of your copy of this guide. Obtain the expected release checksums independently.

## Test

```sh
python3 -B -m unittest discover -s scripts/commands
node --test tools.test.cjs
```

With Python Playwright and a matching browser installed, run `python3 -B scripts/commands/browser_test.py`. Set `TEST_ENGINE` to `firefox` or `webkit` to switch engines. Add `--from-dir downloads` to cover exact matches, a repeated file, a rename and a one-byte change. The test blocks outgoing requests and simulates clipboard access. It never executes a script from the download directory.

The [MIT license](../../LICENSE) covers the six projects and the guide. RowTrail embeds [saxes](../../projects/rowtrail/vendor/saxes-LICENSE.txt) and [xmlchars](../../projects/rowtrail/vendor/xmlchars-LICENSE.txt). The kit retains both notices.

## 中文使用说明

[打开中文指南](https://damienharry.github.io/DamienHarry/commands.html#reader-zh)。将压缩包完整解压，打开 `index.html`，点右上角「中文」。可离线阅读 `README.zh-CN.md`。先在原始发行页核对校验值，再点「校验文件」选择脚本。网页只在本地读取你选择且大小符合的文件，不会执行脚本。

运行 `node merge.cjs --demo loop --witness`，查看为什么两边编辑不同的单元格也会产生[顺序冲突](https://damienharry.github.io/DamienHarry/commands.html#merge-zh)。运行 `node updates.cjs --demo`，检查[一条重建的笔记](https://damienharry.github.io/DamienHarry/commands.html#anki-zh)。两次统计一致，但 `reasons.differentId` 为 1，命令不会生成导入文件。

对话示例会正确配对两条来自不同应用的记录。预约示例中，把 `--keep 5` 放在 `--format` 前，至少需要暂缓三项，超过上限两项。两笔预约同时保留时，提高上限也无法解决房间冲突。后两种情况都会返回退出码 1。笔记本示例仅在临时仓库操作。

核验整个 ZIP 时，请使用可信的、与发行标签匹配的源码，进入仓库根目录运行 `python3 -B scripts/commands/pack.py --check Offline-CLI.zip`。不需要解压压缩包。重建时可用 `--list` 查看六个固定下载地址和校验值，保持文件名不变，按上面的 `--from-dir` 示例打包到新文件。
