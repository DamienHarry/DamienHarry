# Source Shelf Browser

A Chromium reading window and a local research notebook. Browse to the page you actually used, capture its final address and title, and store your observation beside it. 阅读资料后，把当时打开的页面地址、标题和笔记一起保存，支持检索和 Markdown 导出。

## Start with a local notebook

Open [index.html](index.html) from an extracted checkout with `style.css`,
`renderer.js` and `shelf.js` beside it. Type an HTTPS address, title and
observation. The browser-only page never opens the address. Browser storage
for local files varies, so save a JSON backup before moving the folder.
The desktop reader below supports capturing a page after navigation.

### Review only the passages you select

1. Tick 1–12 notes. Selection order sets the IDs, even when a search hides a note.
2. Enter a question and choose [Deep Brain Research](https://github.com/DamienHarry/deep-brain-research)
   or [Duet Evidence](https://github.com/DamienHarry/duet-evidence).
3. **Preview JSON** shows the full file before download. Revising the question,
   format or selection invalidates it. The packet contains the question and
   selected bodies with generated IDs and generic titles where needed.
   Addresses, saved titles and timestamps stay out unless you typed them
   into the note or question. This does not remove sensitive text in a passage.

No model calls are made by the notebook. Inspect your file and use only
material you have the right to share. A personal observation is not a verified
quotation. Keep your full source notes separately for attribution.

### Move a notebook without replacing it

Open **Export and restore**. Markdown and JSON backup both cover all notes.
Markdown can omit the URL query and fragment, which may also remove useful
anchors. Backups always preserve the full address. Keep them private.

A backup import shows new and duplicate counts before a merge. Exact matches
use the timestamp, address, title and body. Existing notes stay in place.
Invalid notes, unexpected local changes and failed storage writes do not
replace the stored notebook. Limits are 5,000 notes, 20,000 characters per
note and 8 MiB per backup. Browser storage may fill earlier.

## Run the desktop reader

Use Node.js 22.12+ and npm on a desktop with a graphical session. Run these commands from the project folder.

```sh
npm ci
npm test
npm start
```

Enter an HTTPS address and select **Open reader**. Follow a link in the reading window. In the notebook choose **Use the open page**, write a note and save. Capturing the source explicitly keeps that citation attached if you navigate elsewhere before finishing the note. Search works across titles, URLs and note bodies. Export Markdown to move the text to another editor.

The reader uses Electron's Chromium runtime. It keeps each reading session in memory and has no notebook preload. Website navigation, device permissions, pop-ups and downloads are constrained in the reader. Notes stay in the notebook's local storage for this installation. Clearing application data removes them. Export before moving devices.

Electron downloads its runtime on first use. `npm test` runs the storage, URL,
packet and Markdown tests using Node alone. `npm run smoke` also opens the
desktop runtime with a separate temporary notebook and an in-memory HTTPS
fixture. On a headless Linux test machine, use
`node_modules/.bin/electron --headless --ozone-platform=headless --disable-gpu smoke.cjs`.
The fixture checks that the reading window lacks the notebook bridge and that
an attached source survives saving. Desktop compatibility also depends on the Electron build for your OS. [Electron](https://www.electronjs.org/).

## License

[MIT](../../LICENSE).
