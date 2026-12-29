# RowTrail · 乱序表格对比

同事把库存表按仓库重排了，哪些商品真的降价？按一列或多列主键匹配两份表格，直接查看发生变化的单元格。可以在浏览器中确认规则，再让命令行按同一规则检查下一份导出。

[试用示例](https://damienharry.github.io/DamienHarry/projects/rowtrail/) · [下载单文件](./index.html) · [English](./README.md)

[![按 SKU 对比库存，RB-408 调整了库存、价格和状态。](docs/zh-CN.png)](https://damienharry.github.io/DamienHarry/projects/rowtrail/)

## 先用示例试一次

在 GitHub 打开 `index.html` 后，点击下载原始文件按钮。用浏览器打开保存好的 HTML 即可离线运行。无需安装依赖或注册账号。

1. 初始示例按 `sku` 匹配。12 行旧表和 13 行新表中共有 4 行修改、2 行新增、1 行删除、7 行未变。
2. 点击「各列修改次数」中的 `price`，会看到两个改了价格的商品。RB-408 从第 3 条记录移到了第 2 条，价格从 189 降到 169。
3. 选择「载入示例 → 订单明细」。同一订单有多条明细，仅按订单号匹配会产生歧义。打开「匹配规则」，把 `order_id` 和 `line` 都选成主键再应用，就能定位数量变化。
4. 拖入自己的两份文件，修改前版本在先。也可以从电子表格复制区域，包含表头，分别粘贴到左右两侧。首次导入会清除示例。

## 结果怎么看

- 请先核实主键。建议只参考两边的前 1200 行、最多 24 个共有列和部分双列组合。正式比较会检查所有记录。
- 主键按原文匹配，前导零和空格保留。任一主键分量为空、只有空白或整组出现重复时，两侧该组全部列入「待核对」，不会擅自配对。表头计作第 1 条记录，带换行的单元格不会多算记录号。
- 行列顺序不影响结果。新增和删除的列单列统计。只有双方都存在且参与比较的字段才计入单元格变化。按字符串比较，不计算公式。可忽略值两端的空白，此选项不改变主键。
- 支持 UTF-8 的 CSV、TSV、分号或竖线分隔文本。自动识别以表头为准。有歧义时请指定分隔符。Excel 工作簿请先另存为 CSV。
- 每侧最多 12 MiB、10 万行数据、256 列及 100 万个单元格，列名非空且唯一。大表可能占用数百 MB 内存，可按完整的主键分组拆分。

## 每次导出都能用同一套规则

使用 Node.js 22 或更新版本，无需安装依赖。

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku
node rowtrail.cjs examples/before.csv examples/after.csv --rules examples/stock-rules.json --format markdown
node rowtrail.cjs old.csv new.csv --key order_id --key line --check
```

第二条命令忽略价格列，示例变成 3 行修改、5 处单元格变更。加上 `--check` 后，退出码 0 表示无差异，1 表示有差异或待核对组，2 表示输入或配置错误。规则文件保存列选择和空白处理选项。分隔符另行指定。

## 分享前核对

搜索和筛选只影响显示。所有导出都覆盖整份对比。统计 JSON 和 Markdown 只含汇总。明细 JSON 含主键、表头、记录号和变更值。规则文件含列名。在线加载会访问 GitHub Pages，应用本身不上传文件，不保存会话。敏感数据建议使用可信的离线副本处理。

[测试与开发说明](./README.md#develop) · [MIT 许可证](./LICENSE)
