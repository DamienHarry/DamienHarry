# Contributing to the bundled tools

Each directory in [projects](./projects) has its own inputs, runtime and examples. If you used a standalone repository linked on the homepage, file the issue or pull request there. A fix to a bundled copy does not automatically update a standalone project.

## Reproduce a problem

Include the project path, commit or version, operating system, runtime, exact steps and the smallest input that shows the problem. State what you expected and what actually happened. Replace private data with a synthetic example.

For Duet Evidence, run the following from the repository root with Python 3.9 or later. Replay uses local fixtures and needs no API key.

```sh
cd projects/duet-evidence
python duet.py example-packet.json --replay example-replay.json
python -m unittest -v
```

In the example, both drafts cite S1. Only the DeepSeek draft cites S2. The Kimi draft cites an unknown source, S3. If you change quotation handling, include both a matching quote and one that must fail.

## Send a change

1. Keep the change focused on one problem. Explain who encounters it and how to reproduce it.
2. For a bug fix, add a test or a small manual example that shows the earlier behavior.
3. Run the affected project's checks. Include the commands and observed results in the pull request. For browser tools, include the browser version and any keyboard steps.
4. Update the relevant README if the input format, command or output changes.

Keep tokens, original research material and identifying data out of reports and fixtures. For security concerns, see [the reporting guide](./SECURITY.md).

## Check the entire collection

With Python 3.12 and Node.js 22 or later, run the following from the repository root. The checks use local data. No package installation, hosted API or real archive is needed.

```sh
python scripts/check.py
```

The command verifies the directory, its four profile illustrations, the standalone builds and every bundled test suite. A new folder under `projects/` needs a root-level `test_*.py`, `*.test.cjs` or `test.cjs`. Browser smoke tests are separate and documented in the relevant project.

- Edit the table entries in `tools.html`. Prefix an embedded project's folder with `@`. Its demo and download must resolve to the same bundled `index.html`. A version number links to release notes and checksums. A download button saves the current standalone HTML. For a multi-file app, add an explicit exception or build an offline page as described in the [portable gallery](demos/).
- Keep filenames, paths and search terms out of bookmarks and storage. The directory starts in English. Use `#zh` to open Chinese or a filter such as `#media/offline/zh` to link directly to a selection. Only category, access mode and language belong in the bookmark. File suggestions may inspect `File.name` only. Do not read user files or launch a tool automatically.
- For a CLI download, set the exact filename and release tag in `cliFiles` in `tools.html`. Link the same asset from both profile guides. Use a fixed command with a synthetic example. Never interpolate a filename, search string, URL or pasted text. Test both `#all/cli/en` and `#all/cli/zh`. Verify the downloads against the release digests, then run the displayed commands in an empty directory with only those files. The three `bookingExample` choices must exit 0, 1 and 1 in that order.
- Match CLI release pins and example commands in [commands.html](commands.html) with the [command kit](scripts/commands/) and the catalog. Show both a successful check and an expected failure. Update the release sizes and SHA-256 values from separately verified downloads. Never run a visitor's file or send its bytes to a server.
- The [offline toolbox](scripts/portable/) embeds the HTML and license bytes of the downloadable tools. Regenerate it from reviewed local checkouts after such a tool changes. Check the source hashes before committing the generated file.
- When changing a featured illustration in `tools.html`, adjust the narrow version in `scripts/compact.cjs`. Run `node scripts/cards.cjs` to refresh `assets/` after either change. This step also generates the BuildSlip summary from the bundled demo’s example data. Check the README on a phone and at desktop width.
- BuildSlip, MaskPair and SuiteDelta each have their own repository. Regenerate their HTML there before refreshing the portable gallery. All three pages need the matching inline script digest. MaskPair also needs the pixelmatch notice.
- For RowTrail and HAR Silhouette, edit the source under `projects/<name>/src/` and run `node build.cjs` inside the project. If synchronizing a standalone copy, check the source, tests, docs, example data and generated HTML together. Keep each repository's workflow configuration separate. RowTrail also ships the reviewed XML reader with [license and build instructions](projects/rowtrail/THIRD_PARTY.md) plus a synthetic two-sheet workbook.
- Check both languages, a narrow screen, keyboard navigation and the empty state. Confirm the synthetic examples still produce the values shown in the README.

For optional browser checks, use Python Playwright with a matching browser installed. Run `python scripts/catalog_browser.py` from the repository root. It uses Chromium by default. Set `TEST_ENGINE` to `firefox` or `webkit` for another engine. The test uses the local catalog, blocks external requests and simulates clipboard access. It checks the text visitors copy without executing any command or touching the system clipboard.
