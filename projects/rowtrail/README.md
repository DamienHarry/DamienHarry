# RowTrail

**Compare or merge Excel sheets and CSVs by key.** Two people move different bookings. Both schedules work. Merge them and the same studio is booked twice.

[Single-file CLI](#try-the-merge-in-one-file) · [Try the double booking](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge) · [Download the workbook](./examples/merge/studio.xlsx) · [Merge guide](./docs/merge.md) · [中文说明](./README.zh-CN.md)

**Download v0.1.0**　[rowtrail.cjs](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs) · [Offline HTML](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.html) · [Release notes and SHA-256](https://github.com/DamienHarry/rowtrail/releases/tag/v0.1.0)

[![Two revisions want Pine at 14:00. Keeping B2 holds two edits. Keeping B4 holds three.](./docs/merge-en.png)](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge)

**Give B4 the room.** Choose **What if?** on edit **#5**. B4 can take 14:00 and free 12:00 for B3. Now B2 must stay at 10:00, so B1 stays at 09:00 and B5 cannot move there. Two other edits to the program and lead survive either choice.

[Try a tie](https://damienharry.github.io/DamienHarry/projects/rowtrail/#tie) · [Review a deletion against an edit](https://damienharry.github.io/DamienHarry/projects/rowtrail/#desks) · [Check the minimum in Python](./checks/proof.py) · [Verify all four cases in BuildSlip](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge)

```sh
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --probe 5
```

The browser and Node CLI solve the same assignment locally. Review the held edits before exporting. A unique combination is one rule, such as studio **and** hour. Other business rules still need your judgment.

## Try the merge in one file

Download the bundled [rowtrail.cjs](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs) for Node.js 22 or 24. Check the [SHA-256 digest](https://github.com/DamienHarry/rowtrail/releases/tag/v0.1.0), then open a terminal in the download folder. The script with the same name in the source tree needs the rest of the checkout.

The three example schedules are included in the CLI. No spreadsheet, package install or account is needed.

```sh
node rowtrail.cjs --merge --example --probe 5
```

Read `before.held` (2) and `after.held` (3). The extra hold is the cost of giving B4 the room. Run with `--keep 5` to make that choice, or with `--keep 2 --keep 5` to see why both cannot take the same slot. The exercise prints results without writing any files.

With [buildslip.cjs](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs) in the same directory you can send the numerical proof straight into a build check.

```sh
node rowtrail.cjs --merge --example --format proof | node buildslip.cjs --stdin --max-held 2 --check
```

The example passes. Insert `--keep 5` immediately after `--example` and the check exits 1. Names and cell values stay out of the pipe. The proof describes assignments and can reveal relationships. Review it before sharing.

For real inputs, replace `--example` with `base.csv a.csv b.csv --key booking --unique studio --unique hour`. Run `node rowtrail.cjs --merge --help` for sheet, lock and export options. Anywhere the source guide uses `node merge.cjs`, the single-file equivalent is `node rowtrail.cjs --merge`.

To reproduce the CLI, run `node build-cli.cjs --out standalone.cjs` in a trusted source checkout. Check an existing file with `node build-cli.cjs --check standalone.cjs`. The check compares all bytes without executing the download. Match the checkout to the file's release tag.

## Compare two versions

[Open the demo](https://damienharry.github.io/DamienHarry/projects/rowtrail/) · [Single HTML file](./index.html) · [CLI](#use-it-in-ci) · [Excel](#compare-excel-sheets) · [Sample data](./examples/)

[![RowTrail compares two inventory CSVs. Studio shelf moved from record 3 to 2, lost 12 units and dropped in price.](docs/en.png)](https://damienharry.github.io/DamienHarry/projects/rowtrail/)

## Find the price cut

Download [index.html](./index.html) with GitHub’s **Download raw file** button and open the saved page. It contains the whole app and synthetic examples. No server or account required.

1. Select **price** under **Edits by column**. Two products have new prices.
2. **RB-408** moved from record 3 to record 2. Its price fell from `189.00` to `169.00`. A line diff would also flag rows that merely moved.
3. Choose **Examples → Orders**. Two lines share an order number. In **Match rules**, set both `order_id` and `line` to **Row key**. The ambiguous group resolves to one quantity change.
4. Try your own files. The first import clears the samples. Drop both files together in before/after order, or paste a tab-separated range into each side.

**Review the suggested key.** A unique column can be a poor identifier. The browser ranks up to 24 shared columns and some two-column combinations using up to 1,200 initial records per table. Comparison always checks every record. The CLI requires an explicit key or rules file.

## Compare Excel sheets

**One workbook, two tabs.** Drop [inventory.xlsx](./examples/inventory.xlsx) on the page, or select **Examples → Two tabs in one Excel file**. Select **Before** and **After**, then **Import selection**. Both versions are in the workbook. The seven cell edits match the CSV example. [See the sheet picker](./docs/sheets-en.png).

You can also select one worksheet from each of two workbooks, or compare a sheet to a CSV. Uncheck **Compare two sheets** to replace just one side. Cancel or correct an import without losing the current comparison.

```sh
node rowtrail.cjs --list-sheets examples/inventory.xlsx
node rowtrail.cjs examples/inventory.xlsx examples/inventory.xlsx --sheet-before Before --sheet-after After --key sku
node rowtrail.cjs examples/before.csv examples/inventory.xlsx --sheet-after After --key sku
```

- Start at A1 with a single header row. Use one rectangular table per tab. Hidden rows and columns count. Hidden sheets are unavailable. Blank rows between values keep their original row numbers. Unmerge cells before importing.
- RowTrail compares **stored values**. Dates can be serial numbers. A number formatted as `00042` may be stored as `42`. Use text for identifiers, and standardize date representations and numeric formatting before comparing with a CSV.
- No formula is evaluated. By default a formula stops the import. After recalculating and saving in your spreadsheet app, you can explicitly allow cached results with the checkbox or `--cached`. Results could still be stale. Missing results or error cells stop the import. Two different formulas with the same cached value compare equal.
- Some writers save the literal identifier `_x0041_` in a form that can also mean `A`. For ambiguous printable codes, select how to read them, or pass `--escapes literal` or `--escapes decode`. An escaped underscore is unwrapped once.
- Use standard unencrypted `.xlsx`. The reader limits ZIP entries to 2,048, each selected worksheet XML to 24 MiB and shared strings XML to 12 MiB and 300,000 entries. Older `.xls`, macro-enabled files, the 1904 date system and strict OOXML are outside this reader's scope. Try pasting a range if a workbook is unsupported. [Format and library notes](./THIRD_PARTY.md).

## Use it in CI

From the project directory, use Node.js 22+ with no package installation.

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku
node rowtrail.cjs examples/before.csv examples/after.csv --rules examples/stock-rules.json --format markdown
```

| Inventory | By SKU | Ignore price |
| --- | ---: | ---: |
| Changed rows | 4 | 3 |
| Changed cells | 7 | 5 |
| Added rows | 2 | 2 |
| Removed rows | 1 | 1 |
| Unchanged rows | 7 | 8 |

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
- RowTrail does not infer renames, perform fuzzy joins or generate patches. Sheet comparisons follow the same matching rules as CSV. Verify the values and selected key.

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
node --test *.test.cjs
python3 -B checks/test_proof.py
```

Tests include 600 independently matched table pairs, 200 CSV round trips, 150 generated worksheets, 700 randomized case replays, and parity between the shipped HTML and CLI. The optional [browser check](./browser_test.py) uses Python Playwright and Chromium. Run `python browser_test.py` with Playwright installed. Set `CHROMIUM_PATH` for a system browser. All content is served from memory and external requests fail the test.

Run `python merge_browser_test.py` for the [three-way workflow](./merge_browser_test.py), including stale plans, export consent and browser/CLI output parity. The [assignment oracle](./assignment.test.cjs) checks optimal choices against enumeration. A [second oracle](./merge-oracle.test.cjs) enumerates complete merged tables from raw versions, separately from the solver.

Chromium is the default. Install the other Playwright engines with `python -m playwright install firefox webkit`. Set `TEST_ENGINE` to `firefox` or `webkit` to run the same offline suite in each engine. These are development checks only.

Related tools include [daff](https://github.com/paulfitz/daff) for tabular patches and [CSV Markdown Workbench](https://github.com/DamienHarry/csv-markdown-workbench) for publishing selected columns. RowTrail implements its own text parsing, worksheet import and matching. Its offline XML parser includes [saxes and xmlchars](./THIRD_PARTY.md).

[MIT](./LICENSE) · [Contributing](./CONTRIBUTING.md)
