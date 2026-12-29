// Run this script through Electron. The HTTPS page is a synthetic response
// supplied in memory, and the notebook uses a separate temporary profile.
"use strict";
const {app, BrowserWindow, session} = require("electron");
const assert = require("node:assert/strict");
const {mkdtempSync} = require("node:fs");
const {tmpdir} = require("node:os");
const {join} = require("node:path");
const {once} = require("node:events");
app.setPath("userData", mkdtempSync(join(tmpdir(), "shelf-test-")));
app.disableHardwareAcceleration();

const timeout = setTimeout(() => {
  console.error("Timed out opening the synthetic fixture");
  app.exit(2);
}, 20000);

app.whenReady().then(() => {
  const filter = {urls:["http://*/*","https://*/*"]};
  session.defaultSession.webRequest.onBeforeRequest(filter, (_req, reply) => reply({cancel:true}));
  const reading = session.fromPartition("source-shelf-reading");
  reading.protocol.handle("https", request => {
    if (request.url !== "https://synthetic.invalid/one") return new Response("Unknown fixture",{status:404});
    return new Response("<!doctype html><title>Synthetic handout</title><h1>Waves</h1>",
      {headers:{"Content-Type":"text/html"}});
  });
});

app.once("browser-window-created", async (_event, win) => {
  try {
    await once(win.webContents, "did-finish-load");
    const run = code => win.webContents.executeJavaScript(code);
    const waitFor = expression => run("new Promise((resolve,reject)=>{" +
      "let n=0;const timer=setInterval(()=>{if("+expression+"){clearInterval(timer);resolve(true)}" +
      "else if(++n>200){clearInterval(timer);reject(Error('Expected state not reached'))}},20)})");
    assert.equal(await run('document.querySelector("#mode").textContent'), "Desktop reader");
    assert.equal(await run("typeof window.require"), "undefined");
    await run('window.shelf.open("https://synthetic.invalid/one")');
    const reader = BrowserWindow.getAllWindows().find(w => w !== win);
    assert.ok(reader);
    assert.equal(await reader.webContents.executeJavaScript("typeof window.shelf"), "undefined");
    const captured = await run("window.shelf.capture()");
    assert.equal(captured.title, "Synthetic handout");
    assert.equal(captured.url, "https://synthetic.invalid/one");
    await run('document.querySelector("#capture").click()');
    await waitFor('document.querySelector("#source").textContent.includes("Synthetic handout")');
    await run('document.querySelector("#body").value="My passage"; document.querySelector("#save").click()');
    await waitFor('document.querySelector("#notes input")');
    const rows = await run('JSON.parse(localStorage.getItem("source-shelf-notes-v1"))');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].body, "My passage");
    assert.equal(rows[0].url, captured.url);
    await run('document.querySelector("#notes input").click();document.querySelector("#question").value="What is known?";document.querySelector("#preview").click()');
    await waitFor('!document.querySelector("#downloadMap").disabled');
    const packet = JSON.parse(await run('document.querySelector("#json").textContent'));
    assert.equal(packet.sources[0].text, "My passage");
    assert.doesNotMatch(JSON.stringify(packet), /synthetic.invalid|Synthetic handout/);
    await run('document.querySelector("#example").click()');
    await waitFor('document.querySelectorAll(".quoteItem").length===5');
    assert.equal(await run('document.querySelector(".alternate mark").textContent'), "The control stayed at 15 ms.");
    await run('document.querySelector("#exitExample").click()');
    assert.equal(await run('document.querySelector("#reader").hidden'), false);
    assert.equal(await run('document.querySelector("#downloadMap").disabled'), false);
    assert.deepEqual(await run('JSON.parse(localStorage.getItem("source-shelf-notes-v1"))'), rows);
    assert.equal((await run("window.shelf.capture()")).url, captured.url);
    console.log("PASS",process.versions.electron,"isolated reader, capture, save, private packet, map and sample");
    clearTimeout(timeout);
    app.exit(0);
  } catch (e) {
    console.error(e.message);
    app.exit(1);
  }
});
require("./main.cjs");
