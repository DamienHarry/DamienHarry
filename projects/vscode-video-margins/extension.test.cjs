const test=require("node:test"),assert=require("node:assert/strict");
const {stamp,vtt,markdown,validNote}=require("./extension.cjs");
test("sort, merge same timestamp, escape markup, clip final cue",()=>{
 const notes=[{ms:4000,text:"end"},{ms:1234,text:"<left>"},{ms:1234,text:"right"}];
 const out=vtt(notes,5000);assert.match(out,/00:00:01.234 --> 00:00:04.000/);
 assert.match(out,/&lt;left&gt;\nright/);assert.match(out,/00:00:05.000/);
 assert.equal(stamp(3600000),"01:00:00.000");assert.match(markdown("lab.mp4",notes),/00:00:01.234/);
});
test("reject invalid notes",()=>{assert.throws(()=>validNote(-1,"x"));assert.throws(()=>validNote(0," "));assert.deepEqual(validNote(20," a "),{ms:20,text:"a"});});
