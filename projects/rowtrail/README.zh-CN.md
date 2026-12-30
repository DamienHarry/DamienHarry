# RowTrail · Excel 与 CSV 对比、三方合并

**两个人没有改过同一格，为什么工作室还是被订了两次？** 他们从同一份排班表出发，分别调整了两场预约。两份表各自都合法，合并后却同时占用了 Pine 的 14 点。

[单文件命令行](#单文件命令行) · [试算两场预约](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge-zh) · [下载三张工作表](./examples/merge/studio.xlsx) · [合并指南](./docs/merge.zh-CN.md) · [English](./README.md)

**下载 v0.1.0**　[rowtrail.cjs](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs) · [离线网页版](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.html) · [发行说明与 SHA-256](https://github.com/DamienHarry/rowtrail/releases/tag/v0.1.0)

[![给 B2 留下 14 点只需暂缓两项，改给 B4 则需暂缓三项。](docs/merge-zh-CN.png)](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge-zh)

点第 **5** 项的「试算」。保留 B4 的调时，B3 就能用腾出来的 12 点。B2 必须留在 10 点，于是 B1 只能留在 9 点，B5 也挪不过来。**暂缓数从 2 变成 3**，课程名和负责人的两处改动仍能保留。

[换成并列方案](https://damienharry.github.io/DamienHarry/projects/rowtrail/#tie-zh) · [一边删除、一边修改](https://damienharry.github.io/DamienHarry/projects/rowtrail/#desks-zh) · [用 Python 核对最少暂缓数](./checks/proof.py) · [在 BuildSlip 复核四种情况](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge-zh)

```sh
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --probe 5
```

浏览器和命令行共用同一套本地算法。选定的多列组成一个整体，例如房间与时段。其余业务约束需自行复核。导出前请检查暂缓项。

## 单文件命令行

用 Node.js 22 或 24 运行发行页的 [rowtrail.cjs](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs)。核对 [SHA-256](https://github.com/DamienHarry/rowtrail/releases/tag/v0.1.0) 后，在下载目录打开终端。源码树中的同名脚本依赖同一仓库的其他文件，需完整检出。

示例的三份排班表已内置，无需安装依赖或准备文件。

```sh
node rowtrail.cjs --merge --example --probe 5
```

观察 `before.held` 和 `after.held`，给 B4 留下场地，最少要暂缓的改动从 2 项变成 3 项。改用 `--keep 5` 就能确认这一选择，改用 `--keep 2 --keep 5` 可以看到为什么无法同时满足。示例只打印结果，不写入文件。

把 [buildslip.cjs](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs) 放在同一目录，即可将数值证明直接交给构建检查。

```sh
node rowtrail.cjs --merge --example --format proof | node buildslip.cjs --stdin --max-held 2 --check --zh
```

默认检查通过，在 `--example` 后加 `--keep 5` 则超出上限，退出码为 1。证明不含姓名与单元格值，仍可能透露分配关系。分享之前请检查。

换用自己的文件时，把 `--example` 换成 `base.csv a.csv b.csv --key booking --unique studio --unique hour`。运行 `node rowtrail.cjs --merge --help` 查看工作表、锁定与导出选项。源码指南中的 `node merge.cjs` 可统一写成 `node rowtrail.cjs --merge`。

在可信源码目录运行 `node build-cli.cjs --out standalone.cjs` 生成独立文件。用相同版本源码运行 `node build-cli.cjs --check standalone.cjs` 可核对已有文件，无需执行它。

## 两份表格怎么比

同事把库存表按仓库重排了，哪些商品真的降价？用一列或多列主键匹配两份表格，查看发生变化的单元格。可以在浏览器中确认规则，再让命令行按同一规则检查下一份导出。

[试用双表示例](https://damienharry.github.io/DamienHarry/projects/rowtrail/#compare-zh) · [下载单文件](./index.html)

[![按 SKU 对比库存，RB-408 调整了库存、价格和状态。](docs/zh-CN.png)](https://damienharry.github.io/DamienHarry/projects/rowtrail/#compare-zh)

## 先用示例试一次

在 GitHub 打开 `index.html` 后，点击下载原始文件按钮。用浏览器打开保存好的 HTML 即可离线运行。无需安装依赖或注册账号。

1. 初始示例按 `sku` 匹配。12 行旧表和 13 行新表中共有 4 行修改、2 行新增、1 行删除、7 行未变。
2. 点击「各列修改次数」中的 `price`，会看到两个改了价格的商品。RB-408 从第 3 条记录移到了第 2 条，价格从 189 降到 169。
3. 选择「载入示例 → 订单明细」。同一订单有多条明细，仅按订单号匹配会产生歧义。打开「匹配规则」，把 `order_id` 和 `line` 都选成主键再应用，就能定位数量变化。
4. 拖入自己的两份文件，修改前版本在先。也可以从电子表格复制区域，包含表头，分别粘贴到左右两侧。首次导入会清除示例。

## 一个 Excel 工作簿里的两张表怎么比

把 [inventory.xlsx](./examples/inventory.xlsx) 拖到页面，或选「载入示例 → 一个 Excel 文件中的两张表」。选择 Before 和 After，点「导入所选工作表」。它们和 CSV 示例使用同一批库存记录，能找到完全相同的 7 处改动。[查看选表界面](./docs/sheets-zh-CN.png)

还可以分别从两个工作簿里选表，或比较一张工作表和一份 CSV。取消勾选「在这个工作簿中选择两张表进行对比」可以只换一侧。取消导入或遇到错误时，上一次对比会保留。

```sh
node rowtrail.cjs --list-sheets examples/inventory.xlsx
node rowtrail.cjs examples/inventory.xlsx examples/inventory.xlsx --sheet-before Before --sheet-after After --key sku
node rowtrail.cjs examples/before.csv examples/inventory.xlsx --sheet-after After --key sku
```

- 每张工作表放一张矩形表，表头从 A1 开始。请先取消合并单元格。包含隐藏行列，跳过隐藏工作表。中间缺失的行会按原行号保留为空行。
- **按存储值比较**，日期可能为序列号。显示为 `00042` 的数值可能实际存为 `42`。编号请用文本存储。与 CSV 混合比较前，建议统一日期和数字的表示方式。
- 工具不会执行公式。默认遇到公式停止导入。请先在表格软件中重新计算并保存，再勾选「允许使用已缓存的公式结果」或使用 `--cached`。缓存可能过时。结果缺失或存在错误值时会停止导入。公式不同但缓存相同会视为值相同。
- 少数写表软件会把 `_x0041_` 这样的编号写成可解码为 `A` 的格式。遇到有歧义的可打印字符时，请明确选择保留原文或解码。命令行分别使用 `--escapes literal` 和 `--escapes decode`。已转义的下划线只还原一次。
- 支持普通未加密的 `.xlsx`，最多 2,048 个 ZIP 条目。每张所选工作表的 XML 上限 24 MiB，共享字符串 XML 上限 12 MiB、30 万条。旧式 `.xls`、宏工作簿、1904 日期系统和严格版 OOXML 请先转换，或复制区域粘贴。[格式与第三方许可](./THIRD_PARTY.md)

## 结果怎么看

- 请先核实主键。建议只参考两边的前 1200 行、最多 24 个共有列和部分双列组合。正式比较会检查所有记录。
- 主键按原文匹配，前导零和空格保留。任一主键分量为空、只有空白或整组出现重复时，两侧该组全部列入「待核对」，不会擅自配对。表头计作第 1 条记录，带换行的单元格不会多算记录号。
- 行列顺序不影响结果。新增和删除的列单列统计。只有双方都存在且参与比较的字段才计入单元格变化。按字符串比较，不计算公式。可忽略值两端的空白，此选项不改变主键。
- 支持 UTF-8 的 CSV、TSV、分号或竖线分隔文本。自动识别以表头为准。有歧义时请指定分隔符。工作簿与文本混用时，分隔符只影响文本一侧。
- 每侧最多 12 MiB、10 万行数据、256 列及 100 万个单元格，列名非空且唯一。大表可能占用数百 MB 内存，可按完整的主键分组拆分。

## 每次导出都能用同一套规则

使用 Node.js 22 或更新版本，无需安装依赖。

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku
node rowtrail.cjs examples/before.csv examples/after.csv --rules examples/stock-rules.json --format markdown
node rowtrail.cjs old.csv new.csv --key order_id --key line --check
```

第二条命令忽略价格列，示例变成 3 行修改、5 处单元格变更。加上 `--check` 后，退出码 0 表示无差异，1 表示有差异或待核对组，2 表示输入或配置错误。规则文件保存列选择和空白处理选项。分隔符另行指定。

## 怎样让同事复现主键冲突

选择「导出 → 结构复现样例」，先看替换后的前几条记录，再保存 JSON。同事只需拖入这一个文件，或从「载入示例 → 打开复现样例」选择文件。复现时两张表会一起替换，匹配规则锁定。打开新表即可退出复现模式。

[试用 380 字节的库存复现文件](./examples/inventory.case.json) · [查看导出预览](./docs/case-zh-CN.png)

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku --format case > stock.case.json
node rowtrail.cjs --replay stock.case.json --format markdown
node rowtrail.cjs --replay examples/inventory.case.json --check
```

最后一条命令会返回 1，因为重放后仍可查到 4 行修改、2 行新增和 1 行删除。重放时只接受 `--format` 和 `--check` 两个选项，主键等参数在生成文件时确定。

- 导出时对列和各主键分量重新编号，记录改动列，再用替代数据跑一次对比，核对结果。文件不含源文件名、原始表头或单元格原文。示例的第一组改动会显示为 `k1`，修改了 `c4`、`c5`、`c6` 三列。
- **请先确认结构能否公开。** 表格大小、列顺序、主键列与忽略列的位置、空白处理选项、各主键分量的相等关系、空白主键、行位置和改动位置仍然可见，可能据此辨认数据集。必要时仅分享统计。
- 样例复现的是解析后的匹配和改动位置。编码、引号或具体数值引起的问题需另做一份虚构的小表。这个导出功能限制两表合计 25 万个单元格，包含表头。

## 分享前核对

搜索和筛选只影响显示。所有导出都覆盖整份对比。统计 JSON 和 Markdown 只含汇总。明细 JSON 含主键、表头、记录号和变更值。规则文件含列名。在线加载会访问 GitHub Pages，应用本身不上传文件，不保存会话。敏感数据建议使用可信的离线副本处理。

## 一起审阅多项检查

用统计 JSON 汇总变化行数。示例中修改 4 行、新增 2 行、删除 1 行，共 7 行，导出时省略主键和单元格内容。 把 `rowtrail-counts/1` 文件导入 [BuildSlip](https://github.com/DamienHarry/buildslip)，也可以加入同一次运行的其他报告。

```sh
node rowtrail.cjs examples/before.csv examples/after.csv --key sku > rows.json
```

[测试与开发说明](./README.md#develop) · [MIT 许可证](./LICENSE)
