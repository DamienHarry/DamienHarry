"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { bindPanel } = require("./extension.cjs");
const { validNote, encode, decode, prepareMerge, MAX_BYTES, markdown, vtt } = require("./notes.cjs");

const first = {ms:150,text:"First 🌲"};
const second = {ms:240,text:"第二行\nThird"};
const backup = encode([second,first,first],1000);

test("a portable backup has only the timeline and text, no other object fields", () => {
  const input = [{...second,file:"private.webm"}, {...first,uri:"example:private"}];
  const data = encode(input,1250);
  assert.deepEqual(JSON.parse(data),["video-margins/1",1250,[[150,first.text],[240,second.text]]]);
  assert.deepEqual(decode(data),{durationMs:1250,notes:[first,second]});
  assert.deepEqual(validNote(0,"  A\r\nB  "),{ms:0,text:"A\nB"});
  assert.equal(input[0].ms,240);
});

test("repeated imports retain meaningful duplicate notes and add only missing occurrences", () => {
  const partial = prepareMerge([first],backup,800);
  assert.equal(partial.added,2);
  assert.equal(partial.present,1);
  assert.equal(partial.sourceDuration,1000);
  assert.equal(partial.targetDuration,800);
  assert.deepEqual(partial.notes,[first,first,second]);
  const again = prepareMerge(partial.notes,backup,800);
  assert.equal(again.added,0);
  assert.equal(again.present,3);
  assert.deepEqual(again.notes,partial.notes);
  const withAnother = prepareMerge([first,first,first],backup,1000);
  assert.equal(withAnother.notes.length,4);
  assert.equal(withAnother.added,1);
});

test("an out-of-range or corrupt record rejects the whole merge", () => {
  const original = [first];
  assert.throws(() => prepareMerge(original,backup,240),/outside/);
  assert.deepEqual(original,[first]);
  for (const item of [
    ["other",100,[]], ["video-margins/1",0,[]], ["video-margins/1",100,[[100,"x"]]],
    ["video-margins/1",100,[[1,"x"],[-1,"y"]]], ["video-margins/1",100,[[1,""]]],
    ["video-margins/1",100,[[1,"raw","path"]]], ["video-margins/1",100,[["0","x"]]]
  ]) assert.throws(() => decode(Buffer.from(JSON.stringify(item))));
  for (const data of [Buffer.from("bad"), Buffer.from([0xff]), Buffer.alloc(MAX_BYTES+1)]) {
    assert.throws(() => decode(data));
  }
  assert.throws(() => validNote(0,"a\0b"));
  assert.throws(() => validNote(0,"\ud800"));
  assert.throws(() => encode(Array(5001).fill(first),1000));
});

test("200 deterministic multiset merges preserve current notes and are idempotent", () => {
  let seed = 1709;
  const draw = n => (seed=(Math.imul(1664525,seed)+1013904223)>>>0)%n;
  const make = () => Array.from({length:draw(24)},() => ({ms:draw(4),text:String(draw(5))}));
  const counts = list => {
    const map = new Map();
    for (const n of list) {
      const k = n.ms + ":" + n.text;
      map.set(k, (map.get(k) || 0) + 1);
    }
    return map;
  };
  for (let i=0;i<200;i++) {
    const a = make(), b = make(), data = encode(b,20);
    const m = prepareMerge(a,data,20), seen = counts(m.notes), ca = counts(a), cb = counts(b);
    for (const k of new Set([...ca.keys(),...cb.keys()])) {
      assert.equal(seen.get(k),Math.max(ca.get(k)||0,cb.get(k)||0));
    }
    assert.equal(m.added+m.present,b.length);
    assert.equal(prepareMerge(m.notes,data,20).added,0);
    assert.deepEqual(m.notes.map(n=>n.ms),m.notes.map(n=>n.ms).sort((x,y)=>x-y));
  }
});

test("exports keep note content literal and remove blank VTT separator lines", () => {
  const note = {ms:2,text:"![x](example)\n~~~\n\n \n<b>text</b>"};
  const doc = markdown("<lecture>.mp4",[note]);
  assert.ok(doc.includes("~~~~text\n"+note.text+"\n~~~~"));
  assert.ok(doc.startsWith("# \\<lecture\\>\\.mp4"));
  assert.ok(vtt([note],1000).includes("~~~\n&lt;b&gt;text&lt;/b&gt;"));
});

function fixture() {
  const app = {notes:[first], writes:0, events:[], dialogs:[], bytes:backup, accepts:false};
  const media = {path:"/local/recording.webm",toString:()=>"file:/local/recording.webm"};
  const panel = {
    onDidDispose(fn){app.dispose=fn;},
    webview:{
      onDidReceiveMessage(fn){app.send=fn;},
      async postMessage(e){app.events.push(e);return true;}
    }
  };
  const context = {workspaceState:{
    get(){return app.notes;},
    async update(_,notes){
      if (app.failed) throw Error("Storage unavailable");
      app.writes++;
      app.notes=notes;
    }
  }};
  const vscode = {
    FileType:{File:1},
    Uri:{joinPath:()=>({})},
    window:{
      async showOpenDialog(){return [{}];},
      async showSaveDialog(){return app.dest;},
      async showInformationMessage(text,options,action) {
        app.dialogs.push({text,options});
        return app.accepts ? action : undefined;
      }
    },
    workspace:{fs:{
      async stat(){return {type:1,size:app.bytes.length};},
      async readFile(){return app.bytes;},
      async writeFile(dest,bytes){app.saved=bytes;}
    }}
  };
  bindPanel(vscode,context,panel,media,"clip");
  return app;
}

test("preview requires confirmation, shows duration differences and skips a second import", async () => {
  const app=fixture(), message={kind:"import",endMs:800};
  await app.send(message);
  assert.equal(app.writes,0);
  assert.equal(app.dialogs[0].options.modal,true);
  assert.match(app.dialogs[0].options.detail,/Different lengths/);
  app.accepts=true;
  await Promise.all([app.send(message),app.send(message)]);
  assert.equal(app.writes,1);
  assert.equal(app.dialogs.length,2);
  assert.deepEqual(app.notes,[first,first,second]);
  assert.equal(app.events.at(-1).kind,"done");
});

test("failed or stale storage never replaces the newer list, and the queue recovers", async () => {
  const app=fixture(), add={kind:"add",...second,endMs:500};
  app.failed=true;
  await app.send(add);
  assert.deepEqual(app.notes,[first]);
  assert.equal(app.events.at(-1).kind,"failure");
  app.failed=false;
  app.notes=[second];
  await app.send(add);
  assert.equal(app.writes,0);
  assert.match(app.events.at(-1).message,/another window/);
  await app.send({...add,...first});
  assert.equal(app.writes,1);
  assert.deepEqual(app.notes,[first,second]);
  app.dispose();
  await app.send(add);
  assert.equal(app.writes,1);
});

test("the export picker cannot write over the recording", async () => {
  const app=fixture();
  app.dest={path:"/local/recording.webm",toString:()=>"file:/local/recording.webm"};
  const message={kind:"export",format:"json",endMs:1000};
  await app.send(message);
  assert.equal(app.saved,undefined);
  assert.equal(app.events.at(-1).kind,"failure");
  app.dest={path:"/local/backup.json",toString:()=>"file:/local/backup.json"};
  await app.send(message);
  assert.deepEqual(decode(app.saved).notes,[first]);
});
