# DamienHarry

I build small tools for checking research results, tracing physics prerequisites and editing media. The [projects directory](https://github.com/DamienHarry/DamienHarry/tree/main/projects) contains runnable source and examples. The tables below also link to standalone repositories.

[**Find a tool by task or file type · 按用途查找工具**](https://damienharry.github.io/DamienHarry/tools.html) · [Browser demos](https://damienharry.github.io/DamienHarry/tools.html#all/browser) · [Offline downloads](https://damienharry.github.io/DamienHarry/tools.html#all/offline)

## Try it with sample data

Open a demo first, or download one HTML file and open it in a browser. 这三款工具均支持中文界面，可用内置示例试用。处理私人文件时，建议先下载离线版。

| Project | Try this | Open | Download |
| --- | --- | --- | --- |
| [Chat Export Branch Reader](https://github.com/DamienHarry/chat-export-branch-reader) | Search for `Lantern Bay` in a chat archive and export just the alternate route. | [Demo](https://damienharry.github.io/chat-export-branch-reader/) | [HTML](https://github.com/DamienHarry/chat-export-branch-reader/releases/download/v1.0.0/chat-export-branch-reader.html) |
| [Bilingual Subtitle Weaver](https://github.com/DamienHarry/bilingual-subtitle-weaver) | Align six English cues with four Chinese cues and save bilingual SRT or VTT. | [Demo](https://damienharry.github.io/bilingual-subtitle-weaver/) | [HTML](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.0.0/bilingual-subtitle-weaver.html) |
| [Notebook Diff Desk](https://github.com/DamienHarry/ipynb-diff-desk) | Find a moved Jupyter chart and review code edits without the output noise. | [Demo](https://damienharry.github.io/ipynb-diff-desk/) | [HTML](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.0.0/ipynb-diff-desk.html) |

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

## Research and media workbench

| Project | What you can reproduce |
| --- | --- |
| [Phase Loom](https://github.com/DamienHarry/phase-loom) | Compare the phase orbit and energy drift of three integrators against an exact spring model. [Run the experiment](https://damienharry.github.io/phase-loom/). |
| [YieldTrace](https://github.com/DamienHarry/yieldtrace) | Recover an offset proof stress and the two measured strain points that bracket it. |
| [Duet Evidence](https://github.com/DamienHarry/duet-evidence) | Compare DeepSeek and Kimi drafts, flag unknown sources and check verbatim quotes against excerpts. |
| [CloseCast](https://github.com/DamienHarry/closecast) | Score three one-session price forecasts with chronological, inspectable prediction errors. |
| [Canopy Census](https://github.com/DamienHarry/canopy-census) | Separate species replacement from nestedness and list exactly which taxa differ between sites. |
| [Cutline Conform](https://github.com/DamienHarry/cutline-conform) | Retimestamp SubRip captions after a video is cut, reordered or repeated. |

## More research and editor tools

- [Source Shelf Browser](https://github.com/DamienHarry/source-shelf-browser) saves notes beside the final URL and title of a page opened in its Chromium reader.
- [Physics Notebook Atlas](./projects/physics-notebook-atlas) turns linked physics notes into a prerequisite map.
- [Deep Brain Research](https://github.com/DamienHarry/deep-brain-research) searches Crossref and runs a paired model review of an evidence packet.
- [Video Margins for VS Code](./projects/vscode-video-margins) attaches notes to local video timestamps.
- [Matrix Witness](./projects/matrix-witness) verifies exact linear systems, including certificates of inconsistency.
- [Alloy Tie-Line Audit](./projects/alloy-tie-line-audit) calculates phase fractions and bounded reading errors.
- [CC Switch provider inventory](./projects/cc-switch-inventory) compares provider counts across local configuration snapshots.
- [Transect Diversity](./projects/transect-diversity) compares sampling effort and community dissimilarity.
- [Close-to-Close Audit](./projects/close-to-close-audit) records when each trading signal can be executed.

## Developer tools

| Project | Use it for | Try it |
| --- | --- | --- |
| [LLM Stream Inspector](https://github.com/DamienHarry/llm-stream-inspector) | Reconstruct assistant text and inspect individual server-sent events | [Open inspector](https://damienharry.github.io/llm-stream-inspector/) |
| [JSON Pointer Diff](https://github.com/DamienHarry/json-pointer-diff) | Find changed JSON values and paths, including escaped keys | [Compare documents](https://damienharry.github.io/json-pointer-diff/) |
| [Notebook Output Cleaner](https://github.com/DamienHarry/notebook-output-cleaner) | Clear Jupyter output, execution timing and widget state before sharing | [Python CLI and tests](https://github.com/DamienHarry/notebook-output-cleaner) |
| [CSV Markdown Workbench](https://github.com/DamienHarry/csv-markdown-workbench) | Turn CSV or TSV into a GitHub Markdown table | [Convert a table](https://damienharry.github.io/csv-markdown-workbench/) |

## Study, reading and media

| Project | Use it for | Try it |
| --- | --- | --- |
| [FieldAtlas](https://github.com/DamienHarry/fieldatlas) | Trace physics prerequisites and export unresolved concepts from your notes | [Notebook and example](https://github.com/DamienHarry/fieldatlas#try-it) |
| [Study Session Ledger](https://github.com/DamienHarry/study-session-ledger) | Search study sessions, total minutes and export notes | [Open journal](https://damienharry.github.io/study-session-ledger/) |
| [Review Calendar](https://github.com/DamienHarry/review-calendar-ics) | Plan spaced reviews and download all-day calendar events | [Build a plan](https://damienharry.github.io/review-calendar-ics/) |
| [Article Heading Map](https://github.com/DamienHarry/article-heading-map) | Jump to headings on MDN, Wikipedia and Python docs with a userscript | [Try the outline](https://damienharry.github.io/article-heading-map/) |
| [Subtitle Offset Studio](https://github.com/DamienHarry/subtitle-offset-studio) | Shift SRT and WebVTT timings and trim cues crossing zero | [Adjust subtitles](https://damienharry.github.io/subtitle-offset-studio/) |
| [Close Price Lab](https://github.com/DamienHarry/close-price-lab) | Inspect historical drawdown, moving averages and holding-period returns from CSV | [Explore sample prices](https://damienharry.github.io/close-price-lab/) |

## Additional offline tools

| Project | What you can check |
| --- | --- |
| [PaperTrail Bridge](https://github.com/DamienHarry/papertrail-bridge) | Replay saved research drafts in Duet Evidence and export selected references. |
| [StreamLoom](https://github.com/DamienHarry/streamloom) | Find incomplete tool calls in recorded event streams without running the calls. |
| [Matrix Witness Check](https://github.com/DamienHarry/matrix-witness-check) | Independently verify certificates for rational linear systems. |
| [Strain Ledger](https://github.com/DamienHarry/strain-ledger) | Locate out-of-order samples in tensile-test data without rearranging them. |
| [Quadrat Lens](https://github.com/DamienHarry/quadrat-lens) | Compare species richness under two sampling designs. |
| [Session Lens](https://github.com/DamienHarry/session-lens) | Check trading-session coverage and rolling windows in price data. |
| [CueHarbor](https://github.com/DamienHarry/cueharbor) | Convert legacy Chinese subtitles or select WebVTT voices for UTF-8 SRT. |
| [Rehearsal Delta](https://github.com/DamienHarry/rehearsal-delta) | Find moved, added and removed rehearsals in calendar exports. |

## Reporting a problem

For a bundled tool, [open an issue here](https://github.com/DamienHarry/DamienHarry/issues) with the project path, runtime version, smallest synthetic input, expected result and actual output. For a standalone repository, use its own issue tracker. Remove keys, private notes and real captures before sharing.

[MIT license](https://github.com/DamienHarry/DamienHarry/blob/main/LICENSE)
