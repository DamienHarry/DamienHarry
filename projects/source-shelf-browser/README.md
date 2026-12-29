# Source Shelf Browser

**The quote is real. The citation points to the wrong experiment.**

Keep the page, title and reading note together. Give a reviewer just the selected passages. When answers come back, trace each quoted line to your own notes, even if two pages contained the same passage.

[Try five quotes](https://damienharry.github.io/DamienHarry/projects/source-shelf-browser/#review) · [中文指南](README.zh-CN.md) · [Download one HTML file](https://raw.githubusercontent.com/DamienHarry/source-shelf-browser/main/index.html) · [Synthetic examples](examples/)

![A response assigns 15 ms to the trial. The local control note contains the line.](docs/review-en-US.png)

## Find the 15 ms reading

Open [index.html](index.html) in a current browser and choose **Try five quotes**. No installation, API key or model required. The sample uses fictional measurements.

1. The first answer attributes “The control stayed at 15 ms.” to **S1**. Compare it with the highlighted line in **S2**. S1 reports 18 ms.
2. Choose **Repeated** to see two lamp readings. **Not found** shows a claimed 11 ms result that appears nowhere in the selected excerpts.
3. Choose **Include critiques** to compare drafts and peer reviews. Open **Which sources did each response cite?** for unused or unknown IDs, including a stray `[S8]` outside a quotation.

The sample uses its own data. Opening the demo directly does not load a personal notebook. **Save counts only** leaves out all text, IDs, checksums, titles, URLs and provider names.

## Use your own notes

1. In **Notebook**, save an HTTPS address, title and excerpt. Search and select 1–12 notes. Expand any selection to check its original address. The arrows change the order of S1, S2 and so on.
2. Write a question and choose [Duet Evidence](https://github.com/DamienHarry/duet-evidence) or [Deep Brain Research](https://github.com/DamienHarry/deep-brain-research). **Preview JSON** shows exactly what the packet includes. Inspect passages and the question for private details and make sure you can share them.
3. Save the **packet**, **private map** and a **JSON backup** from *Export and restore*. Give only the packet to the review tool. Changing selection, order, question or format clears the preview. Keep the new packet and its matching map together.
4. Save the review tool’s full report. Return to the original notebook and choose **Check quotes**. Load the private map and report. **Check now** can reuse a map from the current preview.

| File | Contents |
| --- | --- |
| Packet | Question, selected text and generated IDs. The research format adds generic labels. |
| Private map | Ordered note checksums, packet fingerprint and file checksum. No note text, URLs, titles or dates. |
| Notebook backup | All notes, including filtered items, full addresses and timestamps. Keep private. |
| Full report | Answer text and IDs. A research review includes the original packet as well. Keep private. |

**Keep the right map.** Two identical packets have the same fingerprint even if you picked different copies of an excerpt. Only the map identifies the selected notes. Checksums detect mix-ups and can link files. They provide neither encryption nor proof of authorship. A modified note, a different packet or missing originals can stop a review. Restore the corresponding backup if needed.

## Check from a terminal

Node.js 22.12+ is sufficient. The first example prints counts. The second adds IDs, provider labels and locations and deliberately exits with code 1.

```sh
node shelf-review.cjs examples/notebook.json examples/private-map.json examples/duet-report.json
node shelf-review.cjs examples/notebook.json examples/private-map.json examples/research-review.json --rows --check
```

Expect 5 direct quotes with 3 to review in the first example and 6 with 3 to review in the second. Without `--check`, a completed review exits 0. With it, any non-unique result, unknown ID, response without a known citation, or report with no direct quotes exits 1. Invalid input exits 2. Treat `--rows` output as private.

To reproduce the reports offline, put the two Python repositories beside this checkout. From this directory run the following with UTF-8 output. Neither command calls a model.

```sh
python3 ../duet-evidence/duet.py examples/duet-packet.json --replay examples/replay.json > duet.json
python3 ../deep-brain-research/research.py replay examples/research-packet.json examples/answers.json > research.json
```

### How matching works

- Duet supplies a packet fingerprint. For Research, the app recomputes it from the recorded question and source texts. It checks both answers or both drafts and critiques, ignoring previously stored match decisions.
- Direct quotes use straight or curly double quotes followed by a bracketed ID, for example `“15 ms” [S2]`. A line feed within the quote breaks this pattern. Consecutive whitespace collapses to one space. Case and punctuation matter.
- One match means one occurrence **in the cited note**. If none exists, the app searches only the other selected passages. It shows a single alternative or several possibilities without editing the answer. For repeated text it displays the first two occurrences, including overlaps.
- Lines and columns start at 1. Note offsets count Unicode code points from 0 with an exclusive end. A match cannot establish the truth of a claim or validate a paraphrase.
- Use UTF-8 JSON. The limits are 4 MiB per report, 16 KiB per map, 160,000 UTF-16 units per response, 300 quotes and 300 distinct unknown IDs.

## Take reviewed sources into a paper

Expand **Prepare references for Pandoc or Zotero**. Real reports start with no sources selected. Pick the web pages you used. Edit the titles and addresses, add an optional prefix and preview the exact [CSL-JSON](examples/references.json) before saving. A prefix like `trial` gives `[@trial-S1]`. Use different prefixes across packets.

Queries and anchors start removed. They can distinguish two destinations, so review the resulting addresses and any warnings. Paths and titles may also contain private details. The export includes only bibliographic IDs, webpage type, titles and URLs. Supply author and publication information separately. The note date does not establish either publication or access time.

Import the JSON with Zotero’s file importer, or render [two sample citations](examples/citations.md) with Pandoc.

```sh
pandoc --citeproc --bibliography=examples/references.json examples/citations.md -t plain
```

## Storage and the desktop reader

The standalone notebook never visits entered addresses. The hosted demo, portable launcher and `#temp` mode keep notes only until reload. A local file normally uses browser storage, which varies by browser and path. **Save a backup before moving, reloading or clearing data.** The backup contains all notes, up to 5,000 notes, 20,000 UTF-16 units per body and 8 MiB total. Local quotas can be lower.

Restoring previews additions and exact duplicates before merging. A second window changing the notebook pauses editing. A failed write retains the draft. Markdown exports all notes and can drop URL queries and fragments.

For actual navigation use Electron on a supported desktop. Run `npm ci` and `npm start`. Installing Electron downloads a runtime. Select **Open reader**, navigate to a source, then **Use the open page** before saving your observation. The separate in-memory reader has no notebook bridge. Capturing fixes the title and final address until the next capture. Websites opened there receive normal network requests.

## Development

Edit [the template](src/page.html), [styles](style.css), [notebook](shelf.js), [review logic](review.js) or [renderer](renderer.js). Build and verify the standalone file without npm dependencies.

```sh
node build.cjs
node build.cjs --check
node --test shelf.test.cjs
```

After installing Electron, `npm run smoke` tests the isolated reader, capture, save, packet and demo with a separate temporary profile. Optional [browser checks](browser_test.py) use Python Playwright and a locally installed engine selected with `ENGINE=chromium`, `firefox` or `webkit`. They serve only the in-memory fixture.

## License

[MIT](LICENSE).

## Project history

[Original project files and history](https://github.com/DamienHarry/DamienHarry/tree/c6c83db4aa981607a092350eeecd2d77cecf84d5/projects/source-shelf-browser).
