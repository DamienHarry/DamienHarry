"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { stamp, vtt, markdown, validNote, prepareMerge, encode, MAX_BYTES } = require("./notes.cjs");

function bindPanel(vscode, context, panel, media, key) {
  const view = panel.webview;
  let notes = context.workspaceState.get(key, []);
  let queue = Promise.resolve(), closed = false;
  const post = async data => closed ? false : view.postMessage(data);
  const send = () => post({kind:"notes",notes});
  const status = message => post({kind:"done",message});
  panel.onDidDispose(() => { closed = true; });

  async function save(next) {
    if (closed) return;
    const current = context.workspaceState.get(key,[]);
    if (JSON.stringify(current) !== JSON.stringify(notes)) {
      notes = current;
      await send();
      throw Error("Notes changed in another window. Review the refreshed list and retry.");
    }
    await context.workspaceState.update(key,next);
    notes = next;
    await send();
  }

  async function merge(endMs) {
    const files = await vscode.window.showOpenDialog({
      canSelectMany:false, openLabel:"Preview notes", filters:{"Video Margins backup":["json"]}
    });
    if (closed || !files?.length) return status("Import cancelled.");
    const file = files[0];
    const stat = await vscode.workspace.fs.stat(file);
    if (stat.type !== vscode.FileType.File || stat.size > MAX_BYTES) {
      throw Error("Choose a regular notes backup up to 4 MiB.");
    }
    const plan = prepareMerge(notes, await vscode.workspace.fs.readFile(file), endMs);
    if (closed) return;
    if (!plan.added) return status("All "+plan.present+" notes already present. No changes.");
    const durationText = plan.sourceDuration === plan.targetDuration ?
      "Recorded duration matches this video." :
      "Different lengths. Backup "+stamp(plan.sourceDuration)+", current video "+stamp(plan.targetDuration)+".";
    const action = "Merge notes";
    const answer = await vscode.window.showInformationMessage(
      "Import "+plan.added+" notes and skip "+plan.present+" already present?",
      {modal:true,detail:durationText+" Check that both clips share a timeline. Existing notes will be kept. Times will not be scaled."},
      action);
    if (closed || answer !== action) return status("Import cancelled.");
    await save(plan.notes);
    return status("Imported "+plan.added+" notes. Skipped "+plan.present+" already present.");
  }

  async function receive(msg) {
    if (closed || !msg || typeof msg !== "object") return;
    if (msg.kind === "ready") return send();
    if (msg.kind === "add") {
      const next = [...notes, validNote(msg.ms,msg.text)].sort((a,b) => a.ms - b.ms);
      // The new list must still fit in a complete, portable backup.
      encode(next,msg.endMs);
      await save(next);
      return post({kind:"saved"});
    }
    if (msg.kind === "import") return merge(msg.endMs);
    if (msg.kind !== "export" || !["md","vtt","json"].includes(msg.format)) return;
    const name = path.basename(media.path), ext = msg.format;
    const bytes = ext === "json" ? encode(notes,msg.endMs)
      : Buffer.from(ext === "md" ? markdown(name,notes)
        : vtt(notes,Number.isSafeInteger(msg.endMs) && msg.endMs>0 ? msg.endMs : undefined),"utf8");
    const dest = await vscode.window.showSaveDialog({
      defaultUri:vscode.Uri.joinPath(media,"..",name+".notes."+ext),
      filters:{"Video notes":[ext]}
    });
    if (closed || !dest) return status("Export cancelled.");
    if (dest.toString() === media.toString() || !dest.path.toLowerCase().endsWith("."+ext)) {
      throw Error("Choose a separate ."+ext+" output file.");
    }
    await vscode.workspace.fs.writeFile(dest,bytes);
    return status("Saved "+ext.toUpperCase()+" notes.");
  }

  // Serialize file pickers and storage writes, including unsuccessful operations.
  view.onDidReceiveMessage(msg => {
    queue = queue.then(() => receive(msg)).catch(err => {
      const message = err instanceof Error && !err.code ? err.message : "Could not read or save notes.";
      return post({kind:"failure",message}).catch(() => false);
    });
    return queue;
  });
}

function activate(context) {
  const vscode = require("vscode"), panels = new Map();
  context.subscriptions.push(vscode.commands.registerCommand("videoMargins.open", async () => {
    const files = await vscode.window.showOpenDialog({canSelectMany:false,filters:{Video:["mp4","webm","ogv"]}});
    if (!files?.length) return;
    const media = files[0], key = "videoMargins.v1."+media.toString();
    if (panels.has(key)) {panels.get(key).reveal();return;}
    const panel = vscode.window.createWebviewPanel("videoMargins","Video Margins · "+path.basename(media.path),
      vscode.ViewColumn.Active,{enableScripts:true,retainContextWhenHidden:true,
                                localResourceRoots:[vscode.Uri.joinPath(media,"..")]});
    panels.set(key,panel);
    panel.onDidDispose(() => panels.delete(key));
    bindPanel(vscode,context,panel,media,key);

    const view = panel.webview;
    const attrs = {nonce:crypto.randomBytes(18).toString("base64"),
                   media:view.asWebviewUri(media).toString(), source:view.cspSource};
    const escape = s => String(s).replace(/&/g,"&amp;").replace(/"/g,"&quot;")
                                .replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const html = fs.readFileSync(path.join(context.extensionPath,"panel.html"),"utf8");
    view.html = html.replace(/\{\{(nonce|media|source)\}\}/g, (_,key) => escape(attrs[key]));
  }));
}

module.exports = {activate, bindPanel, stamp, validNote, vtt, markdown};
