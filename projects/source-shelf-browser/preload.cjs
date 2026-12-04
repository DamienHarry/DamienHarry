"use strict";
const {contextBridge, ipcRenderer} = require("electron");
contextBridge.exposeInMainWorld("shelf", {
  open: url => ipcRenderer.invoke("source:open", url),
  capture: () => ipcRenderer.invoke("source:capture"),
  build: (source, text) => ipcRenderer.invoke("notes:build", source, text),
  markdown: notes => ipcRenderer.invoke("notes:markdown", notes)
});
