# Three-way merge by key

[Try the booking conflict](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge) · [中文](./merge.zh-CN.md) · [Two-table comparison](../README.md)

You have a base and two revisions, each with a valid booking schedule. A row-by-row merge accepts every edit. The merged schedule now promises Pine at 14:00 twice.

| Version | Changes |
| --- | --- |
| A | B2 moves to 14:00. B1 takes its 10:00 and B5 takes B1’s 09:00. Separately, B4’s lead becomes Lee. |
| B | B4 moves to 14:00 and B3 takes its 12:00. Separately, B2’s program becomes Clay. |

There are seven distinct requests. You can keep at most one 14:00 move. Giving it to B2 preserves three moves and both text edits. Giving it to B4 preserves two moves and both text edits. B6 can use **Cove** at 14:00 throughout. The rule is unique on the **pair** of columns.

## In the browser

1. Open the [single HTML file](../index.html) and select **3-way merge**. The sample loads automatically.
2. Click **What if?** on edit **#5**. Moving B4 accepts #4 and #5, puts #1, #2 and #7 on hold, and raises the minimum by one. Click **Keep** to pin it. These numbers compare two particular plans.
3. Click **Keep B2** too. Choose **Show why**. Two bookings have only one available slot. Release either pin or use **Clear pins**.
4. Open **Examples → Equal choices**. B5 now stays put. Four moves are interchangeable across optimal plans. Open **Help desks** for a deletion against an edit, two competing inserts, and a shared edit.
5. For your own data, drop three files, paste three ranges, or use **Open tables** with [studio.xlsx](../examples/merge/studio.xlsx). Check tab order. Choose `booking` as key and set both `studio` and `hour` to **Unique together**. Check the suggestions before accepting. You can omit the uniqueness rule to perform a plain three-way merge.
6. Select an edit number for the original records and output. **View table** opens the entire proposed result. Search filters only the view. If any edit is held, the export dialog requires explicit review.

The page does its work in memory. Switching modes preserves each review. Clear both modes or close the page to discard both. Opening the hosted demo contacts GitHub Pages. Use a local copy for sensitive tables.

## In the terminal

Use Node.js 22.12+ from the repository root. All examples below work without installing packages.

```sh
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --format review
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --probe 5
```

The last command reports `extra=1`, `gained=[4,5]` and `lost=[1,2,7]`. Probing flips acceptance of that single edit while preserving all other pins. Use `--keep 5` to require it or `--hold 5` to exclude it. Repeat the flags as needed. To select three tabs, pass the same workbook path three times.

```sh
node merge.cjs examples/merge/studio.xlsx examples/merge/studio.xlsx examples/merge/studio.xlsx --sheet-base Base --sheet-a A --sheet-b B --key booking --unique studio --unique hour --keep 5 --format plan --output choices.plan.json
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --replay choices.plan.json --format review
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --replay choices.plan.json --accept --format xlsx --output merged.xlsx
```

`--output` creates a new file exclusively. Choose a new filename for another run. Otherwise, output goes to stdout. Binary XLSX always requires `--output`. A partial merge requires `--accept` for table exports even after replay. A blocked plan never generates a table or decision file.

By default a completed diagnosis exits 0, including a blocked diagnosis. With `--check`, held edits or incompatible requirements exit 1. This check applies to the current plan even with `--probe`. Invalid data, conflicting flags, refused exports and other errors exit 2. In CI, use counts with `--check` and retain each input privately.

## What counts as an edit

- The header sets must match. Select a stable, nonempty row key, optionally composite. Reordered rows and columns are fine. Keys and the optional unique combination must use disjoint columns. All key parts and constrained parts must be nonblank. Repeated keys or combinations in **one input** stop the review.
- Keys, labels and values use exact strings. CRLF and CR become LF. No trimming, case folding, date conversion or fuzzy renaming. A changed key means a new identity.
- For a row present in all three tables, each ordinary cell is independent. The constrained fields form one indivisible move. Two different changes to that move never produce an unseen room and time. The original is also an option.
- If any version lacks the row, an alternative is one whole observed row or absence. This covers insertions, deletions and an edit against a deletion. Equal requests by A and B count once. Every distinct proposal has the same weight.
- Direct disputes count decisions with two different proposed values. Duplicates count competing destinations in the tentative **undisputed** assignments. A disputed assignment can still constrain the final answer. The solver checks every assignment.
- Output follows the base header and surviving base keys, then new keys in A and B discovery order. The model handles one exact uniqueness rule. It cannot enforce overlapping intervals, capacities above one, references to other tables, fairness or downstream dependencies.

