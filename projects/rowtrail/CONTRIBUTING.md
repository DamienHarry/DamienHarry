# Contributing to RowTrail

Report a bug with two **invented** tables, the selected key, ignored columns, delimiter, runtime and expected counts. For a matching issue, a [structural case](./README.md#reproduce-a-mismatch-without-sending-the-sheet) from the invented data can also help. Review key relationships and record positions before posting. Never post a real export or a report containing private IDs. For a sensitive issue, use GitHub private vulnerability reporting if available.

Edit the source files, regenerate the page, run `node --test core.test.cjs cli.test.cjs case.test.cjs` and include a regression test. For UI changes check a narrow screen, keyboard navigation and both languages. Do not add third-party scripts or automatic network requests to the page.
