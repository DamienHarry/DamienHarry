# DamienHarry

I build tools for checking what changed in data, code and media. Try a sample, inspect the result and take the tool offline.

[**Find a tool by task or file type · 按用途和文件类型查找**](https://damienharry.github.io/DamienHarry/tools.html) · [Browser demos](https://damienharry.github.io/DamienHarry/tools.html#all/browser) · [Build an offline ZIP](https://damienharry.github.io/DamienHarry/offline.html) · [中文指南](./README.zh-CN.md)

| [**RowTrail** · Compare Excel sheets or CSV files](https://damienharry.github.io/DamienHarry/projects/rowtrail/) | [**HAR Silhouette** · Explain a slower page](https://damienharry.github.io/DamienHarry/projects/har-silhouette/) |
| --- | --- |
| [![Record RB-408 moved from row 3 to 2. Stock dropped from 20 to 8, and price fell from 189 to 169.](./assets/rowtrail.svg)](https://damienharry.github.io/DamienHarry/projects/rowtrail/) | [![Selected requests from a 2.84 second trace show a 280 millisecond gap.](./assets/har-silhouette.svg)](https://damienharry.github.io/DamienHarry/projects/har-silhouette/) |
| Compare [two tabs in one workbook](./projects/rowtrail/examples/inventory.xlsx) after a sort. Replay seven edits using substitute data. [Source and CLI](https://github.com/DamienHarry/rowtrail) · [中文](./projects/rowtrail/README.zh-CN.md) | Open [two network tracks in a ZIP](./projects/har-silhouette/examples/two-runs.zip) to explain a 430 ms slowdown. Share timings without URLs or headers. [Source and CLI](https://github.com/DamienHarry/har-silhouette) · [中文](./projects/har-silhouette/README.zh-CN.md) |
| [**MaskPair** · Compare screenshots](https://damienharry.github.io/DamienHarry/demos/maskpair/) | [**SuiteDelta** · Find lost Playwright checks](https://damienharry.github.io/DamienHarry/demos/suite-delta/) |
| [![Both addresses are covered. The order total changed from $48 to $54.](./assets/maskpair.svg)](https://damienharry.github.io/DamienHarry/demos/maskpair/) | [![Clean passes increased from 18 to 21. Four checks changed or disappeared, 14 stayed clean and 7 became clean.](./assets/suite-delta.svg)](https://damienharry.github.io/DamienHarry/demos/suite-delta/) |
| Cover both addresses in one drag. Share a change map with no screenshot pixels and locate a marked cell locally. [Source and CLI](https://github.com/DamienHarry/maskpair) · [中文](https://github.com/DamienHarry/maskpair/blob/main/README.zh-CN.md) | Clean passes rose from 18 to 21. See which four old checks disappeared, retried, skipped or became expected failures. [Source and Action](https://github.com/DamienHarry/suite-delta) · [中文](https://github.com/DamienHarry/suite-delta/blob/main/README.zh-CN.md) |

Click any image for a working example with synthetic data. Each tool fits in a single HTML file and has a CLI. Keep original captures and test reports private.

**[BuildSlip](https://github.com/DamienHarry/buildslip)** combines these four JSON summaries with Lighthouse and Istanbul coverage. [Try the six checks](https://damienharry.github.io/DamienHarry/demos/buildslip/). The sample page took 430 ms longer to load. Raise the limit from 250 to 430 ms and see which check still fails. [GitHub Action](https://github.com/DamienHarry/buildslip#github-action) · [中文](https://github.com/DamienHarry/buildslip/blob/main/README.zh-CN.md)

**[Pack a custom offline toolbox](https://damienharry.github.io/DamienHarry/offline.html)** · Select any of 21 tools, or start with the build review, data review, subtitles or physics set. Download the ZIP, extract it and open `index.html`. The files, licenses and checksums are built into the [single-page picker](./offline.html). No sign-up, build step or upload.

## Three things to try in a minute

| Task | Try the sample | Source |
| --- | --- | --- |
| Find a regenerated answer | [Try a sample ZIP](https://damienharry.github.io/chat-export-branch-reader/), search for `Lantern Bay`, compare two answers and save the coastal route. | [Chat Export Branch Reader](https://github.com/DamienHarry/chat-export-branch-reader) |
| Align two subtitle files | [Reset timing and estimate the shift](https://damienharry.github.io/bilingual-subtitle-weaver/). Confirm −450 ms, then snap by 80 ms to remove brief flashes. | [Bilingual Subtitle Weaver](https://github.com/DamienHarry/bilingual-subtitle-weaver) |
| Review a Jupyter change | [Search for `head()`](https://damienharry.github.io/ipynb-diff-desk/), press **R** and export a pull request checklist without the source. | [Notebook Diff Desk](https://github.com/DamienHarry/ipynb-diff-desk) |

以上八款工具均有中英文界面。用 **离线版** 或 **下载离线版** 保存当前版本，不会把导入的个人数据打包进去。工具目录支持按文件名匹配，匹配时无需读取文件正文。

<details>
<summary>Browse the full project list · 查看更多项目</summary>

### Research and media workbench

| Project | What you can reproduce |
| --- | --- |
| [Phase Loom](https://github.com/DamienHarry/phase-loom) | Compare the phase orbit and energy drift of three integrators against an exact spring model. [Run the experiment](https://damienharry.github.io/phase-loom/). |
| [YieldTrace](https://github.com/DamienHarry/yieldtrace) | [Plot a proof stress and locate its measurement bracket](./projects/yieldtrace/docs/example.svg). |
| [Duet Evidence](https://github.com/DamienHarry/duet-evidence) | Compare DeepSeek and Kimi drafts, flag unknown sources and check verbatim quotes against excerpts. |
| [CloseCast](https://github.com/DamienHarry/closecast) | Score three one-session price forecasts with chronological, inspectable prediction errors. |
| [Canopy Census](https://github.com/DamienHarry/canopy-census) | Separate species replacement from nestedness and list exactly which taxa differ between sites. |
| [Cutline Conform](https://github.com/DamienHarry/cutline-conform) | Retimestamp SubRip captions after a video is cut, reordered or repeated. |

### More research and editor tools

- [Source Shelf Browser](https://github.com/DamienHarry/source-shelf-browser) saves notes beside the final URL and title of a page opened in its Chromium reader.
- [Physics Notebook Atlas](./projects/physics-notebook-atlas) turns linked notes into a [study checklist](https://damienharry.github.io/DamienHarry/projects/physics-notebook-atlas/).
- [Deep Brain Research](https://github.com/DamienHarry/deep-brain-research) searches Crossref and runs a paired model review of an evidence packet.
- [Video Margins for VS Code](./projects/vscode-video-margins) searches timestamped notes and merges backups when a clip moves.
- [Matrix Witness](./projects/matrix-witness) verifies exact linear systems, including certificates of inconsistency.
- [Alloy Tie-Line Audit](./projects/alloy-tie-line-audit) shows [phase mass bounds](https://damienharry.github.io/DamienHarry/projects/alloy-tie-line-audit/) and which readings produce them.
- [CC Switch provider inventory](./projects/cc-switch-inventory) reports changes that cancel out in the total and can omit application labels.
- [Transect Diversity](./projects/transect-diversity) shows [where two sites switch order as sample size increases](./projects/transect-diversity/crossing.svg).
- [Close-to-Close Audit](./projects/close-to-close-audit) pairs each signal with the next recorded close and separates unfilled orders.

### Developer tools

| Project | Use it for | Try it |
| --- | --- | --- |
| [LLM Stream Inspector](https://github.com/DamienHarry/llm-stream-inspector) | Reconstruct assistant text and inspect individual server-sent events | [Open inspector](https://damienharry.github.io/llm-stream-inspector/) |
| [JSON Pointer Diff](https://github.com/DamienHarry/json-pointer-diff) | Generate a JSON Patch and its inverse, including escaped keys | [Compare documents](https://damienharry.github.io/json-pointer-diff/) |
| [Notebook Output Cleaner](https://github.com/DamienHarry/notebook-output-cleaner) | Clear Jupyter output, execution timing and widget state before sharing | [Python CLI and tests](https://github.com/DamienHarry/notebook-output-cleaner) |
| [CSV Markdown Workbench](https://github.com/DamienHarry/csv-markdown-workbench) | Choose CSV or TSV columns to share in a GitHub Markdown table | [Convert a table](https://damienharry.github.io/csv-markdown-workbench/) |

### Study, reading and media

| Project | Use it for | Try it |
| --- | --- | --- |
| [FieldAtlas](https://github.com/DamienHarry/fieldatlas) | Trace physics prerequisites and export unresolved concepts from your notes | [Map the example](https://damienharry.github.io/DamienHarry/demos/fieldatlas/) |
| [Study Session Ledger](https://github.com/DamienHarry/study-session-ledger) | Filter study sessions by date, compare subject totals and export notes | [Open journal](https://damienharry.github.io/study-session-ledger/) |
| [Review Calendar](https://github.com/DamienHarry/review-calendar-ics) | Plan spaced reviews and download all-day calendar events | [Build a plan](https://damienharry.github.io/review-calendar-ics/) |
| [Article Heading Map](https://github.com/DamienHarry/article-heading-map) | Jump to headings on MDN, Wikipedia and Python docs with a userscript | [Try the outline](https://damienharry.github.io/article-heading-map/) |
| [Subtitle Offset Studio](https://github.com/DamienHarry/subtitle-offset-studio) | Shift SRT and WebVTT timings and trim cues crossing zero | [Adjust subtitles](https://damienharry.github.io/subtitle-offset-studio/) |
| [Close Price Lab](https://github.com/DamienHarry/close-price-lab) | Inspect historical drawdown, moving averages and holding-period returns from CSV | [Explore sample prices](https://damienharry.github.io/close-price-lab/) |

### Additional offline tools

| Project | What you can check |
| --- | --- |
| [PaperTrail Bridge](https://github.com/DamienHarry/papertrail-bridge) | Replay saved research drafts in Duet Evidence and export selected references. |
| [StreamLoom](https://github.com/DamienHarry/streamloom) | [Jump from a tool-call fragment to its original data line](https://damienharry.github.io/DamienHarry/demos/streamloom/). |
| [Matrix Witness Check](https://github.com/DamienHarry/matrix-witness-check) | Independently verify certificates for rational linear systems. |
| [Strain Ledger](https://github.com/DamienHarry/strain-ledger) | Locate out-of-order samples in tensile-test data without rearranging them. |
| [Quadrat Lens](https://github.com/DamienHarry/quadrat-lens) | Compare species richness under two sampling designs. |
| [Session Lens](https://github.com/DamienHarry/session-lens) | Check trading-session coverage and rolling windows in price data. |
| [CueHarbor](https://github.com/DamienHarry/cueharbor) | [Select a role and export subtitle cuts](https://damienharry.github.io/DamienHarry/demos/cueharbor/). |
| [Rehearsal Delta](https://github.com/DamienHarry/rehearsal-delta) | Find moved, added and removed rehearsals in calendar exports. |

### Community fork

[Antigravity Family Pulse · 星衡](https://github.com/DamienHarry/antigravity-family-pulse) extends [xy-tuoren/agy-family](https://github.com/xy-tuoren/agy-family) with a mobile dashboard. The [disconnected preview](https://damienharry.github.io/antigravity-family-pulse/) uses fictional data. See the fork for upstream notices and deployment guidance.

</details>

<details>
<summary>Reproduce a research result with Python · 离线核对引文</summary>

## Reproduce a research result

- **Try a physics experiment** — [compare integration methods in Phase Loom](https://damienharry.github.io/phase-loom/) or [trace missing prerequisites in FieldAtlas](https://github.com/DamienHarry/fieldatlas#try-it).
- **Check a citation offline** — run the bundled [Duet Evidence example](https://github.com/DamienHarry/DamienHarry/tree/main/projects/duet-evidence) with Python 3.9 or later. It uses synthetic data and needs no API key.

```sh
git clone https://github.com/DamienHarry/DamienHarry.git
cd DamienHarry/projects/duet-evidence
python duet.py example-packet.json --replay example-replay.json
python -m unittest -v
```

Both answers cite `S1`. Only one cites `S2`. The Kimi sample cites `S3`, which is missing from the packet. Look for it under `responses.kimi.unknown`. A citation match alone cannot establish that an answer is correct.

</details>

<details>
<summary>Original standalone HTML releases · 早期离线版</summary>

The following v1.0.0 snapshots predate the latest review, comparison and timing features. Use [the current HTML downloads](https://damienharry.github.io/DamienHarry/tools.html#all/offline) for the latest builds.

- [Chat Export Branch Reader v1.0.0](https://github.com/DamienHarry/chat-export-branch-reader/releases/download/v1.0.0/chat-export-branch-reader.html)
- [Bilingual Subtitle Weaver v1.0.0](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.0.0/bilingual-subtitle-weaver.html)
- [Notebook Diff Desk v1.0.0](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.0.0/ipynb-diff-desk.html)

</details>

## Contributing

[Browse bundled tools](./projects) · [Run the checks](./CONTRIBUTING.md) · [Report a problem](https://github.com/DamienHarry/DamienHarry/issues) · [Security](./SECURITY.md) · [MIT license](./LICENSE)

Include the project name, runtime and smallest synthetic example that reproduces the issue. For a standalone tool, use its own issue tracker. Keep credentials, notebook contents, private messages and real network captures out of public reports.
