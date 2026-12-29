# Source Shelf Browser · 阅读笔记与引语核对

**原话引对了，实验组却写错了。**

记笔记时保留来源网址和标题。复核时只交出选中的摘录。拿到回答后，再回到原始笔记核对引文。即使两份网页有一模一样的段落，也能找回当初选中的那一份。

[试用五条引语](https://damienharry.github.io/DamienHarry/projects/source-shelf-browser/#review-zh) · [English](README.md) · [下载单文件](https://raw.githubusercontent.com/DamienHarry/source-shelf-browser/main/index.html) · [示例文件](examples/)

![回答把 15 毫秒归到试验组。对照组笔记的第二行高亮显示了真正出处。](docs/review-zh-CN.png)

## 找出 15 毫秒的真正出处

下载 [index.html](index.html)，用新版浏览器打开，点击「试用五条引语」。示例使用虚构数据，不需要安装程序、申请密钥或调用模型。

1. 第一条回答把「对照组保持在 15 毫秒」标为 **S1**。右侧的 **S1** 记录了试验值 18 毫秒，**S2** 第二行才是原话。
2. 点「多处重复」看指示灯记录的两处原文。点「未找到」看 11 毫秒的说法，这个读数在选中的资料里没有出现。
3. 点「加上互评」分别查看初稿和互评。展开「查看每份回答使用的来源编号」，还会发现引语之外用了一个不存在的 `[S8]`。

直接打开示例不会读取个人笔记。「仅保存统计」只导出格式标识和数量，省去正文、来源编号、校验值、网址、标题和模型名称。

## 用自己的资料核对一次

1. 在「笔记本」中保存 HTTPS 网址、标题和摘录。勾选 1 至 12 条笔记。展开所选条目检查完整来源，用上下箭头调整 S1、S2 等编号。
2. 输入问题，选择 [Duet Evidence](https://github.com/DamienHarry/duet-evidence) 或 [Deep Brain Research](https://github.com/DamienHarry/deep-brain-research)。点「预览 JSON」查看即将导出的全部内容。先确认有权分享这些文字，并检查问题和正文里是否写入了私人信息。
3. 下载**资料包**、**私用对照文件**，再到「导出与恢复」保存 **JSON 备份**。只把资料包交给复核工具。调整选取范围、顺序、问题或格式后，旧预览会失效，请把新资料包和新对照文件保存在一起。
4. 保存复核工具的完整报告。返回原笔记本，点「核对引语」，选择私用对照文件与报告。也可在预览后点「现在核对」，直接使用当前的对照关系。

| 文件 | 包含的信息 |
| --- | --- |
| 资料包 | 问题、所选正文和来源编号。研究格式还附有通用标签。 |
| 私用对照文件 | 按顺序排列的笔记校验值、资料包指纹和文件校验值，不含原文、标题、网址和日期。 |
| 笔记本备份 | 全部笔记、完整网址和时间，包含被搜索条件隐藏的笔记。请私下保存。 |
| 完整报告 | 回答和引用编号。研究复核文件还包括原始资料包。请私下保存。 |

**对照文件要配对保管。** 如果问题和摘录完全相同，即使选中了不同网页里的相同段落，资料包指纹也会相同。这时只有对照文件能区分当初选了哪份笔记。校验值可以关联文件、发现拿错的副本，不能加密内容或证明报告作者。笔记已变更、原始记录不全或报告不匹配时，先核对版本，必要时恢复原始备份。

## 在终端中复现

使用 Node.js 22.12 或更新版本即可。第一条命令输出汇总数量，第二条增加编号、回答方和行列位置，故意返回退出码 1。

```sh
node shelf-review.cjs examples/notebook.json examples/private-map.json examples/duet-report.json
node shelf-review.cjs examples/notebook.json examples/private-map.json examples/research-review.json --rows --check
```

第一份报告有 5 条引语，3 条需核对。第二份报告加入互评，共 6 条引语，仍有 3 条需核对。默认核对成功返回 0。使用 `--check` 后，只要存在非唯一匹配、未知来源、某份回答没有有效引用或整份报告没有直接引语，就返回 1。输入无效返回 2。请妥善保管 `--rows` 的输出。

把两份 Python 项目放在本项目旁边，即可在当前目录用 UTF-8 输出重新生成示例报告。以下命令不调用模型。

```sh
python3 ../duet-evidence/duet.py examples/duet-packet.json --replay examples/replay.json > duet.json
python3 ../deep-brain-research/research.py replay examples/research-packet.json examples/answers.json > research.json
```

### 哪些内容能核对

- Duet 报告自带资料包指纹。研究复核文件则根据问题和各条摘录重新计算指纹。随后从两份回答或两份初稿与互评中提取引语，重新找原文，不沿用报告里的旧判断。
- 直接引语采用英文直双引号或弯双引号，后面紧跟方括号编号，如 `“15 ms” [S2]`。引号内不能出现换行符 LF。匹配时合并连续空白，保留大小写与标点。
- 「唯一匹配」表示在所引的那份笔记里只出现一次。在其中找不到时才搜索其他选中摘录。只有一个或有多个候选都会列出，不会改写回答。原话重复时展示前两处，包括重叠出现的情况。
- 行列从 1 开始。笔记位置按 Unicode 码点从 0 计数，结束位置不包含在区间内。原话存在不能证明结论成立，也无法据此判断转述是否准确。
- 文件使用 UTF-8 JSON。每份报告最多 4 MiB，对照文件最多 16 KiB，每份回答最多 16 万个 UTF-16 单元。整份报告上限为 300 条引语和 300 个不同的未知来源编号。

## 把核对过的网页来源带进论文

展开「为 Pandoc 或 Zotero 准备参考文献」。使用自己的文件时，默认不勾选任何来源。选择实际用到的网页，编辑标题和网址，按需填写前缀，检查 [CSL-JSON 预览](examples/references.json) 后再保存。例如前缀 `trial` 会生成 `[@trial-S1]`。合并多个资料包时，为每份包选不同的前缀。

网址默认去掉查询参数和锚点，这可能让两条不同来源变成相同网址，请留意提示。标题和路径也可能包含个人信息。导出仅包含文献编号、网页类型、标题和网址。作者与发表信息需要另行补充，保存笔记的时间不能代替发表或访问日期。

可在 Zotero 中导入 JSON 文件，或用 Pandoc 为[两条示例引用](examples/citations.md)排版。

```sh
pandoc --citeproc --bibliography=examples/references.json examples/citations.md -t plain
```

## 数据保存与桌面阅读器

单文件笔记本不会访问输入的网址。在线示例、离线启动页打开的临时版本和 `#temp` 模式在刷新时清空。下载后独立打开通常使用浏览器本地存储，实际行为与浏览器和文件路径有关。**移动、刷新或清理数据之前先保存备份。** 最多保留 5,000 条笔记，每条正文最多 20,000 个 UTF-16 单元，备份总量最多 8 MiB。本机存储空间可能更小。

合并备份前会显示新增和重复数量，保留已有笔记。其他窗口更改了同一本笔记时暂停编辑。写入失败时保留草稿。Markdown 导出覆盖全部笔记，可选择去掉网址参数和锚点。

需要实际浏览时，在支持 Electron 的桌面系统运行 `npm ci` 和 `npm start`。安装需要下载运行时。点击「打开阅读器」，浏览至最终页面，再点「使用当前网页」。来源地址会保留到下次采集。阅读窗口使用独立的内存会话，无法调用笔记本接口。你打开的网站会收到正常的浏览请求。

## 开发与验证

修改[页面模板](src/page.html)、[样式](style.css)、[笔记逻辑](shelf.js)、[核对逻辑](review.js)或[界面](renderer.js)后，执行以下命令重建和检查单文件，无需安装 npm 依赖。

```sh
node build.cjs
node build.cjs --check
node --test shelf.test.cjs
```

安装 Electron 后用 `npm run smoke` 测试独立阅读窗口、采集、保存、资料包和示例。可选的[浏览器检查](browser_test.py)使用 Python Playwright 和本地浏览器，通过 `ENGINE` 选择 `chromium`、`firefox` 或 `webkit`。测试只载入内存中的样例。

[MIT 许可](LICENSE) · [原项目历史](https://github.com/DamienHarry/DamienHarry/tree/c6c83db4aa981607a092350eeecd2d77cecf84d5/projects/source-shelf-browser)
