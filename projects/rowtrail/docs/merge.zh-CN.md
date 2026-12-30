# 按主键做三方合并

[试算两场预约](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge-zh) · [English](./merge.md) · [双表对比](../README.zh-CN.md)

你有一份原表和两份修订表。三份预约都没有重复，两人也没有改同一格。把所有改动照单全收，Pine 工作室的 14 点却会分给两场活动。

| 版本 | 改动 |
| --- | --- |
| A | B2 改用 14 点，B1 接手空出的 10 点，B5 再用 B1 空出的 9 点。另外将 B4 的负责人改为 Lee。 |
| B | B4 改用 14 点，B3 接手空出的 12 点。另外将 B2 的课程名改为 Clay。 |

共七项改动。14 点分给 B2，可以保留三项调时和两项文字修改。分给 B4，只能保留两项调时和两项文字修改。B6 在另一间工作室 Cove 使用 14 点，两种方案都不影响它。唯一性检查针对**两列的组合**。

## 在浏览器中试算

1. 用浏览器打开保存好的 [index.html](../index.html)，点击「三方合并」，默认载入预约示例。
2. 点第 **5** 项的「试算」。让 B4 用 14 点，转为采纳第 4、5 项，转为暂缓第 1、2、7 项。最少暂缓数增加 1。这些编号表示两份具体方案之间的差异。选择「保留」来指定第 5 项。
3. 接着点「保留 B2」，再点「查看原因」。两个预约只有一个可用位置。可以取消任一指定，也可以点「解除指定」重新开始。
4. 点击「载入示例 → 并列方案」。让 B5 原地不动后，四项调时在并列最优方案中可以替换。再试「服务台排班」，检查一边删除一边修改、同时新增同一编号，以及双方相同的改动。
5. 可以一次拖入三份文件，或分别粘贴三个区域。也可在「打开表格」中载入 [studio.xlsx](../examples/merge/studio.xlsx)，核对原表、A、B 的顺序。将 `booking` 设为主键，将 `studio` 和 `hour` 都设为「唯一组合」。建议主键需要自行确认。无需检查额外唯一性时可只选主键。
6. 点编号可核对三份原始记录和当前结果。「查看结果」展示完整合并表。筛选不影响导出。若有暂缓项，导出表格前需确认已经复核。

数据只保存在当前页面的内存中。切换模式会保留各自的复核进度，需要时分别清空或直接关闭页面。访问在线示例会连接 GitHub Pages，处理私密内容建议使用可信的离线副本。

## 在终端中复现

在仓库根目录用 Node.js 22.12 或更高版本执行，无需安装依赖。

```sh
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --format review
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --probe 5
```

第三条会得到 `extra=1`、`gained=[4,5]` 和 `lost=[1,2,7]`。试算只改变所选项，其他指定保持不变。用 `--keep 5` 指定保留，或用 `--hold 5` 指定暂缓。可重复使用这两个参数来指定多项决定。

下面先从同一个工作簿中读取三张表，保存决定，再用相同内容的三份 CSV 复用决定。请先查看明细，再运行第三条命令。

```sh
node merge.cjs examples/merge/studio.xlsx examples/merge/studio.xlsx examples/merge/studio.xlsx --sheet-base Base --sheet-a A --sheet-b B --key booking --unique studio --unique hour --keep 5 --format plan --output choices.plan.json
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --replay choices.plan.json --format review
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --replay choices.plan.json --accept --format xlsx --output merged.xlsx
```

`--output` 仅创建新文件，重复运行请换文件名。未指定时使用标准输出。二进制 XLSX 必须指定文件名。即使复用已有决定，只要有暂缓项，输出表格仍需 `--accept`。无解时无法输出结果表或决定文件。

默认返回 0 表示诊断完成，包括已发现无解的情形。加 `--check` 后，有暂缓项或无解会返回 1。配合 `--probe` 时，检查的是试算前的方案。无效数据、参数冲突、导出受阻等错误返回 2。在 CI 中建议使用计数配合 `--check`，输入单独妥善保管。

## 怎么计算一项改动

- 三张表必须有相同的列名，行列顺序可以不同。选一列或多列做稳定主键。另选的唯一组合不能与主键共用列。每张表中，主键和唯一组合各自都须唯一，每个组成部分都不能是空值或纯空白。
- 文本精确匹配，CRLF 和 CR 统一成 LF。不自动去空格、转换大小写或推测更名。键变了就按不同记录处理。
- 三张表都有的记录，每个普通单元格独立计数。唯一组合的多列合成一次调动，不会把甲改的房间和乙改的时刻拼成从未出现过的位置。也可以保留原值。
- 任一版本缺少该记录时，以完整的实际记录或缺行为候选，覆盖新增、删除、删除与修改的分歧。双方相同的请求只算一次。每项不同改动的权重相同。
- 「直接分歧」统计同一项上两个不同的新值。「组合冲突」统计没有直接分歧的拟分配中出现的重复位置。求解时会连同有分歧的候选一起处理。
- 按原表的列序和保留下来的原记录顺序输出，再依次追加 A、B 首次出现的新主键。目前只处理一组精确的唯一组合。跨时段重叠、多席位容量、外键、优先级和上下游业务依赖仍需另外核对。