## Outputs and privacy

| Format | Contents |
| --- | --- |
| `counts` | Sizes, dispute, collision and lock counts, status and optimality totals or shortage size. No names or cell text. |
| `review` | Keys, columns, input record numbers, before and requested values, current pins and the role of each edit. Includes private data. |
| `proof` | Numbered targets, alternatives, costs and a witness. The relationship graph can identify a dataset. |
| `plan` | Column names, input digests, decisions and accepted edit numbers. Keep private. |
| `table` | The header and all merged rows as JSON strings. |
| `csv` | Quoted UTF-8 records. Formula-like prefixes, including signed numbers, may block export. Spreadsheet software can reinterpret IDs. |
| `xlsx` | A fresh single sheet containing inline text values. No original formulas, formatting, links or workbook parts. |

`always` means every minimum-loss plan under the current pins accepts the edit. `sometimes` means some do. `never` means none do. Pins are hard constraints. On a tie, the solver returns one deterministic optimum. Use the roles and pins to explore alternatives.

Replay [the sample decisions](../examples/merge/studio.plan.json) with the same three decoded tables, including header and record order. CSV and XLSX containers may differ. Replay recomputes the assignment and verifies the input digests, settings, accepted IDs and checksum using SHA-256. Checksums detect accidental changes. Anyone with the inputs can create a new plan. Use trusted decisions and inspect them. The browser needs Web Crypto for saving or replaying decisions.

## Verify the result independently

```sh
python3 checks/proof.py examples/merge/studio.proof.json
python3 checks/proof.py examples/merge/blocked.proof.json
```

The [Python checker](../checks/proof.py) uses only the standard library. For a successful assignment, it verifies that each decision chooses one available option and the targets are distinct. Consider a nonnegative price for each target. Add the price to each option’s loss, take each decision’s cheapest adjusted loss, sum those minima, then subtract every target price once. This is a lower bound because a feasible assignment can use each target at most once. In the booking example the bound and the chosen loss both equal **2**.

For a blocked problem, it recomputes the full union of available targets for the reported decisions. Fewer targets than decisions proves infeasibility by Hall’s theorem. Neither certificate identifies the source tables. To check the mapping, reconstruct the proof from the private inputs and pins. The checker does not establish the role of each edit.

The [solver](../src/assignment.js) uses shortest augmenting paths with integer prices. Tight options on alternating cycles describe optimal alternatives. A spare node connects free targets and zero-price occupied targets so exchanges can finish on a different set of used targets. Strongly connected components are computed iteratively.

### Allow a small number of held edits in CI

RowTrail's own `--check` requires zero held edits. To accept up to two, export **Numerical proof** or pass `--format proof`, then check the result with [BuildSlip](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge). With trusted sibling checkouts, run the following from this directory. Use an empty destination and keep generated proofs private.

```sh
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --format proof --output booking.proof.json
node ../buildslip/buildslip.cjs booking.proof.json --limits ../buildslip/examples/merge-limits.json --check
```

The `maxHeldEdits` limit applies after the proof verifies. The default booking case passes at two. Repeating the first command with `--keep 5` and a fresh output path gives three and exceeds that limit. Requiring both `--keep 2 --keep 5` leaves no solution, even with a higher limit. A review, saved decisions or counts alone cannot stand in for a proof.

## Limits

Each input allows 12 MiB, 256 columns and one million cells. Across the three inputs, the review allows 50,000 distinct keys, 100,000 proposals and 120,000 decisions. The solver stops after five million option visits during augmenting searches. An exhausted search yields an error. Keep connected groups together when splitting data. Large inputs can require hundreds of MiB.

Use values-only, visible, rectangular sheets starting at A1. Stored numbers can differ from formatted text, including dates and leading zeroes. Hidden sheets are skipped. Hidden rows, hidden columns or formulas on a selected sheet block merging. Use `--escapes literal` or `--escapes decode` for ambiguous Excel escape codes. [Excel input limits](../README.md#compare-excel-sheets) also apply.

The merged table allows one million cells. XLSX output is uncompressed and limited to 12 MiB, 32,767 UTF-16 units and 253 line feeds per cell. Unsupported XML characters and ambiguous `_xHHHH_` text stop workbook export. Use table JSON if needed. Large detailed reviews are capped. Export counts when the expanded report is too large.
