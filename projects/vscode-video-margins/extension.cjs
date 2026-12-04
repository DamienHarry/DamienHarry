"use strict";
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");

function stamp(ms) {
  const pad=n=>String(n).padStart(2,"0");
  return pad(Math.floor(ms/3600000))+":"+pad(Math.floor(ms/60000)%60)+":"+pad(Math.floor(ms/1000)%60)+"."+String(ms%1000).padStart(3,"0");
}
function validNote(ms,text) {
  if(!Number.isSafeInteger(ms) || ms<0 || ms>604800000 || typeof text!=="string" || !text.trim() || text.length>5000)
    throw Error("Use a note of 1–5,000 characters and a valid playback time.");
  return {ms,text:text.trim()};
}
function vtt(notes,endMs) {
  const groups=new Map();
  for(const n of [...notes].sort((a,b)=>a.ms-b.ms)){
    if(!groups.has(n.ms))groups.set(n.ms,[]);
    groups.get(n.ms).push(n.text);
  }
  const cues=[...groups];const blocks=["WEBVTT"];
  for(const [i,[start,lines]] of cues.entries()){
    const end=Math.min(start+3000,cues[i+1]?.[0]??Infinity,Number.isFinite(endMs)?endMs:Infinity);
    if(end<=start)continue;
    const safe=lines.map(s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/\r\n?/g,"\n").replace(/\n[ \t]*\n+/g,"\n"));
    blocks.push(stamp(start)+" --> "+stamp(end)+"\n"+safe.join("\n"));
  }
  return blocks.join("\n\n")+"\n";
}
function markdown(name,notes){
  return "# "+name.replace(/[\r\n]/g," ")+"\n\n"+[...notes].sort((a,b)=>a.ms-b.ms).map(n=>"- "+stamp(n.ms)+"  "+n.text.replace(/\r?\n/g,"\n  ")).join("\n")+"\n";
}
function activate(context) {
  const vscode=require("vscode"), panels=new Map();
  context.subscriptions.push(vscode.commands.registerCommand("videoMargins.open",async()=>{
    const files=await vscode.window.showOpenDialog({canSelectMany:false,filters:{Video:["mp4","webm","ogv"]}});
    if(!files?.length)return;
    const media=files[0],key="videoMargins.v1."+media.toString();
    if(panels.has(key)){panels.get(key).reveal();return;}
    const panel=vscode.window.createWebviewPanel("videoMargins","Video Margins · "+path.basename(media.path),vscode.ViewColumn.Active,
      {enableScripts:true,retainContextWhenHidden:true,localResourceRoots:[vscode.Uri.joinPath(media,"..")]});
    panels.set(key,panel);panel.onDidDispose(()=>panels.delete(key));
    const view=panel.webview, nonce=crypto.randomBytes(18).toString("base64");
    const esc=s=>String(s).replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    let notes=context.workspaceState.get(key,[]), queue=Promise.resolve();
    const send=()=>view.postMessage({kind:"notes",notes});
    view.onDidReceiveMessage(msg=>{
      queue=queue.then(async()=>{
        if(!msg || typeof msg!=="object")return;
        if(msg.kind==="ready"){await send();return;}
        if(msg.kind==="add"){
          const next=[...notes,validNote(msg.ms,msg.text)].sort((a,b)=>a.ms-b.ms);
          await context.workspaceState.update(key,next);notes=next;await send();await view.postMessage({kind:"saved"});return;
        }
        if(msg.kind==="export" && ["md","vtt"].includes(msg.format)){
          const name=path.basename(media.path), ext=msg.format;
          const dest=await vscode.window.showSaveDialog({defaultUri:vscode.Uri.joinPath(media,"..",name+".notes."+ext)});
          if(!dest)return;
          const text=ext==="md"?markdown(name,notes):vtt(notes,Number.isSafeInteger(msg.endMs)&&msg.endMs>0?msg.endMs:undefined);
          await vscode.workspace.fs.writeFile(dest,Buffer.from(text,"utf8"));
        }
      }).catch(err=>{void view.postMessage({kind:"failure",message:err.message});});
    });
    const template=fs.readFileSync(path.join(context.extensionPath,"panel.html"),"utf8");
    view.html=template.replaceAll("{{nonce}}",esc(nonce)).replaceAll("{{media}}",esc(view.asWebviewUri(media).toString())).replaceAll("{{source}}",esc(view.cspSource));
  }));
}
module.exports={activate,stamp,validNote,vtt,markdown};
