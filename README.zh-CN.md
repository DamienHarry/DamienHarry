# DamienHarry 的开源工具

[打开工具目录](https://damienharry.github.io/DamienHarry/tools.html#zh) · [可在线试用](https://damienharry.github.io/DamienHarry/tools.html#all/browser/zh) · [单文件下载](https://damienharry.github.io/DamienHarry/tools.html#all/offline/zh) · [**下载六个命令行工具**](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/Offline-CLI.zip) · [**下载全部 33 款**](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/DamienHarry-Tools.zip) · [自选离线包](https://damienharry.github.io/DamienHarry/offline.html#zh) · [English](README.md)

在目录里按 **/** 搜索，也可以点格式按钮或拖入文件。目录只用文件名在本机推断格式，不读取正文，不上传文件，也不会把文件传给推荐的工具。匹配结果只代表可能合适，请核对各项目的输入要求。书签只保留分类、使用方式和语言。

[**下载完整工具包**](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/DamienHarry-Tools.zip)（4.4 MB）。解压整个文件夹，打开 `index.html`，在右上角选「中文」，即可按类别浏览。[发行说明与校验值](https://github.com/DamienHarry/DamienHarry/releases/tag/tool-finder-v1.3.0) · [用该版本源码核对整个 ZIP](https://github.com/DamienHarry/DamienHarry/blob/tool-finder-v1.3.0/scripts/portable/README.md#中文使用)

[**自选离线工具包**](https://damienharry.github.io/DamienHarry/offline.html#zh)　从 33 款工具里任选，或从构建审查、数据审阅、字幕整理、物理学习、文档核对和排练日程六组预设出发。下载 ZIP 后先解压，打开 `index.html` 使用，可离线切换中英文目录。工具、示例和开源许可都已内置。[打包页面](offline.html)本身也能离线保存。工具不会把试用时导入的文件写进 ZIP。

[**试用九个命令行示例**](https://damienharry.github.io/DamienHarry/commands.html#reader-zh)　[下载六个脚本](https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/Offline-CLI.zip)（462 KB），完整解压后打开其中的 `index.html`，可在本机核对脚本。[校验整个压缩包](https://github.com/DamienHarry/DamienHarry/blob/tool-finder-v1.3.0/scripts/commands/README.md#check-or-rebuild-the-kit) · [命令行目录](https://damienharry.github.io/DamienHarry/tools.html#all/cli/zh)

- [对话分支阅读器](https://github.com/DamienHarry/chat-export-branch-reader/releases/download/v1.3.0/compare.cjs)能按应用配对两条同标识的对话。运行 `node compare.cjs --demo --rows` 查看结果。
- [RowTrail](https://github.com/DamienHarry/rowtrail/releases/download/v0.1.0/rowtrail.cjs) 和 [BuildSlip](https://github.com/DamienHarry/buildslip/releases/download/v0.1.0/buildslip.cjs) 联合[核对排班](https://damienharry.github.io/DamienHarry/commands.html#both-zh)，查看为什么两笔预约都优先时无法通过。
- [笔记本合并](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.2.0/merge.cjs)演示单元格内容没有冲突时，[为什么两次移动仍会形成循环](https://damienharry.github.io/DamienHarry/commands.html#merge-zh)。
- [Anki 笔记核对](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.3.0/updates.cjs)能在两次导出的数量相同时，[找出被替换的笔记](https://damienharry.github.io/DamienHarry/commands.html#anki-zh)。
- [Notebook Output Cleaner](https://github.com/DamienHarry/notebook-output-cleaner/releases/download/v0.1.0/notebook-clean.pyz) 找出文件大小没变、暂存内容却已不同的笔记本。

**下载单文件**　[对话分支阅读器 v1.3.0](https://github.com/DamienHarry/chat-export-branch-reader/releases/download/v1.3.0/chat-export-branch-reader.html) · [双语字幕与制卡 v1.3.0](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.3.0/bilingual-subtitle-weaver.html) · [修订 Anki 卡片](https://github.com/DamienHarry/bilingual-subtitle-weaver/releases/download/v1.3.0/updates.html) · [笔记本对比 v1.2.0](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.2.0/ipynb-diff-desk.html) · [笔记本合并](https://github.com/DamienHarry/ipynb-diff-desk/releases/download/v1.2.0/merge.html)

33 款工具压缩包已包含修订 Anki 卡片和合并笔记本的页面，文件名分别为 `anki-updates.html` 和 `notebook-merge.html`。

## 先用示例试一遍

以下二十四款工具都能另存为一个 HTML 文件。下载的应用只包含程序和示例。在线试用会访问 GitHub Pages，处理私密数据时建议先下载再断网使用。

### 1. 表格重排后，哪件商品降价了？

[打开 RowTrail](https://damienharry.github.io/DamienHarry/projects/rowtrail/) · [双工作表示例](projects/rowtrail/examples/inventory.xlsx) · [源码](https://github.com/DamienHarry/rowtrail) · [中文指南与命令行](projects/rowtrail/README.zh-CN.md)

选中价格列。货号 `RB-408` 换了行，价格从 189 降到 169。在「导出」中生成结构复现样例，用替代数据重放七处改动。

两份排班表各自都合法，两个人没改同一格，合并后却重复预约了工作室。[试算三方合并](https://damienharry.github.io/DamienHarry/projects/rowtrail/#merge-zh)中的第 5 项。14 点留给 B2 只需暂缓两项，改给 B4 则要暂缓三项。[下载三张表](projects/rowtrail/examples/merge/studio.xlsx) · [复用决定与独立验证](projects/rowtrail/docs/merge.zh-CN.md)

### 2. 网页多花的 430 毫秒在哪里？

[打开 HAR Silhouette](https://damienharry.github.io/DamienHarry/projects/har-silhouette/) · [双记录 ZIP](projects/har-silhouette/examples/two-runs.zip) · [源码](https://github.com/DamienHarry/har-silhouette) · [隐私范围与命令行](projects/har-silhouette/README.zh-CN.md)

点「对比两次记录」。空闲增加了 200 毫秒，单请求等待增加了 230 毫秒。也可以在「使用指南」中试用双记录 ZIP，选择记录 1 和 2，核对两次结果是否相同。

### 3. 怎样展示订单变化，又遮住收件人？

[打开 MaskPair](https://damienharry.github.io/DamienHarry/demos/maskpair/) · [源码](https://github.com/DamienHarry/maskpair) · [隐私边界与用法](https://github.com/DamienHarry/maskpair/blob/main/README.zh-CN.md)

在虚构订单里，两张截图中的收件人都已遮住。按 **J** 或 **K** 核对运费和总价，再打开「变化位置图」，用 `O7` 回到截图里对应的区域。分享前先检查两张图是否都遮好了。

也可以试试[位移检查](https://damienharry.github.io/DamienHarry/demos/maskpair/#shift)。第二张图向右移 6 像素、向下移 4 像素。对齐后，变化范围从 92 个格子缩到 6 个，运费和总价的差异仍在。

### 4. 通过的测试多了，哪些原有测试却不再稳定？

[打开 SuiteDelta](https://damienharry.github.io/DamienHarry/demos/suite-delta/) · [源码](https://github.com/DamienHarry/suite-delta) · [中文指南与 GitHub Action](https://github.com/DamienHarry/suite-delta/blob/main/README.zh-CN.md)

稳定通过的测试从 18 项增加到 21 项，其中 14 项保持稳定、5 项新增、2 项恢复稳定。原有的 4 项发生变化或缺失。点「稳定 → 重试」的数字，展开后核对两次执行记录。打开「指南 → 试用 JUnit XML」，再点「可能移动」，查看优惠券测试为何像是消失了。

再试[分片规划](https://damienharry.github.io/DamienHarry/demos/suite-delta/#shards)。用旧报告把 9 个文件分给 3 个任务，再用后续耗时检验。相同分组在「正常变化」中节省 47 秒，在「耗时突变」中反而多用 28 秒。

### 5. 六项检查里，哪两项超出了阈值？

[打开 BuildSlip](https://damienharry.github.io/DamienHarry/demos/buildslip/) · [源码](https://github.com/DamienHarry/buildslip) · [中文指南与 GitHub Action](https://github.com/DamienHarry/buildslip/blob/main/README.zh-CN.md)

[![六项示例检查，原有测试和加载时长超限，另外四项达标。](assets/buildslip.svg)](https://damienharry.github.io/DamienHarry/demos/buildslip/)

这里汇总上述四款工具、Lighthouse 和 Istanbul 的报告。把总跨度增加上限从 250 改到 430 毫秒，就只剩测试一项需要处理。

另试[新增行覆盖率](https://damienharry.github.io/DamienHarry/demos/buildslip/#patch)。四个运费测试全部通过，点「未覆盖」仍能看到第 10 和 13 行的附加费没有执行。调节最低要求，比较 60%、80% 和 90% 三种结果。

[验证预约合并](https://damienharry.github.io/DamienHarry/demos/buildslip/#merge-zh)。从「预约」切到「优先 B4」，暂缓数从 2 变成 3。再点「两场都要」，即使把阈值设为 100 也无法通过。两场都指定 14 点的同一间工作室，只有一个可用位置。

### 6. 两次导出的消息数一样，旧回答去哪了？

[对比两次导出](https://damienharry.github.io/chat-export-branch-reader/#rewind-zh) · [定位一个改动的数字](https://damienharry.github.io/chat-export-branch-reader/#rewritten-zh) · [核对相同文字](https://damienharry.github.io/chat-export-branch-reader/#echo-zh)

[同时试用 ChatGPT 和 Claude](https://damienharry.github.io/chat-export-branch-reader/#claude-zh)。两条对话的标题、标识恰好相同，位置也变了。只有 Claude 的取件柜从 17 号变成 42 号，在 B 中打开原消息即可找回 17 号。分享摘录前，试试[找出按原文遮盖时遗漏的三处变体](https://damienharry.github.io/chat-export-branch-reader/#mask-zh)。

上面的列车示例中，两份记录各有 11 条可见消息。点「在 B 中打开原消息」，会从默认的松谷 23:10 跳到路径 2 上的灯塔湾 23:40。新版里某句话已经改写时，勾选「追踪旧词」可以用旧版记得的文字找回同一段对话。

[核对两个地名](https://damienharry.github.io/chat-export-branch-reader/#clues-zh) · [试试三条线索](https://damienharry.github.io/chat-export-branch-reader/#three-zh) · [源码与支持的导出格式](https://github.com/DamienHarry/chat-export-branch-reader#chinese-guide)

点「并排比较」。`Pine Valley` 和 `Lantern Bay` 都出现在第 4 条消息，一个在山线，一个在海线。「返回线索」后试「提问和回答」，第 2 条路径的第 3 至 4 条就是最短片段。点「摘录命中消息」，可以隐藏地名后再保存。

### 7. 中英文字幕分句不同，怎样合并？

[打开双语字幕工具](https://damienharry.github.io/bilingual-subtitle-weaver/) · [源码与对齐方法](https://github.com/DamienHarry/bilingual-subtitle-weaver#chinese-guide)

重置计时，再估算偏移。确认提前 450 毫秒，设置 80 毫秒吸附。检查合并后的六个区间，同一句中文字幕会跨越两句英文。还可以[试用漂移示例](https://damienharry.github.io/bilingual-subtitle-weaver/#drift)，对比 3 个和 48 个边界对齐时的双语占比。

[用五秒钟的借车对话做 Anki 卡片](https://damienharry.github.io/bilingual-subtitle-weaver/#cards-zh)。虽然双语全程同屏，“Sure.” 分到前句或后句都能得到同样的重叠分数。移动 1 毫秒，领先的分组就会反转。锁定 A2+A3/B2，再试背整句回答。

[修订已经学过的卡片](https://damienharry.github.io/bilingual-subtitle-weaver/updates.html#zh)。两次都说了“谢谢”，只改第 13 秒的正面，保留第 17 秒的个人笔记。[看看两次数量相同，笔记为什么可能已被替换](https://damienharry.github.io/bilingual-subtitle-weaver/updates.html#identity-zh)。先备份，再用 Anki 的最新导出[核对修订和导入结果](https://github.com/DamienHarry/bilingual-subtitle-weaver/blob/main/docs/updates.md#chinese-updates)。

### 8. Jupyter 代码没改，输出为什么变了？

[打开笔记本输出对比](https://damienharry.github.io/ipynb-diff-desk/#outputs) · [源码与审阅方法](https://github.com/DamienHarry/ipynb-diff-desk#中文说明)

[试试执行顺序](https://damienharry.github.io/ipynb-diff-desk/#order-zh)。总额都是 200，费用和余额却分别差了 20。点「只看总额」，再勾选 C5，观察能解释结果的过程如何从 3 种减少到 1 种。[积分案例](https://damienharry.github.io/ipynb-diff-desk/#points-zh)里，两种顺序生成完全相同的文件。初值改成 11 后，试算分别得到 62 和 64。

[尝试合并三个版本的笔记本](https://damienharry.github.io/ipynb-diff-desk/merge.html#loop-zh)。两人没有改动同一个单元格，但顺序形成循环。选择「B 优先」，查看为何 A 增加的观测值仍然保留。[核对 Git 合并冲突](https://github.com/DamienHarry/ipynb-diff-desk/blob/main/docs/Merge.md#merge-cn)。

在输出对比里选「新增错误」，跳到 A7 → B5。断言没有改，但后一个文件保存了报错。也可以搜 `head()`，按 **R** 标记看过的改动，导出不含源码的审阅清单。再[核对两份 1,369 字节的清理版](https://damienharry.github.io/ipynb-diff-desk/#clean)，找出被误改的校准系数。

### 9. 日志里有结束标记，为什么浏览器还在等？

[打开流式响应检查器](https://damienharry.github.io/llm-stream-inspector/) · [中文用法](https://github.com/DamienHarry/llm-stream-inspector/blob/main/README.zh-CN.md)

点「定位未发出的数据」。第 5 行有 `[DONE]`，末尾少了空行，3 条事件中只有 2 条满足派发条件。再把 🌊 从第 2 个字节后切开，比较逐块解码与连续解码。可保存只含合成内容的复现样例。

### 10. 接口记录换了顺序，哪些字段真的变了？

[三份文件核对](https://damienharry.github.io/json-pointer-diff/#drift-zh) · [同一字段冲突](https://damienharry.github.io/json-pointer-diff/#collision-zh) · [两份文件对比](https://damienharry.github.io/json-pointer-diff/#stops-zh) · [源码与指南](https://github.com/DamienHarry/json-pointer-diff)

你要把 HILL 的站台从 3 改成 5，旧位置的值仍是 3，站点却已经换成了 PARK。按编号跟到新位置，站台改对了，同事更新的时刻 08:03 也保留下来。点「返回两份对比」试试另一组数据。

点「按位置」，会看到 12 处差异。再点「按编号」，只剩 5 步。选中 HILL，它从第 3 站移到了第 1 站，站台和时间也改了。可导出正向、撤销补丁，或只分享不含原始值的统计。

### 11. 删了十秒视频，译文该从哪里改？

[打开剪辑后校时](https://damienharry.github.io/subtitle-offset-studio/#cuts) · [源码与示例](https://github.com/DamienHarry/subtitle-offset-studio)

气球示例中，第 6 秒到第 8 秒都可能是删减起点。比较「最早」和「最晚」，第 3 句会消失或保留，第 5 句可能被裁短。可以播放本地成片核对，再保存 SRT 或 LosslessCut 秒数清单。

有剪辑工程时，[Cutline Conform](https://github.com/DamienHarry/cutline-conform) 可直接读取 OpenTimelineIO 时间线。示例中第 2 句在两个镜头里重复出现，中间给另一台摄像机留出 1.5 秒。

### 12. 有十二个空位，为什么九次复习还排不完？

[打开多科排期](https://damienharry.github.io/review-calendar-ics/#balance) · [源码与算法](https://github.com/DamienHarry/review-calendar-ics)

三科都在 2 月 27 日学完，首次复习只剩 28 日和 29 日可选。29 日休息，28 日只能安排两次。给 28 日加一个位置，再撤销并试试允许前后挪动 2 天。两种方案都能排满，分别改动 2 次和 4 次复习。

### 13. 工作坊的名额变了，内部备注会不会跟着公开？

[打开表格核对示例](https://damienharry.github.io/csv-markdown-workbench/) · [中文说明和命令行](https://github.com/DamienHarry/csv-markdown-workbench/blob/main/README.zh-CN.md)

原表的 5 行 6 列中，只发布 3 行 3 列。先看第二行的名额从 12 减到 5，再点「只改备注」。公开表格没有变化。切到「手动改表」，程序会停止更新，保留 README 中的人工修改。

### 14. 原文已改成 18 毫秒，为什么还能找到 15 毫秒？

[打开 Duet 引文核对](https://damienharry.github.io/DamienHarry/demos/duet-evidence/) · [中文说明和命令行](https://github.com/DamienHarry/duet-evidence/blob/main/README.zh-CN.md)

看第 3 条标注。试验组改成 18 毫秒，对照组仍写 15 毫秒。新版本有 3 条能定位，另 3 条需要核对。切到「已核对版」后 6 条都能定位，勾选「要求逐字一致」可找出换行变化。

[还原省略号里藏着的文字](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#gaps-zh)。修订稿中省电 18% 的是新电机。改成[两处匹配](https://damienharry.github.io/DamienHarry/demos/duet-evidence/#readings-zh)，将省略上限从 12 个字符调到 13 个，就能看到此前漏掉的一种解释。

### 15. 链接明明能打开，为什么读者看到了另一个章节？

[打开 Heading Bridge](https://damienharry.github.io/DamienHarry/demos/heading-bridge/) · [原稿](https://github.com/DamienHarry/heading-bridge/blob/main/examples/guide.md) · [中文用法和 GitHub Action](https://github.com/DamienHarry/heading-bridge/blob/main/README.zh-CN.md)

`#gain-1` 在两种渲染器中跳到第 16 行的户外增益说明，在另一种渲染器中却打开第 20 行的近距离人声预设。选择「GitHub 风格」，点「试用示例网页」看实际结果。再点「预览修改 → 核对修改后副本 → 试用示例网页」，检查五条链接能否全部跳对。最后点[「试用地址互换」](https://damienharry.github.io/DamienHarry/demos/heading-bridge/#swap)，看看五个锚点全部存在时能不能认出被调换的两条链接。

### 16. 上次分享的章节链接，改版后还能用吗？

[试读三站清单](https://damienharry.github.io/article-heading-map/#trail-zh) · [核对一份旧清单](https://damienharry.github.io/article-heading-map/#moved-zh) · [Article Heading Map 用法](https://github.com/DamienHarry/article-heading-map/blob/main/README.zh-CN.md)

点「核对清单」。录音手册中「户外」和「录音室」各有一节叫「增益」，第二站原来的网址已失效。确认它位于「录音室」，点「改用新锚点 #studio-gain」，就可以从头按顺序阅读，再复制或下载 Markdown。这个示例不用安装脚本，在 MDN、维基百科和 Python 文档阅读其他文章时可安装用户脚本。

### 17. 回答里的原话，真的出自标注的那组实验吗？

[打开 Source Shelf](https://damienharry.github.io/DamienHarry/projects/source-shelf-browser/#review-zh) · [下载示例报告](projects/source-shelf-browser/examples/duet-report.json) · [中文用法](https://github.com/DamienHarry/source-shelf-browser/blob/main/README.zh-CN.md)

第一条引语把 15 毫秒标成了 S1。对照两份笔记，S1 记录的是 18 毫秒，S2 第二行才有这句原话。点「多处重复」查看两条指示灯记录。展开「为 Pandoc 或 Zotero 准备参考文献」，预览去掉查询参数和锚点的网址再保存。试用示例不会打开本机笔记。

### 18. 单独移除各少装一个包，为什么一起移除能少装十个？

[试用 OmitMap](https://damienharry.github.io/DamienHarry/demos/omitmap/#studio-zh) · [源码](https://github.com/DamienHarry/omitmap) · [中文指南和命令行](https://github.com/DamienHarry/omitmap/blob/main/README.zh-CN.md)

取消勾选 PDF 或 PNG 导出工具，看看另一项如何保住 8 个共享依赖。再锁住其中一项，观察其他最优组合。点「比较两份锁文件」可以看到，虽然两份文件都锁定了 21 个位置，排除开发依赖后实际安装却从 9 个增加到了 19 个。

再看[总数不变的更新](https://damienharry.github.io/DamienHarry/demos/omitmap/#swap-zh)。前后都是 19 个位置，但有 2 个离开、2 个转入。[用 BuildSlip 检查进入数](https://damienharry.github.io/DamienHarry/demos/buildslip/#npm-zh)，把上限从 0 改为 2，就能看到结果变化。

### 19. 正文编号没变，引用的还是原来那篇论文吗？

[试用 PaperTrail Bridge](https://damienharry.github.io/DamienHarry/demos/papertrail-bridge/#zh) · [中文指南](https://github.com/DamienHarry/papertrail-bridge/blob/main/README.zh-CN.md) · [源码](https://github.com/DamienHarry/papertrail-bridge)

新旧文献库里都有 `lin24a`，但风速仪论文换成了波浪研究。沿连线追踪到 `lin24c`，点「下一组」查看另一句受影响的文字。选择「预览复原」，6 处引用中错位的 5 处都能找回原文献。保存独立的 CSL JSON，再用本地快照检查更正与撤稿记录。

再[对照两版稿件](https://damienharry.github.io/DamienHarry/demos/papertrail-bridge/#drafts-zh)。两版正文排出来逐字节相同，但 `[1]` 和 `[2]` 引用的论文互换了。试试[三段重复文字](https://damienharry.github.io/DamienHarry/demos/papertrail-bridge/#copies-zh)，从 1 至 3 段可能变化，确认 A1 对应 B1 后，变化数缩至 1。

### 20. 夏令时一变，38 场周会要改几次？

[对照三个方案](https://damienharry.github.io/DamienHarry/demos/rehearsal-delta/#zh) · [只允许连续调一段](https://damienharry.github.io/DamienHarry/demos/rehearsal-delta/#one-zh) · [中文指南](https://github.com/DamienHarry/rehearsal-delta/blob/main/README.zh-CN.md)

纽约、伦敦和加德满都每周一开会。从 3 月 15 日连续改到 11 月 1 日，会移动 34 场。允许分两段，只用改 3 场。选 6 月 7 日并锁定原时刻，看看只调一段时哪周会重新出现冲突。可保存独立的预览日历。

### 21. 少一个收盘价，能藏住 25% 的回撤吗？

[试用 Close Price Lab](https://damienharry.github.io/close-price-lab/#zh) · [查周三的价格](https://damienharry.github.io/close-price-lab/#wednesday-zh) · [中文指南和复算方法](https://github.com/DamienHarry/close-price-lab/blob/main/README.zh-CN.md)

虚构样本从 100 涨到 110，缺失日的价格决定中间是否出现过 25% 的回撤。把单日限制从 ±35.89% 调到 ±35.90%，结论从「可排除」变成「可能达到」。再试填周三的 94、95 和 100，观察哪些价格能消除疑问。

### 22. 两次合计都是 108，为什么两笔运费变了？

[回放六笔报价](https://damienharry.github.io/DamienHarry/demos/lagproof/#zh) · [只看发票金额](https://damienharry.github.io/DamienHarry/demos/lagproof/#values-zh) · [修正一条记录](https://damienharry.github.io/DamienHarry/demos/lagproof/#aligned-zh) · [LagProof 源码](https://github.com/DamienHarry/lagproof)

一笔涨 8，一笔降 8。`Q-104` 要在 2 小时内刷新，`Q-218` 至少要等 3 小时。把金线拖到 1 小时和 3 小时，看看是哪一笔对不上。再点「三张发票」，逐个略去一张。任意两张都能同时吻合，三张一起却不行。可从「导出」获取用代号和相对时间重放冲突的 SQL。

点「导出 → 计数 JSON」把结果交给 [BuildSlip](https://damienharry.github.io/DamienHarry/demos/buildslip/#lag-zh)。当前、最佳统一、逐笔自选三种延迟分别复现 4、5、6 笔。若要求所有报价按同一规则复现，至少差一笔。

### 23. 六条测试全通过，哪句波兰语还会写错？

[对照两个取书页面](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#pickup-zh) · [打开 PluralDeck](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#zh) · [项目源码](https://github.com/DamienHarry/pluraldeck) · [中文指南](https://github.com/DamienHarry/pluraldeck/blob/main/README.zh-CN.md)

先看原用例 02 的 12 本，再看 22 本。波兰语自助柜提示需要从 `książek` 改成 `książki`。回到用例表，只改这一个数量，就能保持六条用例并覆盖 33 个可达分支。锁定 02 和 03，再看为什么至少需要七条。

[同样六条测试，怎么又变成 32/32？](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#scope-zh) 点「查看被排除的分支」，再恢复 96 种取书状态。将「统计」交给 [BuildSlip](https://damienharry.github.io/DamienHarry/demos/buildslip/#icu-zh)，同时检查漏测数和可达分支总数。

[两个版本都达到 18/18，用户看到的文字会一样吗？](https://damienharry.github.io/DamienHarry/demos/pluraldeck/#compare-zh) 选输入 03，只有收据应该发短信，新版中文物流提示却也改成了短信。两条补测用例就能看见三处错接。再点「接回正确开关」，8 种设置的文字才都一致。[在 BuildSlip 复核](https://damienharry.github.io/DamienHarry/demos/buildslip/#wording-zh)，区分补上测试和修好文案。

### 24. 为什么两个包裹的编号变成了同一个？

[试查丢失的末位](https://damienharry.github.io/DamienHarry/demos/streamloom/#sdk-zh) · [改用字符串编号](https://damienharry.github.io/DamienHarry/demos/streamloom/#strings-zh) · [StreamLoom 源码和复现步骤](https://github.com/DamienHarry/streamloom/blob/main/README.zh-CN.md)

Vercel AI SDK 的模拟模型发出了两条编号。点「行 15 … 17」和「事件 9」，第二条编号以 `993` 结尾。再点「行 19」，最终输入变成了 `992`。换成字符串编号后两个值都能保留。

再试[不同接口的工具调用](https://damienharry.github.io/DamienHarry/demos/streamloom/#compare-zh)。两边各有三个调用，编号、柜号分别看都能对上，搭配却变了。只剩查询营业时间的调用一致。[摄影棚预约](https://damienharry.github.io/DamienHarry/demos/streamloom/#studio-zh)需要同时核对三个字段，才能发现四次预约都有变化。

## 可以组合使用的项目

- **核查历史价格**　[Session Lens](https://github.com/DamienHarry/session-lens/blob/main/README.zh-CN.md) 查找缺口，计算先补哪几条价格能恢复最多评分窗口。把日期计划交给 [CloseCast](projects/closecast/README.zh-CN.md)，看看[三种方法在什么价格会并列](projects/closecast/docs/mae.svg)。再用 [Close Price Lab](https://github.com/DamienHarry/close-price-lab) 对照可能的回撤。

- **文档核对**　用 [CSV Markdown Workbench](https://github.com/DamienHarry/csv-markdown-workbench) 核对公开表格，用 [Duet Evidence](https://github.com/DamienHarry/duet-evidence) 复核引文，最后用 [Heading Bridge](https://github.com/DamienHarry/heading-bridge) 检查发布页面的章节链接。

- **第 8 行怎样改变判断**　[打开拉伸曲线](https://damienharry.github.io/DamienHarry/demos/yieldtrace/#branches-zh)。含第 8 行的两条路径都超过 330 MPa。缺少这一行时只有 315.94 MPa。再看 [Strain Ledger 的实测例子](https://github.com/DamienHarry/strain-ledger/blob/main/README.zh-CN.md)，核对应变回退次数与未纳入的读数为什么不同。

- **四段空档怎么排**　[挪一分钟能少学十分钟](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#windows-zh)。[锁定第二段](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#locked-zh)，同一条 38 分钟的路线就要挪 6 分钟。学完后，把勾选的步骤和各段实际学习日交给[复习日历](https://damienharry.github.io/review-calendar-ics/#balance)。

- **从笔记到计划**　[试用四条学习日志](https://damienharry.github.io/study-session-ledger/#review)，每科只导出最近一次学习日期，默认省略原科目名、笔记和时长。再到多科排期点「导入 JSON」。

- **模型调用**　[打开 HAR 示例](https://damienharry.github.io/llm-stream-inspector/#har)，选 #3，再点「查看响应」。把这份合成 SSE 保存到本机，交给 [StreamLoom](https://damienharry.github.io/DamienHarry/demos/streamloom/) 查看两次交错调用的 4 个参数片段。真实 SSE 可能含隐私信息。
- **答案对了，过程也对吗？**　[打开行变换例题](https://damienharry.github.io/DamienHarry/projects/matrix-witness/examples/trace.html#zh)。四种倍数改法都能得到正确结果，先选 **4**，再选 **6**，看哪一步仍有可能。[独立检查器](https://github.com/DamienHarry/matrix-witness-check) · [精确分数求解器](projects/matrix-witness)
- **四个编号对应几篇文献**　[打开引用报告](https://damienharry.github.io/DamienHarry/projects/deep-brain-research/examples/overlap.html#zh)，点「显示最小组合」。两份草稿没有重复编号，但 S1 和 S4 对应同一个 DOI，移除这一行后双方各剩一个来源。
- **研究复核**　从 [Source Shelf](projects/source-shelf-browser) 勾选摘录，交给 [Deep Brain Research](projects/deep-brain-research) 离线复核保存的回答。用 [PaperTrail Bridge](https://github.com/DamienHarry/papertrail-bridge) 转换两份研究草稿，再由 [Duet Evidence](projects/duet-evidence) 核对引用编号和直接引文。引用一致也可能得出错误结论，需要回到证据本身核实。
- **笔记本提交**　[Notebook Output Cleaner](https://github.com/DamienHarry/notebook-output-cleaner/blob/main/README.zh-CN.md) 可以只清理 Git 暂存区的笔记本，本地实验和图表保留在工作文件里。
- **旧字幕整理**　[曲笺](https://damienharry.github.io/DamienHarry/demos/cueharbor/#padding-zh) 能转换旧编码字幕。试着缩短留白，避开 1.4 秒其他字幕，同时保留同场对白。导出剪辑清单和新字幕后，还可以用 [Cutline Conform](https://github.com/DamienHarry/cutline-conform) 交叉核对。[单轨偏移工具](https://damienharry.github.io/subtitle-offset-studio/) 可校准时间，双语字幕工具再合并两条轨道。
- **理科学习**　[物理笔记图谱](projects/physics-notebook-atlas/README.zh-CN.md) 导出先修清单，[Phase Loom](https://damienharry.github.io/phase-loom/) 观察数值计算的能量误差，[合金系线核算](projects/alloy-tie-line-audit/README.zh-CN.md) 复核质量和读数区间。
- **社区分支**　[星衡](https://github.com/DamienHarry/antigravity-family-pulse) 基于 [xy-tuoren/agy-family](https://github.com/xy-tuoren/agy-family)。[手机演示](https://damienharry.github.io/antigravity-family-pulse/)使用虚构数据。

## 反馈和隐私

对独立项目请使用对应仓库的问题区。目录和内置工具可在[这里反馈](https://github.com/DamienHarry/DamienHarry/issues)。请附运行环境、复现步骤和最小合成样例。不要公开真实对话、原始 HAR、私有测试报告、访问凭据或未公开的研究内容。即使时间报告移除了网址，访问节奏也可能泄露信息。

[参与维护](CONTRIBUTING.md) · [安全问题](SECURITY.md) · [MIT 许可](LICENSE)
