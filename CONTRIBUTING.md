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
