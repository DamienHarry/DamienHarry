# Excel reader and third-party notices

The standalone HTML and CLI contain the same XML parser. The reviewed bundle is [vendor/xml.js](vendor/xml.js). It contains both complete notices at the top, including the upstream SAX credits. Keep them when redistributing the page. The repository's MIT license applies to the RowTrail code.

- [saxes 6.0.0](https://github.com/lddubeau/saxes) provides the published CommonJS parser. Keep its [ISC license and historical notices](vendor/saxes-LICENSE.txt).
- [xmlchars 2.2.0](https://github.com/lddubeau/xmlchars) provides character helpers for XML 1.0, XML 1.1 and XML namespaces. Keep its [MIT license](vendor/xmlchars-LICENSE.txt).

The saxes notice is from [its release commit](https://github.com/lddubeau/saxes/blob/211fa0ebec9b628affc09219199639887174bfc3/LICENSE). The xmlchars notice is from the npm package. The [packaging script](tools/vendor-xml.cjs) checks the SHA-256 of each input, normalizes line endings, strips source map references and trailing spaces, and wraps the four published JavaScript files in a local module registry. The application does not download scripts.

## Reproduce the optional vendor step

Ordinary build and test commands use the reviewed copy. If auditing the bundle, start in the project root, choose a new temporary directory and use npm to retrieve those exact published versions there.

```sh
npm install --prefix /path/to/empty-folder --no-save --ignore-scripts --no-audit --no-fund saxes@6.0.0 xmlchars@2.2.0
node tools/vendor-xml.cjs /path/to/empty-folder/node_modules
node build.cjs --check
git diff --exit-code -- vendor/xml.js
```

Expected bundle SHA-256 with LF line endings is `2d0c5f8d6e34e054f7a9edfaaea1804b5ad3529c0d417fef173a040aaed9048e`. The [page builder](build.cjs) checks it.

## What RowTrail reads

The [ZIP reader](src/archive.js) and [SpreadsheetML importer](src/workbook.js) are local implementations. The archive reader uses built-in raw DEFLATE support in current browsers and Node. It reads the directory, checks local offsets and CRCs of consumed entries, and extracts only the requested workbook metadata, shared string table and worksheets in memory. It never writes archive paths to disk. This is a limited table importer, not a complete Excel validator.

The importer requires a normal, unencrypted `.xlsx` package with UTF-8 XML, common workbook paths and transitional SpreadsheetML. It reads shared and inline strings, plain numeric values, Boolean values and date strings. It does not apply style formats, read drawings, execute formulas or follow external links. Hidden rows and columns participate in comparisons. If a formula's saved result is used, the user must opt in. A saved result cannot prove that a workbook was recalculated. Use the [comparison guide](README.md#compare-excel-sheets) for the remaining limits.

The bundled [sample workbook](examples/inventory.xlsx) was created from the two synthetic CSV files. To regenerate it, run [tools/inventory.py](tools/inventory.py) with Python and XlsxWriter 3.2.9. The [booking workbook](examples/merge/studio.xlsx) is also synthetic. Rebuild it with [tools/studio.py](tools/studio.py) from the three CSVs in that folder. XlsxWriter is a development-only tool. The app exports fresh, text-only workbooks via [its own writer](src/text-book.js). Neither XlsxWriter nor Excel is required to open the demo.

## 中文

单文件网页和命令行都内含 saxes 6.0.0 及 xmlchars 2.2.0。请在再分发时保留上表所列的完整版权和许可声明。日常使用和运行测试不需要联网，也不需要安装 npm 包。只有重新生成第三方代码副本时才需要上面的安装步骤。工作簿读取范围及限制见[中文指南](README.zh-CN.md)。
