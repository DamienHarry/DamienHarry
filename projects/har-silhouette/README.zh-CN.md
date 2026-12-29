# HAR Silhouette · 网络请求瀑布图

排查网页变慢时，可以分享请求时序，把含有隐私的 HAR 原件留在本机。工具在本地统计并发、等待和空闲区间，可导出不带脚本的 HTML 报告。

[打开示例](https://damienharry.github.io/DamienHarry/projects/har-silhouette/) · [单文件离线版](./index.html) · [English](./README.md)

[![示例瀑布图中，两次密集请求之间有 280 毫秒的空档。](docs/zh-CN.png)](https://damienharry.github.io/DamienHarry/projects/har-silhouette/)

## 看懂一次加载

在 GitHub 打开 `index.html` 后点击下载原始文件按钮。用浏览器打开保存的 HTML 即可离线运行。也可以先看内置的虚构记录。

1. 选择「查看空闲区间」。第一个请求群在 1,260 毫秒时结束，等了 280 毫秒，第 11 个请求开始。
2. 选择第 11 个请求。总时长 840 毫秒，其中等待服务器响应 710 毫秒，有 610 毫秒只有这一个请求在运行。等待和单独占用可能重叠，不能相加。
3. 返回「完整时间轴」，点击「HTTP 错误」可定位唯一的 4xx 响应。按 J 或 K 逐项切换。
4. 打开「导出报告」。Markdown 适合反馈问题，静态 HTML 适合直接查看，JSON 可重开时序或只导出汇总。

示例跨度共 2,840 毫秒，单请求占 1,015 毫秒，多请求并行 1,545 毫秒，空闲 280 毫秒。这只能说明当前记录中的网络活动，无法据此推断页面渲染的关键路径或承诺具体加速幅度。

## 两次记录相差的 430 毫秒去了哪里

在示例点「对比两次记录」。[基准时序](./examples/baseline.json)跨度 2,410 毫秒，[本次记录](./examples/demo.har)跨度 2,840 毫秒。增加的 430 毫秒中，空闲多了 200 毫秒，只有一个请求在等待响应的时间多了 230 毫秒。并行时间仍为 1,545 毫秒。

![在相同刻度上比较两次跨度，并逐类核对等待时间。](./docs/compare-zh-CN.png)

展开「等待样本、HTTP 状态与资源类型」，点击「数据」。瀑布图会按等待时间从长到短排列本次的三条数据请求。第 11 个请求等待响应的 710 毫秒中，有 580 毫秒没有其他请求在运行。等待 p95 也恰好是 710 毫秒。这个分位数不能与五类时间相加。

打开自己的文件时，先打开本次记录，再点「添加基准」选择先前的记录。也可一次拖入两份，基准在前，核对跨度后可「交换顺序」。每份都可以使用 HAR、可重开的 JSON 或 Playwright 网络记录。打开一份新文件会替换整组记录。「导出报告」将两份记录的对比汇总与本次单独导出分开列出。

请尽量保持操作、缓存状态和记录窗口一致，多次采样后再判断。应用不会跨记录配对单个请求或站点编号。资源类型的比例或等待样本覆盖率变化也会影响 p95，无法仅凭差值断定原因。

## 直接读取 Playwright 追踪包

在「使用指南」里选「试用双记录 ZIP」，或拖入[练习包](./examples/two-runs.zip)。选择第 1 条为基准、第 2 条为本次，点「对比两次记录」，同样能看到多出的 430 毫秒。这个练习包有两份虚构的网络记录和一个无关的文本附件，仅用于分析时序，不能回放浏览器操作。

![在一个 ZIP 中选择两份记录，也可单独查看其中一份](./docs/tracks-zh-CN.png)

- 可以直接拖入 `trace.zip`、`recording.har.zip`、[gzip 压缩的 HAR](./examples/demo.har.gz) 或单独的 `.network` 文件。只有一份非空记录时，应用会直接打开。
- ZIP 内的记录按目录顺序从 1 开始编号。可只打开一份，也可以在同一个压缩包内选两份对比。编号不代表时间先后，请核对所选测试和浏览器上下文是否可比。
- ZIP 和 ZIP64 仅识别根目录的 `.har` 或 `.network` 文件，支持未加密的存储和 Deflate 压缩。单独的 gzip 文件限一条数据流。若浏览器不支持解压，请先在本机提取相应文件。
- 应用只解压选中的网络记录，跳过截图、源码和资源附件。网络记录本身仍可能含有请求头和正文，请保管好整个压缩包。计时仅反映追踪中实际记录的请求，部分阶段可能缺失，注意查看覆盖提示。

## 隐私范围

**请勿公开真实 HAR。** 原始文件可能包含账号信息、Cookie 和请求正文。工具仅保留白名单中的相对时间、请求序号、临时站点分组、资源类别、状态码分组和计时质量。应用不保存会话，不会访问捕获的网址。在线演示加载时会访问 GitHub Pages，敏感场景请使用可信离线副本。

各类导出均不复制原网址、域名、IP、绝对时间、请求头、Cookie、文件名、请求或响应正文。静态 HTML 最多显示耗时最长的 300 个请求，汇总涵盖全部有效请求。所有导出均忽略当前筛选。**相对时序、站点分组和数量仍可能暴露业务特征。** 分享前请检查报告。

## 在持续集成中使用

需要 Node.js 22 或更高版本，无需安装运行依赖。

```sh
node silhouette.cjs examples/demo.har --format markdown --zh
node silhouette.cjs examples/demo.har.gz --baseline examples/baseline.json --strict
node silhouette.cjs examples/two-runs.zip --list-tracks
node silhouette.cjs examples/two-runs.zip --track 2 --baseline examples/two-runs.zip --baseline-track 1 --format markdown --zh
node silhouette.cjs examples/demo.har --max-wait 750 --max-errors 1 --strict
node silhouette.cjs examples/demo.har --format html --zh > report.html
node silhouette.cjs examples/demo.har --baseline examples/baseline.json --format markdown --zh
node silhouette.cjs examples/demo.har --baseline examples/baseline.json --max-span-increase 430 --max-wait-increase 230 --strict
```

最后一条按本次减去基准计算增量，正好达到上限时通过。把 430 改为 429 即会失败。两类增量检查都要求两份记录无跳过项，等待增量还要求两侧每个请求都有等待计时。绝对上限只约束本次记录，严格模式检查两份。对比支持 `counts` 汇总 JSON 和 `markdown`，均不含请求或站点编号。

重定向请用新的文件名。正常退出码为 0，超出阈值或所需数据不足为 1，输入错误为 2。等待时间按有效记录的最近秩取 p95。严格模式会检查跳过的记录、缺失或冲突的计时、未知状态码。

`--list-tracks` 可查看记录序号、类型、字节数和大小检查结果，不列出原始文件名。ZIP 中有多条记录时，命令行必须明确选择。每份记录支持最长 24 小时、最多 1 万个请求、解压后最多 32 MiB 的 UTF-8 数据。可用记录必须有带时区的开始时间和非负持续时间。时间精度为毫秒。连接计时已经包含 TLS。无法归入具体阶段的时间计入「其他」。

## 一起审阅多项检查

用两次记录的对比 JSON 检查总跨度。示例增加 430 毫秒，超过 250 毫秒的上限 180 毫秒，还可以看出哪些时间段发生了变化。 把 `har-silhouette-compare/1` 文件导入 [BuildSlip](https://github.com/DamienHarry/buildslip)，也可以加入同一次运行的其他报告。

```sh
node silhouette.cjs examples/demo.har --baseline examples/baseline.json > timing.json
```

[格式与边界](./docs/format.md) · [开发测试](./README.md#develop) · [MIT 许可证](./LICENSE)
