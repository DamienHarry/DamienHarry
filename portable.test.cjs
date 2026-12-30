"use strict";
const {test} = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {createHash} = require("node:crypto");
const {spawnSync} = require("node:child_process");
const zip = require("./scripts/portable/zip.js");

const read = p=>readFileSync(join(__dirname,p),"utf8").replace(/\r\n/g,"\n");
const html=read("offline.html"), tools=read("tools.html");
const lock=JSON.parse(read("scripts/portable/manifest.json"));
const data=JSON.parse(html.split('<script type="application/json" id="payload">')[1].split("</script>")[0]);
const table=tools.split('<script id="catalog">')[1].split("</script>")[0];
const downloads=JSON.parse(vm.runInNewContext(table+";JSON.stringify({apps:catalog.filter(t=>t.file),companions})",{}, {timeout:1500}));
const offered=downloads.apps.flatMap(app=>[app,...downloads.companions.filter(row=>row[0]===app.slug)
  .map(([,slug,file,name,en,cn])=>({slug,file,name,en,cn,repo:app.repo}))]);
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");

test("every standalone download appears once, with its exact source, size and license",()=>{
  assert.deepEqual(data.apps.map(t=>t.id),offered.map(t=>t.slug));
  assert.equal(data.apps.length, Object.keys(lock).length);
  for (const [i,p] of data.apps.entries()) {
    const source=offered[i];
    assert.deepEqual([p.en,p.zh,p.name,p.repo],[source.en,source.cn,source.name,source.repo]);
    const raw=zip.unpackBase64(p.data), license=data.licenses[p.license];
    assert.deepEqual(lock[p.id],{html_sha256:digest(raw), license_sha256:digest(license),
      project:source.repo,bytes:raw.length});
    assert.equal(raw.length,p.bytes);
    assert.equal(digest(raw),p.sha256);
    assert.equal(digest(license),p.license);
    assert.match(license,/^MIT License[\s\S]*Copyright/);
    if(["rowtrail","lagproof"].includes(p.id))assert.match(Buffer.from(raw).toString("utf8"),/saxes 6\.0\.0[\s\S]+ISC License[\s\S]+xmlchars 2\.2\.0[\s\S]+Louis-Dominique Dubeau/);
    if(p.id==="heading-bridge"){
      const text=Buffer.from(raw).toString("utf8");
      for(const notice of ["Dan Flettre","Ivan Nikulin","Marijn Haverbeke","Felix Böhm"])assert.ok(text.includes(notice));
    }
    if(p.id==="maskpair")assert.match(Buffer.from(raw).toString("utf8"),/ISC License[\s\S]+Mapbox/);
  }
});

test("select either companion independently with an English and a Chinese example",()=>{
  const tools=data.apps.filter(p=>p.id==="anki-updates"||p.id==="notebook-merge");
  assert.equal(tools.length,2);
  const landing=zip.landing(tools,false);
  for(const [id,frag,owner,source,control] of [
    ["anki-updates","identity","bilingual-subtitle-weaver","updates.html",'id="trialCounts"'],
    ["notebook-merge","loop","ipynb-diff-desk","merge.html",'id="preferB"']
  ]){
    const parent=downloads.apps.find(item=>item.slug===owner),app=tools.find(item=>item.id===id);
    assert.equal(parent.updates||parent.merge,parent.live+source);
    assert.equal(app.repo,parent.repo);
    assert.ok(Buffer.from(zip.unpackBase64(app.data)).toString("utf8").includes(control));
    for(const language of ["","-zh"])assert.ok(landing.includes('href="'+id+'.html#'+frag+language+'"'));
    assert.ok(!landing.includes('href="'+owner+'.html'));
  }
});

test("the picker embeds its scripts and forbids external data requests",()=>{
  const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
  assert.equal(js.length,2);
  for (const code of js) {
    new vm.Script(code);
    assert.doesNotMatch(code,/\.innerHTML\s*=|\b(?:fetch|localStorage|sessionStorage|indexedDB|XMLHttpRequest|WebSocket)\b/);
  }
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<script\b[^>]*\bsrc=|<link\b[^>]*rel="stylesheet"/i);
  assert.match(tools,/id="pack" href="https:\/\/damienharry\.github\.io\/DamienHarry\/offline\.html"/);
});

test("the writer rejects paths, duplicate names, device names and oversized archives",()=>{
  const byte=new Uint8Array([1]);
  for(const key of ["../test.html","foo/bar.txt","C:foo.txt","A.html","com1.txt","con.html",
      "test.html.exe","n\u0000x.html","a".repeat(65)+".txt","./a.html",""]) {
    assert.throws(()=>zip.archive([[key,byte]]));
  }
  assert.throws(()=>zip.archive([]));
  assert.throws(()=>zip.archive([["item.html",byte],["item.html",byte]]));
  assert.throws(()=>zip.archive([["item.html",new Uint8Array(32*1024*1024+1)]]));
  assert.throws(()=>zip.makeFiles([],data,true));
  assert.throws(()=>zip.makeFiles([{...data.apps[0],bytes:3}],data,false));
  assert.equal(zip.crc32(Buffer.from("123456789")),0xcbf43926);
});

