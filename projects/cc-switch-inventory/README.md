# Provider inventory for CC Switch

An independent Python companion to [CC Switch](https://github.com/farion1231/cc-switch). Compare aggregate provider counts from the application's SQLite database without exporting configuration secrets. The original desktop application is maintained upstream.

中文：在两次本地配置调整前后，比较各客户端的服务商数量、数据库当前标记数和故障转移队列数量。输出适合附在问题报告中。

## Run

With Python 3.8 or newer, run these from the repository root.

```sh
python provider_inventory.py snapshot > before.json
# Change a provider using CC Switch.
python provider_inventory.py snapshot > after.json
python provider_inventory.py diff before.json after.json
python -m unittest -v test_provider_inventory
```

Pass a database path after `snapshot` for a non-default configuration directory. The database opens in SQLite read-only mode. The query groups by application and counts records. It does not select provider names, settings, tokens, endpoints, usage logs or notes. An application type label appears in the output. Device-level routing or selection overrides are outside this report.

## Reading the result

If Claude had two provider records and now has three, the `providers` delta is +1. An empty diff means these aggregate counts match. Swapping names, credentials or current providers without changing counts is deliberately invisible.

This companion is distributed under the [MIT license](../../LICENSE). [Database schema](https://github.com/farion1231/cc-switch/blob/main/src-tauri/src/database/schema.rs)
