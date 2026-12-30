# Physics Notebook Atlas

[Open the example](https://damienharry.github.io/DamienHarry/projects/physics-notebook-atlas/) · [中文说明](README.zh-CN.md)

A local physics notebook that turns Markdown-style cards into a layered prerequisite map.

从课堂笔记生成可追溯的物理知识图。内置相干叠加、光程差、双缝条纹和可见度的中文示例。

## Try it

Download `index.html` and open it in a browser. Select a concept to read its formula, source notes and immediate prerequisites or dependents. Add a card headed `# Topic`, then one `@needs Topic` line for each prerequisite and one `@source Reference` line for each source.

Build validates duplicate names, unknown prerequisites and cycles. Save locally persists a valid notebook in this browser. Export notes makes a portable editable copy. Export Graphviz writes a directed graph for rendering with `dot -Tsvg physics-map.dot -o physics-map.svg`. Exported arrows point from a prerequisite to the concept that uses it. Formulas retain the author's text. The 80-card limit keeps the in-browser view usable.

The offline toolbox preview always opens a temporary notebook, even when browser storage is available. It leaves saved notes untouched. If you see the **Temporary notebook** notice, export your draft before closing or refreshing.

## Plan a study session

Select **双缝条纹间距**, then **Export study checklist**. The list includes 相干叠加 and 光程差 before the selected topic. A shared prerequisite appears only once. The Markdown checklist contains card titles only. Check these for sensitive information before sharing.

For several goals at once, use **Export notes** and import that Markdown into [FieldAtlas](https://damienharry.github.io/DamienHarry/demos/fieldatlas/#route). Change durations there and compare the total with a time budget. Choose the notes file so the planner can read the `@needs` declarations.

Each file can be up to 1 MiB of UTF-8 and 1,000,000 characters. Import validates a draft before replacing the current text. Editing clears stale diagrams until you build again. Saving is optional. If the browser copy changed in another tab, export your draft before reloading. **Forget saved copy** removes only this notebook's stored value after confirmation. The open draft stays in the tab. Pages on the same origin share browser storage. For sensitive notes, use a local copy and avoid saving in the browser.

Run `node --test test.cjs` for parser, export and ordering checks including 200 generated graphs.

## License

[MIT](../../LICENSE).
