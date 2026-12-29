# HAR Silhouette

**Share a network waterfall while keeping the raw HAR on your machine.** Compare two runs and split the elapsed time into idle gaps, solitary waits, other solo work and overlap.

[Try the demo](https://damienharry.github.io/DamienHarry/projects/har-silhouette/) · [Single HTML file](./index.html) · [中文说明](./README.zh-CN.md) · [CLI](#check-a-performance-budget) · [Privacy model](#what-leaves-the-device)

[![A 280 ms idle interval separates two bursts in the sample waterfall. Request 11 ran alone for 610 ms.](docs/en.png)](https://damienharry.github.io/DamienHarry/projects/har-silhouette/)

## Follow a slow request

Open [index.html](./index.html) with GitHub’s **Download raw file** button and open the saved file in a browser. No installation or sign-in is required. The [sample capture](./examples/demo.har) is synthetic.

1. Select **Inspect gap**. The first burst ends at 1,260 ms. Request **#11** starts 280 ms later.
2. Select **#11**. Of its 840 ms, 710 ms were spent waiting for a response. It was the only request in flight for 610 ms. These measures can overlap.
3. Return to **Full timeline**, then choose **HTTP errors** to find the single 4xx response. Press **J** or **K** to navigate results.
4. **Export report → Markdown** gives a counts-only summary suitable for a bug report. Review it before posting.

The example spans 2,840 ms. One request was active for 1,015 ms, multiple requests overlapped for 1,545 ms, and none were active for 280 ms. This partition describes the network activity in a capture. It cannot identify a page’s critical rendering path or predict speedups.

## Account for a 430 ms change

Select **Compare runs** in the example. The earlier [timing report](./examples/baseline.json) spans 2,410 ms and the [new capture](./examples/demo.har) spans 2,840 ms. The extra 430 ms consist of **200 ms more idle time** and **230 ms more time with only one request active and waiting**. Parallel time stays at 1,545 ms.

![Both spans on a shared scale. The data requests have a higher observed p95 wait.](./docs/compare-en.png)

Expand **Wait samples, HTTP status and resource types**. Choose **data** to see the current run’s three data requests, longest wait first. Request #11 waited for 710 ms. Of that, 580 ms occurred while no other request was active. The p95 is also 710 ms for this sample. Percentiles are separate statistics and cannot be added to the elapsed time.

To compare your own runs, open the current file and choose **Add baseline** for the earlier one. Or drop two files, baseline first. Check the spans and select **Swap runs** if needed. Each input may be a HAR or portable JSON. Opening a single file starts a fresh view. **Export report** separates two-run comparisons from single-run exports.

Keep the browsing task, cache state and recording window comparable. Compare several runs before drawing conclusions. No request or temporary site number is matched across captures. A change in resource mix or measurement coverage can move p95 even if the server behaves identically.

## What leaves the device

A HAR can contain private URLs, authorization headers, cookies, form data and response bodies. **Keep the original private.** The viewer projects it onto a small allowlist. It makes no application network requests and has no persistent session. Loading the hosted demo contacts GitHub Pages. Use a trusted offline copy for sensitive captures.

| Export | Included |
| --- | --- |
| Markdown / counts JSON | Aggregate occupancy, counts, timing coverage, p95 wait and errors |
| Comparison Markdown / JSON | Whole-run totals, differences, HTTP status groups, counts and wait samples by resource type. No request IDs or site numbers. |
| Static HTML | Totals plus the 300 longest requests in start order. Opens without JavaScript, external files or fonts. |
| Portable JSON | All valid records with relative timing, type, status family, temporary site group, timing quality and original entry number. Reopen in Silhouette. |

No raw URL, hostname, IP address, method string, headers, cookies, absolute time, request or response body, custom labels, comments or filenames are copied. Reports cover the whole capture regardless of filters. **Timing patterns, grouping and counts can still be identifying.** This reduces disclosure and cannot guarantee anonymity. See the [portable format and checks](./docs/format.md).

## Check a performance budget

Use Node.js 22+ from this directory. There are no runtime packages.

```sh
node silhouette.cjs examples/demo.har
node silhouette.cjs examples/demo.har --format markdown --max-wait 750 --max-errors 1 --strict
node silhouette.cjs examples/demo.har --format html > demo-report.html
node silhouette.cjs examples/demo.har --format json > timing-only.json
node silhouette.cjs timing-only.json --format markdown --zh
```

Use a new destination for shell redirection. The shell opens it before Node starts. The command defaults to aggregate JSON. Check failures return **1** and still emit a report. Invalid inputs return **2**. A successful run returns **0**. A missing measurement cannot pass the corresponding wait or error check. `--strict` also fails on any skipped entry, partial or inconsistent timing, or unknown status group.

### Compare with a saved baseline

Keep a reviewed portable JSON from a representative run. Pass it to `--baseline` with the current capture. The following commands show the differences, then enforce inclusive limits on growth in milliseconds.

```sh
node silhouette.cjs examples/demo.har --baseline examples/baseline.json --format markdown
node silhouette.cjs examples/demo.har --baseline examples/baseline.json --max-span-increase 430 --max-wait-increase 230 --strict
```

A span budget of 429 fails the second check. Both inputs must have zero skipped entries for either growth check. The p95 growth check also needs a measured wait for every request on both sides. Absolute wait and HTTP budgets apply to the current file. `--strict` checks both. The comparison formats are `counts` (aggregate JSON) and `markdown`.

## Measurement choices

- Accepts UTF-8 HAR JSON or a portable report up to 32 MiB, 10,000 records and 24 hours. Requires a timestamp with zone and finite, non-negative `time`. Entries lacking either are counted and skipped. A capture needs at least one usable record.
- Start times resolve to milliseconds. Durations are rounded to whole milliseconds. Intervals are half-open. Simultaneous starts and ends cannot create a false concurrency peak. The mini-chart shows the maximum concurrency per horizontal bin.
- [HAR 1.2](https://github.com/ahmadnassri/har-spec/blob/master/versions/1.2.md) already includes TLS in `connect`. The app rounds cumulative phase boundaries. Unattributed time goes to **Other**. A significant overrun marks the whole duration as inconsistent. The p95 uses the nearest rank among measured waits only.
- Site numbers are local to one capture. The tool does not join sessions, replay requests, inspect payloads or contact a recorded endpoint.

## Combine checks in one review

Compare the 430 ms increase with a 250 ms limit. Use the two-run comparison JSON to include the earlier span and the reason for the change. Open the `har-silhouette-compare/1` file in [BuildSlip](https://github.com/DamienHarry/buildslip) on its own or with the other reports from the same run.

```sh
node silhouette.cjs examples/demo.har --baseline examples/baseline.json > timing.json
```

## Develop

Edit the files under [src](./src/). The HTML, CLI and reports use the same projection and timeline analysis.

```sh
node build.cjs
node build.cjs --check
node --test core.test.cjs cli.test.cjs compare.test.cjs
```

The suite checks 800 generated timelines and 1,000 comparison inputs against independent millisecond counters, validates portable reports, and plants synthetic markers in private fields. The optional [browser test](./browser_test.py) uses Python Playwright and Chromium. Run `python browser_test.py` with Playwright installed, optionally setting `CHROMIUM_PATH`. It serves the release from memory and fails on unexpected requests.

Chromium is the default. Install the other Playwright engines with `python -m playwright install firefox webkit`. Set `TEST_ENGINE` to `firefox` or `webkit` to run the same offline suite in each engine. These are development checks only.

[MIT](./LICENSE) · [Contributing](./CONTRIBUTING.md)
