"use strict";
const {app, BrowserWindow, ipcMain, session} = require("electron");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {sourceURL, makeNote, markdown} = require("./shelf.cjs");
const localFile = path.join(__dirname, "index.html");
const localURL = pathToFileURL(localFile).href;
let notebook, reader;
let lastLoaded = null;

function openReader() {
  if (reader && !reader.isDestroyed()) return reader;
  const readingSession = session.fromPartition("source-shelf-reading");
  readingSession.setPermissionRequestHandler((_wc, _p, respond) => respond(false));
  readingSession.setPermissionCheckHandler(() => false);
  readingSession.on("will-download", event => event.preventDefault());
  reader = new BrowserWindow({width:1000, height:760, title:"Source Shelf · Reading",
    webPreferences:{session:readingSession, sandbox:true, contextIsolation:true, nodeIntegration:false,
      webviewTag:false, disableDialogs:true}});
  const wc = reader.webContents;
  wc.setWindowOpenHandler(() => ({action:"deny"}));
  const guard = (event, url) => {
    try { sourceURL(typeof url === "string" ? url : event.url); } catch { event.preventDefault(); }
  };
  wc.on("will-navigate", guard);
  wc.on("will-redirect", guard);
  wc.on("did-start-navigation", (_e, _url, inPlace, isMain) => {
    if (isMain && !inPlace) lastLoaded = null;
  });
  wc.on("did-finish-load", () => {
    try { lastLoaded = sourceURL(wc.getURL()); } catch { lastLoaded = null; }
  });
  wc.on("did-navigate-in-page", (_e, url, main) => {
    if (main && lastLoaded) { try { lastLoaded = sourceURL(url); } catch { lastLoaded = null; } }
  });
  reader.on("closed", () => { reader = null; lastLoaded = null; });
  return reader;
}

function guarded(channel, callback) {
  ipcMain.handle(channel, (event, ...args) => {
    if (!notebook || event.sender !== notebook.webContents ||
        event.senderFrame !== notebook.webContents.mainFrame || event.senderFrame.url !== localURL) {
      throw Error("This action belongs to the notebook window.");
    }
    return callback(...args);
  });
}

function openNotebook() {
  notebook = new BrowserWindow({width:820, height:800, title:"Source Shelf",
    webPreferences:{sandbox:true, contextIsolation:true, nodeIntegration:false,
      preload:path.join(__dirname,"preload.cjs")}});
  notebook.webContents.setWindowOpenHandler(() => ({action:"deny"}));
  notebook.webContents.on("will-navigate", e => e.preventDefault());
  notebook.on("closed", () => { notebook = null; if (reader) reader.close(); });
  notebook.loadFile(localFile);
}

app.whenReady().then(() => {
  guarded("source:open", async raw => {
    const url = sourceURL(raw), window = openReader();
    lastLoaded = null;
    await window.loadURL(url);
    window.show();
  });
  guarded("source:capture", () => {
    if (!reader || !lastLoaded || reader.webContents.isLoadingMainFrame() ||
        sourceURL(reader.webContents.getURL()) !== lastLoaded) {
      throw Error("Open a source and wait for it to finish loading.");
    }
    return {url:lastLoaded,title:reader.webContents.getTitle()};
  });
  guarded("notes:build", (source, body) => makeNote(source, body));
  guarded("notes:markdown", notes => {
    if (!Array.isArray(notes)) throw Error("Invalid notebook.");
    return markdown(notes.map(n => makeNote(n, n.body, new Date(n.saved))));
  });
  openNotebook();
  app.on("activate", () => { if (!notebook) openNotebook(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
