# Duet Evidence

Compare two research answers against one fingerprinted evidence packet. 逐条核对 DeepSeek 与 Kimi 的引用编号和直接引文，可在本地重放。

## Try it

Python 3.9+ and the standard library. Run from this project directory.

```sh
python duet.py example-packet.json --replay example-replay.json
python -m unittest -v
```

The hand-written fixture deliberately invents S3 in one answer. The report flags it, lists S1 as shared and shows which answer cited S2. Direct quotes of the form “text” [S1] are matched against that excerpt with normalized whitespace. Try changing just one word inside a quotation.

## Use replay in an automated check

```sh
python duet.py example-packet.json --replay example-replay.json --check
```

The bundled example intentionally exits with status `1` because the Kimi draft cites `S3`. Change `[S3]` to `[S2]` in a copy of the replay file and run the same command with that file to compare the result.

| Exit status | Meaning |
| --- | --- |
| `0` | No unknown source IDs or unmatched direct quotations were detected. |
| `1` | At least one cited ID is unknown or one recognized quotation did not match its source. |
| `2` | Check the command and input files. The check requires offline replay. |

The report still goes to standard output. It contains the drafts, so keep it private when working with your own data. An answer with no citations can pass. This check does not judge completeness or whether a claim follows from a source.

## Locate a quote and check a handoff

A quote match includes `answer_at` and `first_match`. Locations use 1-based
line and column numbers. The latter also includes 0-based `start` and
exclusive `end` offsets into the original excerpt, counting Unicode code
points. The first match survives normalization of CRLF, tabs, repeated
spaces and different line breaks. A missing match returns null.

```sh
python duet.py example-packet.json --replay example-replay.json --counts-only --check --require-citations
python duet.py paired-review/packet.json --replay paired-review/replay.json --inventory paired-review/inventory.json
```

The first command returns **1** on the bundled unknown source. The second
uses a saved [PaperTrail Bridge](https://github.com/DamienHarry/papertrail-bridge)
directory. Without an inventory, IDs absent from the packet are unknown.
An inventory with a matching packet fingerprint and excerpt IDs separates
metadata-only references. These also trigger `--check` because no text can
be checked. A mismatched inventory exits 2. The digest identifies the
packet only. It does not establish who wrote the answers or prove that
the metadata is authentic.

- Add `--require-unique` to `--check` to flag direct quotations with more than one match. The report includes the second position even for overlapping matches.
- Add `--require-citations` to `--check` to require at least one cited
  excerpt per answer.
- `--counts-only` omits all input text, source IDs and digests. It keeps
  fixed provider labels, counts of distinct IDs and numbers of quote checks.
- These options only work with `--replay`. Each saved JSON file is limited
  to 16 MB. Duplicate object keys are errors. For large inputs the search
  is bounded to 128 million normalized excerpt characters across checks.

[Source Shelf](https://github.com/DamienHarry/source-shelf-browser) can
build a packet from selected notes without submitting a provider request.

## Follow a quote into a new edition

```sh
python duet.py examples/bench-packet.json --replay examples/bench-replay.json --export-highlights S1 bench
```

Six direct quotations select five distinct ranges in one excerpt. The new `bench` folder includes the **full** S1 text and those five highlights. An absent or repeated quotation blocks the export. Keep the folder private.

Open the [bundled review](../../demos/duet-evidence/index.html) from a local checkout or use the [web app](https://damienharry.github.io/DamienHarry/demos/duet-evidence/). Start with `bench/original.txt` and `bench/highlights.jsonld`. Select [the revision](examples/revised.txt) and look at the trial reading. It changed from 15 to 18 ms. The control kept the old value. The [standalone repository](https://github.com/DamienHarry/duet-evidence) has the Node.js checker and the browser source.

## Working with your own data

A packet contains a question and an object mapping source IDs to excerpts you may use. A replay contains one answer string under each provider name, deepseek and kimi. SHA-256 identifies the exact question and excerpts independent of JSON key order. A valid source ID or matching quote alone cannot establish that a conclusion follows. IDs must appear as individual bracketed tokens. Other citation styles, indirect quotes, semantic entailment and paper retrieval are outside this tool. The two models run independently; this project distributes no weights.

For live runs set DEEPSEEK_API_KEY and MOONSHOT_API_KEY in your environment, then run `python duet.py example-packet.json --live --deepseek-model MODEL_ID --kimi-model MODEL_ID` with model IDs enabled on your own accounts. Both providers receive the same packet in two potentially billable requests. The other request may complete even if one fails. Use replay for an offline demonstration. [DeepSeek API](https://api-docs.deepseek.com/api/create-chat-completion/) · [Kimi API](https://platform.kimi.ai/docs/api/chat).

## Contributing

Open an issue with a minimal input, the result you expected and the output you saw. Synthetic or openly licensed example data are welcome.

## License

[MIT](./LICENSE).