## 输出内容与隐私

| 格式 | 内容 |
| --- | --- |
| `counts` | 表格大小、分歧、冲突、指定数量、结果及最优统计或位置不足数。无名称或原文。 |
| `review` | 主键、列名、原始记录号、原值、申请值、指定项和各项作用。包含私密内容。 |
| `proof` | 位置编号、候选、代价和证明。即使没有原文，分配关系仍可能暴露数据特征。 |
| `plan` | 列名、输入摘要、指定项及采纳的改动编号。请妥善保管。 |
| `table` | 表头和所有合并结果行。JSON 中的单元格均为字符串。 |
| `csv` | 带引号的 UTF-8 文本。类似公式的前缀，包括带符号的数字，可能使导出停止。表格软件仍可能转换编号。 |
| `xlsx` | 新建一张工作表，所有值按文本保存。无原有格式、公式、链接或原工作簿部件。 |

在当前指定条件下，`always` 表示所有最优方案都采纳，`sometimes` 表示部分最优方案采纳，`never` 表示所有最优方案都暂缓。平局时展示一份可重复的最优方案，可以用指定项检查另一种取舍。

复用[示例决定](../examples/merge/studio.plan.json)时，输入表解码后的数据、表头顺序和记录顺序都要相同，文件格式可以不同。程序重新计算分配，用 SHA-256 核对输入摘要和决定文件，同时检查设置和采纳编号。摘要只能发现意外变化。任何拿到输入的人都可以另做方案，使用前请核对来源与内容。浏览器保存和复用决定需要 Web Crypto。

## 用 Python 独立验证

```sh
python3 checks/proof.py examples/merge/studio.proof.json
python3 checks/proof.py examples/merge/blocked.proof.json
```

[校验器](../checks/proof.py)只用标准库。先检查每组选择都使用了允许的选项，且位置互不重复。给每个位置设一个非负价格，每个选项的代价加上对应位置的价格。每组取最低调整代价，求和后扣除全部位置的价格。由于可行方案中每个位置最多使用一次，这个值一定不会高于任何可行方案的暂缓数。预约示例里，下界与实际暂缓数都等于 **2**。

无解时，校验器重新求出指定选择可用的全部位置。如果可用位置少于选择数，按霍尔定理就不可能全部满足。两种证明只核对给出的数值问题。要核对原表如何映射到数值问题，请用原始输入和相同的指定项重新生成证明。校验器不判断每项改动在全部最优方案中的作用。

[求解器](../src/assignment.js)使用整数价格和最短增广路。通过满足等式的交替环判断其他最优选项。一个辅助节点连接空闲位置和价格为零的已占位置，允许更换最终使用的位置集合。强连通分量用迭代方式计算。

### 在持续集成中允许暂缓少量改动

RowTrail 的 `--check` 要求没有暂缓项。如果允许最多两项，请导出「数值证明」或在命令行加 `--format proof`，再用 [BuildSlip](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge-zh) 验证。两个可信仓库放在同一父目录后，在本项目中运行下列命令。请使用尚不存在的输出文件，把生成的证明留在本机。

```sh
node merge.cjs examples/merge/base.csv examples/merge/left.csv examples/merge/right.csv --key booking --unique studio --unique hour --format proof --output booking.proof.json
node ../buildslip/buildslip.cjs booking.proof.json --limits ../buildslip/examples/merge-limits.json --check --zh
```

验证证明后，才会按 `maxHeldEdits` 判定。默认预约示例暂缓两项，刚好达标。第一条命令加 `--keep 5`，换一个新文件名，就会得到暂缓三项的证明，超过上限。加 `--keep 2 --keep 5` 时无解，提高阈值也不能通过。明细、决定和计数文件都不能代替证明。

## 规模与限制

每份输入上限为 12 MiB、256 列、100 万个单元格。三表合计最多 5 万个不同主键、10 万项改动、12 万组选择。增广搜索最多访问 500 万个选项，超限时停止并报错。大表可能使用数百 MiB 内存，拆分时注意保持所有互相关联的记录在同一组。

工作表从 A1 开始，使用仅含值的矩形区域。存储数值可能与格式化后的日期、前导零等显示不同。跳过隐藏工作表。选中的表中含隐藏行、隐藏列或公式时，合并会停止。遇到 Excel 转义歧义可用 `--escapes literal` 或 `--escapes decode`。另见[工作簿输入限制](../README.zh-CN.md)。

结果表最多 100 万个单元格。输出的 XLSX 不压缩，最多 12 MiB，每格最多 32,767 个 UTF-16 单元和 253 个换行。不支持的 XML 字符、含义不明确的 `_xHHHH_` 文本会停止工作簿导出，可改用整表 JSON。展开后的明细报告过大时请使用计数。
