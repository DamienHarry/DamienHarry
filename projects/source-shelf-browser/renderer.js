"use strict";
const get = id => document.getElementById(id);
const key = "source-shelf-notes-v1";
const kit = window.ShelfKit;
const desktop = !!window.shelf;
let source = null, notes = [], original = null, paused = false, saving = false;
let limit = 50, pending = null, readTicket = 0, packet = "";
const selected = new Set();

function report(message) { get("status").textContent = message; }
function pause() {
  paused = true;
  get("save").disabled = get("restore").disabled = get("confirm").disabled = true;
  report("Stored notes changed or could not be read. Editing is paused to protect them. Reopen this notebook.");
}
try {
  original = localStorage.getItem(key);
  notes = kit.notebook(JSON.parse(original === null ? "[]" : original));
} catch { pause(); }
window.addEventListener("storage", e => { if (e.key === key || e.key === null) pause(); });
if (desktop) {
  get("manual").hidden = true;
  get("capture").hidden = get("reader").hidden = false;
  get("source").textContent = "Attach the open page before saving. An attached address stays fixed until you capture again.";
  get("mode").textContent = "Desktop reader";
}

function action(id, callback, eventType="click") {
  get(id).addEventListener(eventType, async event => {
    event.preventDefault();
    try { await callback(); } catch (err) { report(err.message); }
  });
}

function closeMerge() {
  readTicket++;
  pending = null;
  get("merge").hidden = true;
  get("summary").textContent = "";
}

function persist(next) {
  if (paused || localStorage.getItem(key) !== original) { pause(); return false; }
  kit.backup(next);
  const encoded = JSON.stringify(next);
  try { localStorage.setItem(key, encoded); }
  catch { throw Error("Could not save this change. Your current notes were kept. Check storage space."); }
  original = encoded;
  notes = next;
  closeMerge();
  return true;
}

function invalidate() {
  packet = "";
  get("packet").hidden = true;
  get("json").textContent = "";
}

function selection() {
  invalidate();
  get("selected").textContent = selected.size + " of 12 selected";
  get("preview").disabled = get("deselect").disabled = selected.size === 0;
  const list = get("selection");
  list.replaceChildren();
  for (const n of selected) {
    const item = document.createElement("li");
    item.textContent = (n.title || "Untitled source") + " · " + n.body.slice(0,80) + (n.body.length > 80 ? "…" : "");
    list.append(item);
  }
}

function render() {
  const list = get("notes");
  list.replaceChildren();
  const term=get("search").value.normalize("NFKC").trim().toLowerCase();
  const matches=notes.filter(n=>[n.title,n.url,n.body].join(" ").normalize("NFKC").toLowerCase().includes(term));
  get("count").textContent = matches.length + " of " + notes.length + " notes";
  for (const n of matches.slice(0,limit)) {
    const item=document.createElement("li");
    const label=document.createElement("label"), check=document.createElement("input");
    check.type="checkbox"; check.checked=selected.has(n);
    check.addEventListener("change", () => {
      if (check.checked && selected.size >= 12) {
        check.checked=false; report("Choose up to 12 notes per packet."); return;
      }
      if (check.checked) selected.add(n); else selected.delete(n);
      selection();
    });
    label.append(check, n.title || "Untitled source");
    item.append(label);
    for (const [tag,text] of [["p",n.body],["small",n.saved.slice(0,10)+" · "+n.url]]) {
      const el=document.createElement(tag); el.textContent=text; item.append(el);
    }
    list.append(item);
  }
  if (!matches.length) {
    const empty = document.createElement("li");
    empty.textContent = notes.length ? "No notes match this search." : "Save a note here or restore a backup below.";
    list.append(empty);
  }
  get("more").hidden = matches.length <= limit;
  get("export").disabled = get("backup").disabled = notes.length === 0;
}

function download(text, filename, type="application/json") {
  const url=URL.createObjectURL(new Blob([text],{type:type+";charset=utf-8"}));
  const a=document.createElement("a");
  a.href=url; a.download=filename; document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

action("open", async()=>{
  if (!desktop) { get("title").focus(); return; }
  await window.shelf.open(get("url").value); report("Reader opened. Attach the page when ready.");
},"submit");
action("capture",async()=>{
  source=await window.shelf.capture();
  get("source").textContent=(source.title||"Untitled source")+" · "+source.url;
  report("Source attached to this note.");
});
action("save",async()=>{
  if (paused || saving) return;
  const text=get("body").value;
  saving=true;
  try {
    const note=desktop ? await window.shelf.build(source,text)
      : kit.makeNote({url:get("url").value,title:get("title").value}, text);
    if (!persist([note,...notes])) return;
    if (get("body").value===text) get("body").value="";
    get("search").value="";
    limit=50;
    render(); report("Saved on this device.");
  } finally { saving=false; }
});
action("export",()=>download(kit.markdown(notes,get("omit").checked),"source-shelf.md","text/markdown"));
action("backup",()=>download(kit.backup(notes),"source-shelf.backup.json"));
action("restore",async()=>{
  const file=get("restore").files[0];
  get("restore").value="";
  closeMerge();
  if (!file || paused) return;
  const ticket=readTicket;
  if (file.size > kit.MAX_BYTES) throw Error("Use a JSON backup up to 8 MiB.");
  let text;
  try { text=new TextDecoder("utf-8",{fatal:true}).decode(await file.arrayBuffer()); }
  catch { if (ticket===readTicket) report("Could not read this UTF-8 backup."); return; }
  if (ticket!==readTicket || paused) return;
  pending=kit.mergePreview(notes,text);
  get("summary").textContent=pending.added+" new · "+pending.skipped+" duplicates skipped. Current notes will be kept.";
  get("merge").hidden=false;
  get("confirm").disabled=!pending.added;
  report("Backup checked. No changes yet.");
},"change");
action("confirm",()=>{
  if (!pending || paused || !pending.added) return;
  const {added,notes:next}=pending;
  if (!persist(next)) return;
  selected.clear(); selection(); get("search").value=""; limit=50; render();
  report("Merged "+added+" new notes.");
});
action("cancel",()=>{closeMerge(); report("No changes made.");});
action("deselect",()=>{selected.clear(); selection(); render();});
action("more",()=>{limit+=50;render();});
action("preview",()=>{
  packet=kit.evidence([...selected],get("question").value,get("format").value);
  get("json").textContent=packet;
  get("packet").hidden=false;
  report("Review the exact file below before downloading.");
});
action("download",()=>{ if (packet) download(packet,get("format").value+"-packet.json"); });
get("question").addEventListener("input",invalidate);
get("format").addEventListener("change",invalidate);
get("search").addEventListener("input",()=>{limit=50;render();});
render();
selection();
