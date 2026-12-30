# Contributing to RowTrail

Report a bug with two **invented** tables, the selected key, ignored columns, delimiter, runtime and expected counts. For a matching issue, a [structural case](./README.md#reproduce-a-mismatch-without-sending-the-sheet) from the invented data can also help. Review key relationships and record positions before posting. Never post a real export or a report containing private IDs. For a sensitive issue, use GitHub private vulnerability reporting if available.

For a [three-way merge](./docs/merge.md), include three synthetic versions. Specify the key, unique combination, pins, expected minimum and which edit should be accepted. Use numbers from the same input order. Plans can reveal digests and column names. Numerical proofs can reveal relationships.

Edit the source files, regenerate the page, run `node --test *.test.cjs` and `python3 -B checks/test_proof.py` and include a regression test. For UI changes check a narrow screen, keyboard navigation and both languages. Keep the released page self-contained with no automatic network requests. Follow [the XML bundle instructions](./THIRD_PARTY.md) to inspect the pinned third-party code. For spreadsheet issues, specify the writer, sheet layout and whether cells use stored formula results. Never attach an original workbook.