test("a selected ZIP contains only the chosen tools, their licenses, hashes and a static index",()=>{
  const chosen=["rowtrail","maskpair"].map(id=>data.apps.find(app=>app.id===id));
  assert.ok(chosen.every(Boolean));
  const files=zip.makeFiles(chosen,data,true);
  assert.deepEqual(files.map(([n])=>n),["index.html",chosen[0].id+".html",chosen[1].id+".html","licenses.txt","sha256sums.txt"]);
  assert.match(files[0][1],/我的离线工具/);
  assert.doesNotMatch(files[0][1],/<script|https?:\/\//i);
  assert.doesNotMatch(files[0][1],/HAR Silhouette/);
  assert.ok(files[3][1].includes("pixelmatch 8.0.0"));
  assert.equal(files[4][1].trim().split("\n").length,2);
  const injection=zip.landing([{...chosen[0],name:"<script>x</script>",en:'A & B <img src="x">'}],false);
  assert.ok(injection.includes("A &amp; B &lt;img"));
  assert.doesNotMatch(injection,/<script|<img/);
});

test("Python's independent ZIP reader checks every byte and CRC in the full export",async()=>{
  const files=zip.makeFiles(data.apps,data,false);
  const bytes=Buffer.from(await zip.archive(files).arrayBuffer());
  const copy=Buffer.from(await zip.archive(files).arrayBuffer());
  assert.deepEqual(bytes,copy);
  const code=[
    "import hashlib,io,json,sys,zipfile",
    "with zipfile.ZipFile(io.BytesIO(sys.stdin.buffer.read())) as archive:",
    "    if archive.testzip() is not None: raise ValueError('CRC failure')",
    "    print(json.dumps({p:hashlib.sha256(archive.read(p)).hexdigest() for p in archive.namelist()}))"
  ].join("\n");
  const proc=spawnSync(process.env.PYTHON||(process.platform==="win32"?"python":"python3"),["-I","-c",code],{input:bytes,timeout:15000});
  assert.equal(proc.status,0,String(proc.stderr||proc.error));
  assert.deepEqual(JSON.parse(proc.stdout),Object.fromEntries(files.map(([n,f])=>[n,digest(f)])));
});

test("LagProof can travel by itself with both XML notices and no other program",()=>{
  const single=data.apps.filter(p=>p.id==="lagproof");
  assert.equal(single.length,1);
  const files=zip.makeFiles(single,data,false);
  assert.deepEqual(files.map(([name])=>name),["index.html","lagproof.html","licenses.txt","sha256sums.txt"]);
  assert.match(files[0][1],/LagProof/);
  assert.match(files[2][1],/saxes 6\.0\.0.*xmlchars 2\.2\.0.*lagproof\.html/);
  assert.doesNotMatch(files[2][1],/RowTrail|MaskPair|pixelmatch/);
});

test("a PluralDeck-only ZIP retains all four runtime notices and the pickup screen",()=>{
  const files=zip.makeFiles(data.apps.filter(p=>p.id==="pluraldeck"),data,true);
  assert.deepEqual(files.map(([name])=>name),["index.html","pluraldeck.html","licenses.txt","sha256sums.txt"]);
  const body=Buffer.from(files[1][1]).toString("utf8");
  for(const text of ["@formatjs/icu-messageformat-parser 3.5.24","@formatjs/icu-skeleton-parser 2.2.0",
      "@formatjs/fast-memoize 3.1.8","intl-messageformat 13.1.0 (BSD-3-Clause)",
      "Copyright (c) 2023 FormatJS","Copyright (c) 2023, Oath Inc.",'<template id="trial">']){
    assert.ok(body.includes(text),text);
  }
  assert.match(files[2][1],/FormatJS ICU.*BSD-3-Clause.*pluraldeck\.html/);
  assert.doesNotMatch(files[2][1],/RowTrail|MaskPair|pixelmatch/);
});

test("each portable index has two languages and only local links for the chosen examples",()=>{
  const selected=data.apps.filter(p=>["cueharbor","streamloom","json-pointer-diff"].includes(p.id));
  assert.equal(selected.length,3);
  for (const zh of [true,false]){
    const html=zip.landing(selected,zh);
    assert.match(html,/href="#en"/);assert.match(html,/href="#zh"/);
    assert.doesNotMatch(html,/<script|https?:\/\//i);
    assert.match(html,/<html lang="(en|zh-CN)">/);
    assert.ok(html.indexOf(zh?'id="zh"':'id="en"')>html.indexOf(zh?'id="en"':'id="zh"'));
    for (const lang of ["zh","en"]){
      assert.ok(html.includes('json-pointer-diff.html#drift-'+lang+'"'));
      assert.ok(html.includes('cueharbor.html#padding-'+lang+'"'));
    }
    assert.ok(html.includes('streamloom.html#sdk-zh"') && html.includes('streamloom.html#sdk"'));
    assert.equal((html.match(/<li class=/g)||[]).length,2*selected.length);
  }
  for (const id of ["../cue","X","a<","index.html","https://invalid.example"])
    assert.throws(()=>zip.landing([{...selected[0],id}],false));
});

test("static category filters count only the apps in the exported ZIP",()=>{
  const sections=new Set(data.apps.map(p=>p.section));
  assert.equal(sections.size,6);
  const html=zip.landing(data.apps,false);
  assert.equal((html.match(/<fieldset>/g)||[]).length,2);
  for(const lang of ["en","zh"]) {
    const radio='name="group-'+lang+'" type="radio" value="';
    assert.ok(html.includes(radio+'all" checked><span>'+(lang==="en"?"All":"全部")+' · '+data.apps.length+'</span>'));
    for (const id of sections) {
      const count=data.apps.filter(p=>p.section===id).length;
      const row=html.split(radio+id+'"><span>');
      assert.equal(row.length,2,id);
      assert.ok(row[1].split("</span>")[0].endsWith(" · "+count));
      assert.ok(html.includes('input[value="'+id+'"]:checked) li:not(.'+id+'){display:none}'));
    }
  }
  const media=data.apps.filter(p=>p.section==="media");
  assert.ok(media.length>=2);
  assert.doesNotMatch(zip.landing(media,true),/<fieldset>|<input /);
  const subset=zip.landing([media[0],data.apps.find(p=>p.section==="code")],false);
  assert.match(subset,/Media · 1</);assert.match(subset,/开发工具 · 1</);
  assert.doesNotMatch(subset,/value="study"/);
  assert.doesNotMatch(zip.landing([{...media[0],section:'"><script>bad()</script>'}],false),/<script|bad\(\)/);
});

function runPack(...args) {
  const p=spawnSync(process.execPath,[join(__dirname,"scripts/portable/pack.cjs"),...args],
    {timeout:15000,encoding:"utf8"});
  assert.ifError(p.error);
  return p;
}

test("the CLI lists IDs with localized descriptions and rejects ambiguous selections",()=>{
  for (const locale of ["en","zh"]) {
    const p=runPack("--list","--lang",locale);
    assert.equal(p.status,0,p.stderr);
    assert.deepEqual(p.stdout.trimEnd().split(/\r?\n/),
      data.apps.map(app=>[app.id,app.name,app[locale]].join("\t")));
  }
  for (const args of [
    [],["--out"],["--list","--check","bad.zip"],["--lang","fr","--list"],
    ["--list","--lang","zh","--lang","en"],["--out","bad.txt"],
    ["--out","bad.zip","rowtrail","rowtrail"],["--out","bad.zip","bogus-tool"],
    ["--out","bad.zip","--unexpected"],["--list","cueharbor"]
  ]) {
    const p=runPack(...args);
    assert.equal(p.status,2,String(args));assert.ok(p.stderr);
  }
});

test("the CLI reproduces the browser ZIP and fails closed on an existing or changed file",async t=>{
  const {mkdtempSync,rmSync,writeFileSync}=require("node:fs");
  const dir=mkdtempSync(join(require("node:os").tmpdir(),"portable-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  for (const [lang,ids] of [["en",[]],["zh",["cueharbor","rowtrail"]]]) {
    const file=join(dir,"test bundle "+lang+".zip");
    const args=["--lang",lang,...ids];
    const built=runPack("--out",file,...args);
    assert.equal(built.status,0,built.stderr);
    const chosen=data.apps.filter(p=>!ids.length||ids.includes(p.id));
    const expected=Buffer.from(await zip.archive(zip.makeFiles(chosen,data,lang==="zh")).arrayBuffer());
    assert.deepEqual(readFileSync(file),expected);
    assert.ok(built.stdout.includes(digest(expected)));
    assert.equal(runPack("--check",file,...args).status,0);
    assert.equal(runPack("--check",file,"--lang",lang==="en"?"zh":"en",...ids).status,1);
    expected[3]^=1;
    writeFileSync(file,expected);
    assert.equal(runPack("--check",file,...args).status,1);
    assert.equal(runPack("--out",file,...args).status,2);
    assert.deepEqual(readFileSync(file),expected);
    writeFileSync(file,"short");
    assert.equal(runPack("--check",file,...args).status,1);
  }
});

test("both profiles link to the same versioned toolbox and its verification guide",()=>{
  const base="https://github.com/DamienHarry/DamienHarry/releases/";
  for (const file of ["README.md","README.zh-CN.md"]) {
    const text=read(file);
    const tag=text.match(/\/releases\/tag\/(tool-finder-v\d+\.\d+\.\d+)\)/)?.[1];
    assert.ok(tag,file);
    const top=text.split("\n").filter(s=>s.trim()).slice(0,3).join("\n");
    assert.ok(top.includes("]("+base+"download/"+tag+"/DamienHarry-Tools.zip)"));
    assert.ok(top.includes(String(data.apps.length)));
    assert.ok(text.includes("scripts/portable/README.md#"));
    assert.ok(text.includes("]("+base+"tag/"+tag+")"));
  }
});
