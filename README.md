# DamienHarry

I build offline tools for comparing data, reviewing code and editing subtitles. Try a built-in example before opening your own files.

[**Find a tool**](https://damienharry.github.io/DamienHarry/tools.html#en) · [32 demos](https://damienharry.github.io/DamienHarry/tools.html#all/browser/en) · [**Download 6 CLI tools**](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/Offline-CLI.zip) · [**Download 33 apps**](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/DamienHarry-Tools.zip) · [Pick a few](https://damienharry.github.io/DamienHarry/offline.html#en) · [中文指南](./README.zh-CN.md)

**Start with a file**　[ChatGPT export](https://damienharry.github.io/chat-export-branch-reader/#rewind) · [Claude export](https://damienharry.github.io/chat-export-branch-reader/#claude) · [Jupyter notebook](https://damienharry.github.io/ipynb-diff-desk/#order) · [Subtitles](https://damienharry.github.io/bilingual-subtitle-weaver/#cards) · [JSON patch](https://damienharry.github.io/json-pointer-diff/#drift-en)

| [**RowTrail** · Excel and CSV](https://damienharry.github.io/DamienHarry/projects/rowtrail/) | [**HAR Silhouette** · Network timing](https://damienharry.github.io/DamienHarry/projects/har-silhouette/) |
| --- | --- |
| [![Record RB-408 moved from row 3 to 2. Stock dropped from 20 to 8, and price fell from 189 to 169.](./assets/rowtrail.svg)](https://damienharry.github.io/DamienHarry/projects/rowtrail/) | [![Selected requests from a 2.84 second trace show a 280 millisecond gap.](./assets/har-silhouette.svg)](https://damienharry.github.io/DamienHarry/projects/har-silhouette/) |
| Spot a price cut across [two Excel tabs](./projects/rowtrail/examples/inventory.xlsx). [Resolve a double booking](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge) with zero same-cell conflicts. | Explain a 430 ms delay with [two network traces](./projects/har-silhouette/examples/two-runs.zip). Keep URLs private. |
| [Source](https://github.com/DamienHarry/rowtrail) · [中文](./projects/rowtrail/README.zh-CN.md) | [Source](https://github.com/DamienHarry/har-silhouette) · [中文](./projects/har-silhouette/README.zh-CN.md) |
| [**MaskPair** · Screenshot diff](https://damienharry.github.io/DamienHarry/demos/maskpair/) | [**SuiteDelta** · Test changes](https://damienharry.github.io/DamienHarry/demos/suite-delta/) |
| [![Both addresses are covered. The order total changed from $48 to $54.](./assets/maskpair.svg)](https://damienharry.github.io/DamienHarry/demos/maskpair/) | [![Clean passes increased from 18 to 21. Four checks changed or disappeared, 14 stayed clean and 7 became clean.](./assets/suite-delta.svg)](https://damienharry.github.io/DamienHarry/demos/suite-delta/) |
| Mask both images. [Find what changed after the page moved.](https://damienharry.github.io/DamienHarry/demos/maskpair/#shift) | Which checks disappeared? [Replay a CI split](https://damienharry.github.io/DamienHarry/demos/suite-delta/#shards) that saves 47 seconds, then costs 28. |
| [Source](https://github.com/DamienHarry/maskpair) · [中文](https://github.com/DamienHarry/maskpair/blob/main/README.zh-CN.md) | [Source](https://github.com/DamienHarry/suite-delta) · [中文](https://github.com/DamienHarry/suite-delta/blob/main/README.zh-CN.md) |

[![BuildSlip combines the four reports with Lighthouse and Istanbul. Four checks passed, test losses and load time exceeded their limits.](./assets/buildslip.svg)](https://damienharry.github.io/DamienHarry/demos/buildslip/)

**[BuildSlip](https://damienharry.github.io/DamienHarry/demos/buildslip/)** combines the four tools above with Lighthouse and Istanbul coverage. Raise the time limit from 250 to 430 ms. Which of the six checks still fails? [Look at a separate patch](https://damienharry.github.io/DamienHarry/demos/buildslip/#patch) to find two untested surcharges. [Check the booking proof](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge) without loading the workbook. [Source](https://github.com/DamienHarry/buildslip) · [GitHub Action](https://github.com/DamienHarry/buildslip#github-action) · [中文](https://github.com/DamienHarry/buildslip/blob/main/README.zh-CN.md)

**[Get the offline toolbox](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/DamienHarry-Tools.zip)** · Download all 33 apps (4.4 MB) or [build a smaller ZIP](https://damienharry.github.io/DamienHarry/offline.html#en). Extract the entire folder and open `index.html` to browse by category in English or Chinese. [Release notes and checksums](https://github.com/DamienHarry/DamienHarry/releases/tag/tool-finder-v1.3.0) · [Check the ZIP against the release source](https://github.com/DamienHarry/DamienHarry/blob/tool-finder-v1.3.0/scripts/portable/README.md#rebuild-or-check-a-zip)

**[Try nine terminal examples](https://damienharry.github.io/DamienHarry/commands.html#reader)** · [Download all six scripts](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/Offline-CLI.zip) (462 KB), extract the folder and open its `index.html`. [Check the ZIP](https://github.com/DamienHarry/DamienHarry/blob/tool-finder-v1.3.0/scripts/commands/README.md#check-or-rebuild-the-kit) · [Browse the CLI directory](https://damienharry.github.io/DamienHarry/tools.html#all/cli/en)

- [Chat Export Branch Reader](https://github.com/DamienHarry/chat-export-branch-reader/releases/download/v1.3.0/compare.cjs) pairs two conversations that share an ID across apps. Try `node compare.cjs --demo --rows`.
- [RowTrail](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs) and [BuildSlip](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs) show [why a schedule fails](https://damienharry.github.io/DamienHarry/commands.html#both) when both bookings get priority.
- [Notebook Merge](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.2.0/merge.cjs) explains [why two moves form a loop](https://damienharry.github.io/DamienHarry/commands.html#merge) even when the cell edits agree.
- [Anki Note Review](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.3.0/updates.cjs) detects [a replaced note](https://damienharry.github.io/DamienHarry/commands.html#anki) when both exports show the same totals.
- [Notebook Output Cleaner](https://github.com/DamienHarry/notebook-output-cleaner/releases/download/v0.1.0/notebook-clean.pyz) catches a staged edit that leaves the file size unchanged.

## Quick experiments

- **Can two versions both reach 18/18 and still disagree?** [Flip one notification switch](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#compare-en). Six of eight settings change. [Check what the saved tests missed](https://damienharry.github.io/DamienHarry/demos/buildslip/#wording). [Compare two pickup screens](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#pickup-en). Change 12 to 22 in [PluralDeck](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#en) to catch the Polish noun. [See why 32/32 can still fail](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu). [Source](https://github.com/DamienHarry/pluraldeck).
- **How can equal totals hide two price changes?** [Replay six rates](https://damienharry.github.io/DamienHarry/demos/lagproof/) in [LagProof](https://github.com/DamienHarry/lagproof). Both totals are 108, but the saved rates need incompatible refresh times. [Try three invoices](https://damienharry.github.io/DamienHarry/demos/lagproof/#values) that agree in pairs and never together. [Compare the three counts](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag) in BuildSlip.
- **Which npm dependencies leave together?** In [OmitMap](https://damienharry.github.io/DamienHarry/demos/omitmap/), each exporter alone accounts for one installation path. Leaving out both removes ten. [See a swap with zero net growth](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm) · [Source](https://github.com/DamienHarry/omitmap).
- **Find the working link that opens the wrong chapter.** [Try Heading Bridge](https://damienharry.github.io/DamienHarry/demos/heading-bridge/). One link lands on line 16 or 20 depending on the renderer. [Swap two addresses](https://damienharry.github.io/DamienHarry/demos/heading-bridge/#swap) and catch the change in the saved HTML. [Source](https://github.com/DamienHarry/heading-bridge).
- **Where did the last digit go?** [Follow a parcel ID](https://damienharry.github.io/DamienHarry/demos/streamloom/#sdk) from two Vercel AI SDK fragments to the final input. `993` became `992`. [Switch to strings](https://damienharry.github.io/DamienHarry/demos/streamloom/#strings) to keep both IDs. [Source](https://github.com/DamienHarry/streamloom).
- **Do the drafts share a source?** [Try the citation report](https://damienharry.github.io/DamienHarry/projects/deep-brain-research/examples/overlap.html#en). The two sets of labels never overlap, yet removing the calibration log puts both drafts below two sources. [Check a saved review](https://github.com/DamienHarry/deep-brain-research).
- **Where did my old answer go?** [Compare two exports](https://damienharry.github.io/chat-export-branch-reader/#rewind) in [Chat Export Branch Reader](https://github.com/DamienHarry/chat-export-branch-reader). Both contain 11 visible messages. Open the old 23:40 reply on path 2, [spot a changed digit](https://damienharry.github.io/chat-export-branch-reader/#rewritten), or [find two clues](https://damienharry.github.io/chat-export-branch-reader/#clues) that landed on different branches. [Try ChatGPT and Claude together](https://damienharry.github.io/chat-export-branch-reader/#claude). Both chats have the same title and ID. Only the Claude reply switches lockers from 17 to 42. Before sharing an excerpt, [catch three spellings a literal mask missed](https://damienharry.github.io/chat-export-branch-reader/#mask).
- **Align subtitles.** [Try the drift demo](https://damienharry.github.io/bilingual-subtitle-weaver/#drift) in [Bilingual Subtitle Weaver](https://github.com/DamienHarry/bilingual-subtitle-weaver). A fixed shift matches 3 of 48 cue edges. A time scale correction matches all 48. [Try making two Anki cards](https://damienharry.github.io/bilingual-subtitle-weaver/#cards) and see why a 1 ms shift can put “Sure.” on the wrong side of a question.
- **Correct a card you already study.** [Two replies say “Thanks!”](https://damienharry.github.io/bilingual-subtitle-weaver/updates.html#en) Change the one at 13 seconds and keep a personal edit at 17 seconds. [See why matching counts can hide a replacement](https://damienharry.github.io/bilingual-subtitle-weaver/updates.html#identity). Back up your collection and [verify the import](https://github.com/DamienHarry/bilingual-subtitle-weaver/blob/main/docs/updates.md).
- **The total is still 200. Where did 20 go?** [Check a missing step](https://damienharry.github.io/ipynb-diff-desk/#order) in [Notebook Diff Desk](https://github.com/DamienHarry/ipynb-diff-desk). Select **Total only**, then add C5. Only one of three possible histories explains the fee. [Try two histories that leave identical files](https://damienharry.github.io/ipynb-diff-desk/#points).
- **Can both moves fit?** [Merge three versions](https://damienharry.github.io/ipynb-diff-desk/merge.html#loop) of a train report. No competing cell edits, but the order forms a loop. Choose **Prefer B** to keep the observation A added. [Read an active Git conflict](https://github.com/DamienHarry/ipynb-diff-desk/blob/main/docs/Merge.md#read-a-real-git-conflict).
- **Find the missing last event.** [Open a three-event stream](https://damienharry.github.io/llm-stream-inspector/) in [LLM Stream Inspector](https://github.com/DamienHarry/llm-stream-inspector). Two events can dispatch. See why the last one is still pending.

[中文目录](https://damienharry.github.io/DamienHarry/tools.html#zh)可以按文件名推荐工具，无需读取文件正文。[自选离线包](https://damienharry.github.io/DamienHarry/offline.html#zh)仅包含程序、示例、许可和校验清单。

<details>
<summary>Browse the full project list · 查看更多项目</summary>

### Research and media workbench

| Project | What you can reproduce |
| --- | --- |
| [Phase Loom](https://github.com/DamienHarry/phase-loom) | Compare the phase orbit and energy drift of three integrators against an exact spring model. [Run the experiment](https://damienharry.github.io/phase-loom/). |
| [YieldTrace](https://github.com/DamienHarry/yieldtrace) | [Test a 330 MPa reference](https://damienharry.github.io/DamienHarry/demos/yieldtrace/#branches). Two paths through line 8 reach it. The path without that reading falls short. |
| [Duet Evidence](https://github.com/DamienHarry/duet-evidence) | [The trial changed to 18 ms. Why does a search still find 15 ms?](https://damienharry.github.io/DamienHarry/demos/duet-evidence/) [Check what an ellipsis left out.](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps) |
| [CloseCast](https://github.com/DamienHarry/closecast) | [One missing close, three possible winners.](./projects/closecast/docs/mae.svg) Check the two ties at 102 and 108. |
| [Canopy Census](https://github.com/DamienHarry/canopy-census) | Separate species replacement from nestedness and list exactly which taxa differ between sites. |
| [Cutline Conform](https://github.com/DamienHarry/cutline-conform) | Follow a camera through an OpenTimelineIO or CSV edit. Audit every trimmed or repeated subtitle. |

### More research and editor tools

- [Source Shelf Browser](https://github.com/DamienHarry/source-shelf-browser) traces quotes to your reading notes. [Find the misplaced 15 ms reading](https://damienharry.github.io/DamienHarry/projects/source-shelf-browser/#review) and export the reviewed sources for Pandoc or Zotero.
- [Physics Notebook Atlas](./projects/physics-notebook-atlas) turns linked notes into a [study checklist](https://damienharry.github.io/DamienHarry/projects/physics-notebook-atlas/).
- [Deep Brain Research](https://github.com/DamienHarry/deep-brain-research) searches Crossref and checks saved reviews. [Remove one DOI](https://damienharry.github.io/DamienHarry/projects/deep-brain-research/examples/overlap.html#en) to see why four different labels can hide a shared source.
- [Video Margins for VS Code](./projects/vscode-video-margins) searches timestamped notes and merges backups when a clip moves.
- [Matrix Witness](./projects/matrix-witness) verifies exact linear systems, including certificates of inconsistency.
- [Alloy Tie-Line Audit](./projects/alloy-tie-line-audit) shows [phase mass bounds](https://damienharry.github.io/DamienHarry/projects/alloy-tie-line-audit/) and which readings produce them.
- [CC Switch provider inventory](./projects/cc-switch-inventory) reports changes that cancel out in the total and can omit application labels.
- [Transect Diversity](./projects/transect-diversity) shows [where two sites switch order as sample size increases](./projects/transect-diversity/crossing.svg).
- [Close-to-Close Audit](./projects/close-to-close-audit) pairs each signal with the next recorded close and separates unfilled orders.

### Developer tools

| Project | What to try |
| --- | --- |
| [LLM Stream Inspector](https://github.com/DamienHarry/llm-stream-inspector) | Inspect SSE framing and UTF-8 splits. [Try three HAR responses](https://damienharry.github.io/llm-stream-inspector/#har) |
| [JSON Pointer Diff](https://github.com/DamienHarry/json-pointer-diff) | [The old value matches, but the record changed.](https://damienharry.github.io/json-pointer-diff/#drift-en) Check a patch on a newer file by ID or [compare two files](https://damienharry.github.io/json-pointer-diff/#stops-en). |
| [Notebook Output Cleaner](https://github.com/DamienHarry/notebook-output-cleaner) | [Clean the staged Git version](https://github.com/DamienHarry/notebook-output-cleaner#clean-only-the-staged-version). Keep local outputs and later edits on disk. |
| [CSV Markdown Workbench](https://github.com/DamienHarry/csv-markdown-workbench) | Publish selected CSV rows and columns. [Check a README for manual edits](https://damienharry.github.io/csv-markdown-workbench/) |

### Study, reading and media

| Project | What to try |
| --- | --- |
| [FieldAtlas](https://github.com/DamienHarry/fieldatlas) | [Move one minute to save ten](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#windows). [Lock the second break](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#locked) and it takes six minutes of transfers to fit the same lessons. |
| [Study Session Ledger](https://github.com/DamienHarry/study-session-ledger) | [Try the sample journal](https://damienharry.github.io/study-session-ledger/#review) and export one date per subject without notes. |
| [Review Calendar](https://github.com/DamienHarry/review-calendar-ics) | [Why do nine reviews fail to fit in twelve slots?](https://damienharry.github.io/review-calendar-ics/#balance) Compare two ways to resolve the conflict. |
| [Article Heading Map](https://github.com/DamienHarry/article-heading-map) | Save a reading list on MDN, Wikipedia or the Python docs. [Check a moved section](https://damienharry.github.io/article-heading-map/#moved). |
| [Subtitle Offset Studio](https://github.com/DamienHarry/subtitle-offset-studio) | [Find a cut](https://damienharry.github.io/subtitle-offset-studio/#cuts) from two subtitle versions, preview the translation or [correct drift](https://damienharry.github.io/subtitle-offset-studio/). |
| [Close Price Lab](https://github.com/DamienHarry/close-price-lab) | [Can a missing close hide a 25% drawdown?](https://damienharry.github.io/close-price-lab/) [Try 94, 95 and 100 for Wednesday](https://damienharry.github.io/close-price-lab/#wednesday) to see which price settles it. |

### Additional offline tools

| Project | What you can check |
| --- | --- |
| [PaperTrail Bridge](https://github.com/DamienHarry/papertrail-bridge) | [Two papers swap places](https://damienharry.github.io/DamienHarry/demos/papertrail-bridge/#drafts) while every printed sentence stays the same. [Restore five citations](https://damienharry.github.io/DamienHarry/demos/papertrail-bridge/) after a library change. |
| [StreamLoom](https://github.com/DamienHarry/streamloom) | [Check whether parcels changed lockers](https://damienharry.github.io/DamienHarry/demos/streamloom/#compare), or [trace a tool-call fragment](https://damienharry.github.io/DamienHarry/demos/streamloom/). |
| [Matrix Witness Check](https://github.com/DamienHarry/matrix-witness-check) | [Four changes could fix the calculation](https://damienharry.github.io/DamienHarry/projects/matrix-witness/examples/trace.html#en). Choose **4**, then **6**, to identify one multiplier. |
| [Strain Ledger](https://github.com/DamienHarry/strain-ledger) | Find out why [11 drops in measured strain](https://github.com/DamienHarry/strain-ledger#check-how-far-the-reversals-reach) put 16 readings outside the longest increasing sequence. |
| [Quadrat Lens](https://github.com/DamienHarry/quadrat-lens) | Compare species richness under two sampling designs. |
| [Session Lens](https://github.com/DamienHarry/session-lens) | Request one missing price or two. The best pair skips the best single date. Export a plan for CloseCast and Close Price Lab. |
| [CueHarbor](https://github.com/DamienHarry/cueharbor) | [Avoid 1.4 seconds of overlapping cues](https://damienharry.github.io/DamienHarry/demos/cueharbor/#padding-en) and keep the shared reply. Export a cut list and retimed SRT. |
| [Rehearsal Delta](https://github.com/DamienHarry/rehearsal-delta) | [Move 3 of 38 meetings across daylight saving changes](https://damienharry.github.io/DamienHarry/demos/rehearsal-delta/) and keep rehearsal dates fixed. |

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
<summary>Download a single HTML file · 单文件离线版</summary>

Save a file and open it locally. Each release includes its license and SHA-256 checksums.

- [Chat Export Branch Reader v1.3.0](https://github.com/DamienHarry/chat-export-branch-reader/releases/download/v1.3.0/chat-export-branch-reader.html) · [Compare ChatGPT and Claude exports](https://github.com/DamienHarry/chat-export-branch-reader/releases/tag/v1.3.0)
- [Bilingual Subtitle Weaver v1.3.0](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.3.0/bilingual-subtitle-weaver.html) · [Review Anki corrections](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.3.0/updates.html) · [Release notes](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/tag/v1.3.0)
- [Notebook Diff Desk v1.2.0](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.2.0/ipynb-diff-desk.html) · [Merge notebooks](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.2.0/merge.html) · [Release notes](https://github.com/DamienHarry/ipynb-diff-desk/releases/tag/v1.2.0)

The 33-app ZIP also includes these two pages as `anki-updates.html` and `notebook-merge.html`.

[Browse all single-file downloads](https://damienharry.github.io/DamienHarry/tools.html#all/offline/en)

</details>

## Contributing

[Browse bundled tools](./projects) · [Run the checks](./CONTRIBUTING.md) · [Report a problem](https://github.com/DamienHarry/DamienHarry/issues) · [Security](./SECURITY.md) · [MIT license](./LICENSE)

Include the project name, runtime and smallest synthetic example that reproduces the issue. For a standalone tool, use its own issue tracker. Keep credentials, notebook contents, private messages and real network captures out of public reports.
