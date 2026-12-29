# RowTrail

**Diff two CSV files by key, even when someone sorted the spreadsheet.** Find the cells that changed, set aside ambiguous IDs, and replay a problem with substitute data.

[Open the demo](https://damienharry.github.io/DamienHarry/projects/rowtrail/) · [Single HTML file](./index.html) · [中文说明](./README.zh-CN.md) · [CLI](#use-it-in-ci) · [Sample data](./examples/)

[![RowTrail compares two inventory CSVs. Studio shelf moved from record 3 to 2, lost 12 units and dropped in price.](docs/en.png)](https://damienharry.github.io/DamienHarry/projects/rowtrail/)

## Find the price cut

Download [index.html](./index.html) with GitHub’s **Download raw file** button and open the saved page. It contains the whole app and synthetic examples. No server or account required.

1. Select **price** under **Edits by column**. Two products have new prices.
2. **RB-408** moved from record 3 to record 2. Its price fell from `189.00` to `169.00`. A line diff would also flag rows that merely moved.
3. Choose **Examples → Orders**. Two lines share an order number. In **Match rules**, set both `order_id` and `line` to **Row key**. The ambiguous group resolves to one quantity change.
4. Try your own files. The first import clears the samples. Drop both files together in before/after order, or paste a tab-separated range into each side.

**Review the suggested key.** A unique column can be a poor identifier. The browser ranks up to 24 shared columns and some two-column combinations using up to 1,200 initial records per table. Comparison always checks every record. The CLI requires an explicit key or rules file.

## Use it in CI

From the project directory, use Node.js 22+ with no package installation.

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku
node rowtrail.cjs examples/before.csv examples/after.csv --rules examples/stock-rules.json --format markdown
```

| Inventory comparison | Changed rows | Changed cells | Added | Removed | Unchanged |
| --- | ---: | ---: | ---: | ---: | ---: |
| Match by SKU | 4 | 7 | 2 | 1 | 7 |
| Ignore price | 3 | 5 | 2 | 1 | 8 |

For your own orders, make a change fail the check and emit a Markdown table.

```sh
node rowtrail.cjs old.csv new.csv --key order_id --key line --ignore updated_at --check --format markdown
```

With `--check`, exit **0** means no differences, **1** means differences or unresolved records, and **2** indicates an input or configuration error. Without it, valid comparisons exit 0. Use `--help` for all flags and `--suggest` to inspect candidates before writing rules.

## Reproduce a mismatch without sending the sheet

A teammate needs to see which records collide under a composite key. Select **Export → Structural case**. Review the preview and save the JSON. Your teammate can drop this **one file** on RowTrail or use **Examples → Open a saved case**. It replaces both tables and locks the matching settings for the replay. Open a new table to leave replay mode.

[Try the 380-byte inventory case](./examples/inventory.case.json) · [See the export preview](./docs/case-en.png)

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku --format case > stock.case.json
node rowtrail.cjs --replay stock.case.json --format markdown
node rowtrail.cjs --replay examples/inventory.case.json --check
```

The last command exits **1** for the four changed records, two additions and one removal. The replay supports `--format` and `--check`. Supply matching options when you create the case.

- RowTrail assigns local column and key numbers, marks edited fields, builds substitute tables and verifies them with the comparison engine. The case omits source filenames, headers and cell contents. For example, the first changed key becomes `k1` with edits in `c4`, `c5` and `c6`.
- **Review the structure for sensitivity.** Sizes, column order, key and ignored column positions, the trim setting, equality of each key component, blank keys, row positions and edits remain visible. These patterns can identify a dataset. Share only counts if needed.
- A case reproduces matching and edit positions after parsing. To report a quoting, encoding or exact-value problem, use a small invented CSV. The two tables together may contain up to 250,000 cells including headers for this export.

## What the comparison means

- Headers match by exact name. Row order and column order are immaterial. Record 1 is the header. Quoted newlines do not increment the record number.
- Keys are exact strings, including spaces and leading zeroes. An empty or whitespace-only part, or a duplicate on either side, holds back **every record in the group**. Inspect both sides before changing keys.
- Changed cells cover shared, compared columns. Schema additions and removals have independent counts. Numbers and dates stay strings. `--trim` removes outer whitespace for value comparison only. CRLF and CR are normalized to LF.
- UTF-8 CSV, TSV, semicolon and pipe delimiters work. Auto-detection uses unquoted separators in the header. If ambiguous, select a delimiter explicitly. Rules store column choices and trimming. Set the delimiter separately for each run.
- Up to 12 MiB per file, 100,000 data rows, 256 columns and one million total cells per side. Headers are nonempty, unique and at most 256 UTF-16 code units. Very large comparisons can use hundreds of megabytes of memory. Split larger datasets by complete key groups.
- The program does not read Excel workbooks, run formulas, infer renames, perform fuzzy joins or generate patches. Export your sheet to CSV first.

## Choose an export

| Export | What a reviewer can see |
| --- | --- |
| Counts JSON or Markdown | Aggregate totals, including unresolved groups. No filenames, headers, keys or values. |
| Detailed JSON | Rules, headers, edits and positions of changed, added, removed or unresolved groups. A zero-based `field` indexes `columns.fields`. Added and removed records include keys and positions. Full rows stay in the viewer. |
| Structural case | Replace headers and values with local placeholders. Keep key patterns and the positions of edits for replay. |
| Reusable rules | Key and ignored column names plus the trim option. Reopen in **Match rules** or use `--rules`. |

All exports cover the entire comparison. Search and filters affect the view only. The page makes no application data requests and stores no session. Loading the hosted demo contacts GitHub Pages. Use a trusted offline copy for sensitive tables. Review even aggregate counts before sharing.

## Combine checks in one review

Count changed rows alongside test results and coverage. The sample has four edits, two additions and one removal. Use the default statistics JSON to omit keys and cell values. Open the `rowtrail-counts/1` file in [BuildSlip](https://github.com/DamienHarry/buildslip) on its own or with the other reports from the same run.

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku > rows.json
```

## Develop

Edit files in [src](./src/), then run the following. The checked-in page is generated deterministically from the same engine as the CLI.

```sh
node build.cjs
node build.cjs --check
node --test core.test.cjs cli.test.cjs case.test.cjs
```

Tests include 600 independently matched table pairs, 200 CSV round trips, 700 randomized case replays, and parity between the shipped HTML and CLI. The optional [browser check](./browser_test.py) uses Python Playwright and Chromium. Run `python browser_test.py` with Playwright installed. Set `CHROMIUM_PATH` for a system browser. All content is served from memory and external requests fail the test.

Chromium is the default. Install the other Playwright engines with `python -m playwright install firefox webkit`. Set `TEST_ENGINE` to `firefox` or `webkit` to run the same offline suite in each engine. These are development checks only.

Related tools include [daff](https://github.com/paulfitz/daff) for tabular patches and [CSV Markdown Workbench](https://github.com/DamienHarry/csv-markdown-workbench) for publishing selected columns. RowTrail uses its own parser and matching logic.

[MIT](./LICENSE) · [Contributing](./CONTRIBUTING.md)
