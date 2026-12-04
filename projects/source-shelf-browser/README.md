# Source Shelf Browser

A Chromium reading window and a local research notebook. Browse to the page you actually used, capture its final address and title, and store your observation beside it. 阅读资料后，把当时打开的页面地址、标题和笔记一起保存，支持检索和 Markdown 导出。

## Run locally

Install Node.js and npm on a desktop with a graphical session. In this folder run:

```sh
npm install
npm test
npm start
```

Enter an HTTPS address and select **Open reader**. Follow a link in the reading window. In the notebook choose **Use the open page**, write a note and save. Capturing the source explicitly keeps that citation attached if you navigate elsewhere before finishing the note. Search works across titles, URLs and note bodies. Export Markdown to move the text to another editor.

The reader uses Electron's Chromium runtime. It keeps each reading session in memory and has no notebook preload. Website navigation, device permissions, pop-ups and downloads are constrained in the reader. Notes stay in the notebook's local storage for this installation. Clearing application data removes them. Export before moving devices.

The unit tests check URL validation, source anchoring, multiline export and empty-note handling. Desktop compatibility also depends on the Electron build for your OS. [Electron](https://www.electronjs.org/).

## License

[MIT](../../LICENSE).
