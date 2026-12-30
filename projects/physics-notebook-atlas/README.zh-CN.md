# 物理笔记图谱

[打开示例](https://damienharry.github.io/DamienHarry/projects/physics-notebook-atlas/) · [English](README.md)

选择「双缝条纹间距」，图谱下方会列出先学的相干叠加、光程差以及当前主题。点击 **Export study checklist** 可导出 Markdown 清单。重复的前置概念只出现一次，清单只含标题。发布前请检查标题里是否有私人信息。

## 录入笔记

每个主题以 `# 标题` 开头，前置概念用 `@needs 标题`，来源用 `@source 参考资料`，每项占一行。点击 **Build map** 生成分层图。标题重复、遗漏先修主题和循环依赖都会提示错误。**Export notes** 保存可继续编辑的全文，**Export Graphviz** 生成 DOT 文件。

如果有几个学习目标，点击 **Export notes**，把保留 `@needs` 关系的 Markdown 笔记导入 [FieldAtlas](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#route-zh)。在规划页填写时长、选择目标，查看合起来需要多久。

导入上限为 80 张卡片、1 MiB 的 UTF-8 文件、100 万个字符单元。只有点击 **Save locally** 才保存到浏览器。同一来源下的网页共享存储，敏感笔记建议在本地离线使用并自行导出备份。**Forget saved copy** 确认后只清除持久保存的副本，页面中的草稿仍保留。

离线工具箱中的试用页始终使用临时笔记，不读取或改写浏览器中保存的笔记。如果看到「临时笔记」提示，请在关闭或刷新前导出当前草稿。

运行 `node --test test.cjs` 验证排序、解析和导出。

[MIT 许可证](LICENSE)
