# Physics Notebook Atlas

A local physics notebook that turns Markdown-style cards into a layered prerequisite map.

从课堂笔记生成可追溯的物理知识图。内置相干叠加、光程差、双缝条纹和可见度的中文示例。

## Try it

Download `index.html` and open it in a browser. Select a concept to read its formula, source notes and immediate prerequisites or dependents. Add a card headed `# Topic`, then one `@needs Topic` line for each prerequisite and one `@source Reference` line for each source.

Build validates duplicate names, unknown prerequisites and cycles. Save locally persists a valid notebook in this browser. Export notes makes a portable editable copy. Export Graphviz writes a directed graph for rendering with `dot -Tsvg physics-map.dot -o physics-map.svg`. Exported arrows point from a prerequisite to the concept that uses it. Formulas retain the author's text. The 80-card limit keeps the in-browser view usable.

## License

[MIT](../../LICENSE).
