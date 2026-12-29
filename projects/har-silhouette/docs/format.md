# Portable report, version 1

The viewer creates a new object from fixed fields. It never uses an exclusion list on a copied HAR. The portable JSON is also accepted as input. This is a data minimization format. It cannot authenticate a capture or prevent someone from deliberately encoding information in numbers.

| Field | Meaning |
| --- | --- |
| `format` | `har-silhouette/1` |
| `skipped` | Count of entries lacking a usable time or timestamp |
| `requests` | Valid records, sorted by relative start and original index |
| `no` | Original one-based entry number, unique within the capture |
| `at`, `duration` | Relative start and duration in integer milliseconds |
| `site` | HTTP(S) origin number, assigned on first encounter in the source, or 0 for unknown |
| `family` | Integer 1 through 5 for HTTP status classes, 0 for unavailable or invalid |
| `kind` | document, script, style, image, font, data, media or other |
| `parts` | Seven non-negative durations, in order of queue, DNS, connect, send, wait, receive, other. Their sum equals duration. |
| `waitKnown` | Whether a valid wait was observed |
| `quality` | ok, partial or inconsistent |

Example with one 75 ms request

```json
{
  "format": "har-silhouette/1",
  "skipped": 0,
  "requests": [
    {
      "no": 1, "at": 0, "duration": 75, "site": 1, "family": 2,
      "kind": "document", "parts": [0, 0, 40, 1, 20, 14, 0],
      "waitKnown": true, "quality": "ok"
    }
  ]
}
```

## Rounding and coverage

Start instants use the millisecond resolution of JavaScript dates. Phase endpoints use cumulative rounding, clipped at the rounded total. Totals exceeding the recorded duration by more than the larger of 1 ms and 1% of that duration are inconsistent. In that case all time belongs to Other and the wait is excluded from p95. Missing send, wait or receive fields, or unallocated duration, mark a row as partial. Missing optional queue, DNS and connect phases by themselves need no warning.

For each interval between consecutive endpoints, count active requests. Attribute the entire interval to one of idle, solo or parallel occupancy. With exactly one active request, its number receives the interval’s solo duration. The three aggregate durations always add up to the span. A zero-length event can extend the observed range but contributes no activity.

The reader rejects unexpected properties, nonnumeric times, mixed types, unknown categories, duplicate entry numbers, inconsistent phase sums and impossible ranges. Reopening checks the recognized structure. An author can still fabricate a valid report. Aggregate counts use a separate `har-silhouette-counts/1` format and cannot be reopened as a timeline.

## Comparing two runs

The `har-silhouette-compare/1` report is aggregate JSON. `baseline`, `current` and `delta` contain the same numeric fields as a single summary plus the three subdivisions of solo time. A delta equals current minus baseline. Times are integer milliseconds. No measured waits means a null p95. Its delta is null whenever either side has no measured waits. A measured zero is distinct from null.

For each interval with one active request, intersect it with the wait interval on that request. Only complete timings can locate the start of the wait. A solo interval on a partial or inconsistent request goes entirely to `soloUncertain`, even if a wait length is available for p95. Other complete solo time goes to `soloOther`. The identities hold for both captures and for signed differences.

```text
alone = soloWait + soloOther + soloUncertain
span  = idle + soloWait + soloOther + soloUncertain + overlap
```

`status` counts each HTTP family and unknown statuses. The `resources` array contains one row per fixed type, including absent types. Each side includes request count, known wait count, p95 wait and HTTP error count for the type. These aggregates cannot reconstruct a waterfall. Keep a portable report to load a baseline again. No filename, relative start time, site or individual request number is included in a comparison.

## Archive inputs

Silhouette reads an unencrypted local file. ZIP and ZIP64 are single-disk archives. A usable capture is a nonempty top-level file ending in `.har` or `.network`. A trace with more than one capture requires a selection. Members are numbered in central-directory order after empty entries, nested paths and unsupported extensions are skipped. The CLI list shows only ordinal, kind, container, byte count and the size check. The size check alone does not verify the data.

| Resource | Bound |
| --- | --- |
| Central directory | 16 MiB, up to 100,000 entries |
| Candidate captures | 128, with names up to 1,024 bytes |
| One selected file | 32 MiB after decompression, up to 64 KiB of additional compressed overhead |
| Compression | ZIP Store or Deflate, or a single gzip stream |
| Network snapshots | One Playwright `resource-snapshot` event per nonblank line, at most 10,000 events |

For a ZIP with no archive comment, the reader starts with the 22-byte end record, then reads the central directory, selected headers and selected member data. With an archive comment it may need up to the final 65,557 bytes to locate that record. This small search can include adjacent bytes. A ZIP64 directory needs a locator and an extended end record. Selected members are checked against their headers or streaming descriptors, length and CRC-32. These checks detect common corruption and cannot authenticate a file. The app never saves unpacked resources. Memory use can exceed the on-disk file size. Use trusted inputs.

The `.network` parser accepts UTF-8 JSON lines of the form `{"type":"resource-snapshot","snapshot":{}}` and applies the same projection as a HAR to each snapshot. Playwright's trace format can change. Unrecognized event types stop the import. Keep action traces, screenshots and resource folders private. An incomplete trace can have missing requests or timings. Start and end times refer to the recorded requests on that track. A selected number or filename is not added to exported reports.
