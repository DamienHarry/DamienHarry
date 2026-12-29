# Provider inventory for CC Switch

An independent Python companion to [CC Switch](https://github.com/farion1231/cc-switch). Compare aggregate provider counts from the application's SQLite database without exporting configuration secrets. The original desktop application is maintained upstream.

核对两次配置调整前后的服务商数量、当前标记数和故障转移队列数量。使用 `diff --counts-only` 可以隐藏应用标签，并发现总数不变的差异。

## Try the bundled snapshots

Python 3.8 or later, standard library only. These two fictional inputs require no database.

```sh
python provider_inventory.py diff examples/before.json examples/after.json --counts-only
python provider_inventory.py diff examples/before.json examples/after.json --check
python -m unittest -v
```

The total stays at three providers. One application gains a record and another loses one. The summary reports **two changed applications** even though the net change is zero. Added, removed and changed applications are counted separately. `--check` returns 1 for any such change, 0 for a match and 2 for invalid input. Without `--check`, a successful comparison returns 0.

## Compare local snapshots

Use two unused output paths. The default snapshot and diff include application type labels. Keep the snapshots local and inspect any report before sharing. Aggregate counts may still reveal details of a setup.

```sh
python provider_inventory.py snapshot > before.json
# Change a provider using CC Switch.
python provider_inventory.py snapshot > after.json
python provider_inventory.py diff before.json after.json
python provider_inventory.py diff before.json after.json --counts-only --check
```

Pass a database path after `snapshot` for a non-default configuration directory. The database opens in SQLite read-only mode. The query groups by application and counts records. It does not select provider names, settings, tokens, endpoints, usage logs or notes. Device-level routing or selection overrides are outside this report.

Diff inputs are UTF-8 schema 1 snapshots of up to 2 MiB each, with unique keys and nonnegative integer counts. The summary omits application labels and is for reporting only. Keep the original snapshots for future comparisons.

## Reading the result

If Claude had two provider records and now has three, the `providers` delta is +1. An empty diff means these aggregate counts match. Swapping names, credentials or current providers without changing counts is deliberately invisible.

This companion is distributed under the [MIT license](../../LICENSE). [Database schema](https://github.com/farion1231/cc-switch/blob/main/src-tauri/src/database/schema.rs)
