"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {join}=require("node:path");
const {gunzipSync,gzipSync,inflateRawSync}=require("node:zlib");
const core=require("./src/core.js");
const reader=require("./src/inputs.js");
const run=require("./silhouette.cjs");
const path=name=>join(__dirname,"examples",name);
const data=name=>fs.readFileSync(path(name));
const zip=path("two-runs.zip"),har=path("demo.har"),base=path("baseline.json");
const example=core.decode(data("demo.har"));
const inflate=(bytes,format,size)=>(format==="gzip"?gunzipSync:inflateRawSync)(bytes,{maxOutputLength:size||1});
const inspect=(bytes,extension=".zip",options={})=>
  reader.index(reader.fromBlob(new Blob([bytes])),{extension,inflate,...options});
async function load(bytes,extension,options){
  const tracks=await inspect(bytes,extension,options);
  return tracks[0].load();
}
const content=async (...args)=>(await run(args)).text;

test("a two-run trace reproduces the plain comparison, including full timing budgets",async()=>{
  const args=[zip,"--track","2","--baseline",zip,"--baseline-track","1"];
  const expected=await content(har,"--baseline",base);
  assert.equal(await content(...args),expected);
  assert.equal((await run([...args,"--max-span-increase","429"])).exit,1);
  assert.equal((await run([...args,"--max-wait-increase","230","--strict"])).exit,0);
  assert.equal(await content(zip,"--track","1"),await content(base));
  assert.equal(await content(zip,"--track","2"),await content(har));
  assert.equal(await content(zip,"--track","2","--baseline",base,"--zh","--format","markdown"),
    await content(har,"--baseline",base,"--zh","--format","markdown"));
  const out=await content(zip,"--list-tracks");
  assert.doesNotMatch(out,/\.zip|\.network|trace|skip|resources|\.example/);
  const rows=JSON.parse(out);
  assert.deepEqual(rows.map(r=>[r.track,r.kind,r.withinLimit]),[[1,"network",true],[2,"network",true]]);
  const html=fs.readFileSync(join(__dirname,"index.html"),"utf8");
  assert.equal(html.split('id="sampleTracks">')[1].split("</script>")[0],data("two-runs.zip").toString("base64"));
});
test("a track must be explicit for ambiguous inputs and valid for each side",async()=>{
  for(const args of [[zip],[har,"--baseline",zip],[zip,"--track","3"],[har,"--track","1"],
    [zip,"--track","0"],[zip,"--track","2.0"],[zip,"--track","1","--track","2"],
    [zip,"--baseline-track","1"],[zip,"--list-tracks","--format","html"]]){
    await assert.rejects(run(args),/track|Repeated option/);
  }
});
test("only chosen member ranges are read, with no extraction of attachments",async()=>{
  const bytes=data("two-runs.zip");
  const first=bytes.indexOf("0-trace.network")+Buffer.byteLength("0-trace.network");
  const attachment=bytes.indexOf("A fictional attachment");
  const signature=Buffer.from("504b0304","hex");
  const ranges=[[first,bytes.indexOf(signature,first)],[attachment,bytes.indexOf(signature,attachment)]];
  let reads=0;
  const tracks=await reader.index({
    size:bytes.length,
    read(at,n){
      ++reads;
      for(const [start,end] of ranges)assert.ok(start>0&&end>start&&(at+n<=start||at>=end));
      return bytes.subarray(at,at+n);
    }
  },{extension:".ZIP",inflate});
  assert.equal(reads,2);
  assert.equal(tracks.length,2);
  assert.deepEqual(await tracks[1].load(),example);
  assert.equal(reads,5);
});
test("gzip, ZIP64 and raw HAR project to the same allowlisted object",async()=>{
  for(const name of ["sample-zip64.zip","demo.har.gz","demo.har"]){
    const raw=data(name);
    assert.deepEqual(await load(raw,name),example);
    assert.deepEqual(await load(raw,"unknown"),example);
    assert.equal(await content(path(name),"--format","json"),await content(har,"--format","json"));
  }
  const gz=gzipSync(data("baseline.json"));
  assert.deepEqual(await load(gz,".json.gz"),core.decode(data("baseline.json")));
  const partial=Buffer.from(gz);partial[partial.length-8]^=1;
  await assert.rejects(load(partial,".gz"),{code:"archive"});
  await assert.rejects(load(gz.subarray(0,9),".gz"),{code:"archive"});
  await assert.rejects(load(data("demo.har"),".gz"),{code:"archive"});
  await assert.rejects(load(Buffer.concat([gz,gz]),".gz"),{code:"archive"});
});
test("track size, CRC, compression, directory and cancellation failures are closed",async()=>{
  const raw=data("two-runs.zip"),central=raw.indexOf(Buffer.from("504b0102","hex"));
  for(const delta of [8,10,16,20,24,42]){
    const bad=Buffer.from(raw);
    bad[central+delta]^=1;
    await assert.rejects(load(bad),{code:"archive"});
  }
  const big=Buffer.from(raw);
  big.writeUInt32LE(core.MAX_BYTES+1,central+24);
  await assert.rejects(load(big),{code:"size"});
  const gz=data("demo.har.gz");
  gz.writeUInt32LE(core.MAX_BYTES+1,gz.length-4);
  await assert.rejects(load(gz,".gz"),{code:"size"});
  await assert.rejects(load(raw.subarray(0,-1)),{code:"archive"});
  const invalid=Buffer.from(raw);
  invalid.writeUInt32LE(98765,invalid.length-6);
  await assert.rejects(load(invalid),{code:"archive"});
  const wide=data("sample-zip64.zip");
  wide[wide.length-22-20-56]^=1;
  await assert.rejects(load(wide),{code:"archive"});
  let active=true;
  const tracks=await inspect(raw,".zip",{active:()=>active});
  active=false;
  await assert.rejects(tracks[0].load(),{code:"canceled"});
});
test("trace snapshots drop private fields and reject unsupported events",async()=>{
  const entries=JSON.parse(data("demo.har")).log.entries;
  entries[0].request.url="https://secret.example/PRIVATE_MARKER";
  entries[0].response.content.text="PRIVATE_MARKER";
  const lines=entries.map(snapshot=>JSON.stringify({type:"resource-snapshot",snapshot}));
  const bytes=Buffer.from("\ufeff"+lines.join("\r\n")+"\r\n\r\n");
  const a=await load(bytes,".NETWORK"),b=await load(gzipSync(bytes),".network.gz");
  assert.deepEqual(a,b);
  assert.equal(a.requests.length,15);
  assert.doesNotMatch(JSON.stringify(a),/secret|PRIVATE|example|2026-/);
  for(const bad of ['{"type":"action"}','[]','{"type":"resource-snapshot","snapshot":null}','PRIVATE_MARKER']){
    await assert.rejects(load(Buffer.from(lines[0]+"\n"+bad),".network"),{code:"trace"});
  }
  await assert.rejects(load(Buffer.from([0xff]),".network"),{code:"utf8"});
  await assert.rejects(load(Buffer.from('{"type":"resource-snapshot","snapshot":{}}\n'.repeat(core.MAX_REQUESTS+1)),".network"),{code:"many"});
});
test("ZIP entries outside the root are ignored and names do not enter diagnostics",async()=>{
  const raw=data("sample-zip64.zip");
  for(const name of ["a/b.har","abc.txt"]){
    const bytes=Buffer.from(raw);
    const first=bytes.indexOf("har.har"),last=bytes.lastIndexOf("har.har");
    assert.notEqual(first,last);
    bytes.write(name,first);bytes.write(name,last);
    await assert.rejects(inspect(bytes),{code:"noTracks"});
  }
  const mismatched=Buffer.from(raw);
  mismatched.write("abc.har",raw.indexOf("har.har"));
  await assert.rejects(load(mismatched),{code:"archive"});
});
