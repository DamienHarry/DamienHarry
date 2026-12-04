"use strict";
const get = id => document.getElementById(id);
const key = "source-shelf-notes-v1";
let source = null, notes;
try {
  notes = JSON.parse(localStorage.getItem(key) || "[]");
  if (!Array.isArray(notes) || notes.some(n => !n || ["url","title","body","saved"].some(k=>typeof n[k]!=="string"))) throw Error();
} catch {
  notes = [];
  get("save").disabled = true;
  get("status").textContent = "Stored notes could not be read. Saving is paused to protect the existing copy.";
}
function report(message) { get("status").textContent = message; }
function action(id, callback, eventType="click") {
  get(id).addEventListener(eventType, async event => {
    event.preventDefault();
    try { await callback(); } catch (err) { report(err.message); }
  });
}
function render() {
  const list = get("notes");
  list.replaceChildren();
  const term=get("search").value.toLowerCase();
  for (const n of notes.filter(n=>[n.title,n.url,n.body].join(" ").toLowerCase().includes(term))) {
    const item=document.createElement("li");
    for (const [tag, text] of [["strong",n.title||"Untitled source"],["p",n.body],["small",n.url]]) {
      const el=document.createElement(tag); el.textContent=text; item.append(el);
    }
    list.append(item);
  }
  get("export").disabled = notes.length===0;
}
action("open", async()=>{await window.shelf.open(get("url").value); report("Reader opened.");},"submit");
action("capture",async()=>{
  source=await window.shelf.capture();
  get("source").textContent=(source.title||"Untitled source")+" · "+source.url;
  report("Source attached to this note.");
});
action("save",async()=>{
  const note=await window.shelf.build(source,get("body").value);
  const next=[note,...notes];
  localStorage.setItem(key,JSON.stringify(next)); notes=next; get("body").value="";
  render(); report("Saved on this device.");
});
action("export",async()=>{
  const text=await window.shelf.markdown(notes);
  const url=URL.createObjectURL(new Blob([text],{type:"text/markdown;charset=utf-8"}));
  const a=document.createElement("a"); a.href=url; a.download="source-shelf.md"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
get("search").addEventListener("input",render);
render();
