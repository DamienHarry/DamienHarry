"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const h=require("./src/core.js");
const report=require("./src/reports.js");
const raw=readFileSync(join(__dirname,"examples/demo.har"),"utf8").replace(/\r\n/g,"\n");
const sample=h.parse(raw);
const pack=(...entries)=>({log:{entries}});
const make=(ms,time,extra={})=>({
  startedDateTime:new Date(Date.UTC(2024,0,1,0,0,0,ms)).toISOString(),time,
  request:{url:"https://local.example/"},response:{status:200},
  timings:{send:0,wait:time,receive:0},...extra
});
test("sample is reproducible. Its longest idle gap starts at 1,260 ms",()=>{
  assert.equal(require("./examples/create.cjs"),raw);
  const r=h.analyze(sample);
  assert.deepEqual(r.counts,{requests:15,skipped:0,span:2840,peak:6,idle:280,alone:1015,overlap:1545,
    errors:1,unknownStatus:0,partial:0,inconsistent:0,measuredWaits:15,p95Wait:710});
  assert.deepEqual(r.longestGap,{at:1260,duration:280});
  assert.equal(r.rows.find(x=>x.no===11).solo,610);
  assert.deepEqual(h.parse(JSON.stringify(r.data)),sample);
});
test("endpoints touching, zero-duration entries and concurrent requests",()=>{
  const r=h.analyze(h.fromHAR(pack(make(20,20),make(0,20),make(10,0),make(20,20),make(50,0))));
  assert.equal(r.counts.peak,2);
  assert.equal(r.counts.idle,10);assert.equal(r.counts.alone,20);assert.equal(r.counts.overlap,20);
  assert.equal(r.rows[0].no,2);assert.equal(r.rows[0].solo,20);
  const none=h.analyze(h.fromHAR(pack(make(0,0))));
  assert.equal(none.counts.span,0);
  assert.equal(none.counts.peak,0);
  assert.equal(none.longestGap,null);
  assert.doesNotMatch(report.html(none.data),/Infinity|NaN/);
});
test("count TLS once, tolerate unavailable optional phases, preserve exact totals",()=>{
  const entries=h.fromHAR(pack(
    make(0,75,{timings:{dns:-1,connect:40,ssl:36,send:1,wait:20,receive:14}}),
    make(100,50,{timings:{wait:10}}),
    make(150,5,{timings:{connect:20,wait:2}}),
    make(200,2.6,{timings:{send:0.6,wait:0.6,receive:1.4}})
  )).requests;
  assert.deepEqual(entries[0].parts,[0,0,40,1,20,14,0]);
  assert.equal(entries[0].quality,"ok");
  assert.equal(entries[1].quality,"partial");assert.equal(entries[1].parts.at(-1),40);
  assert.equal(entries[2].quality,"inconsistent");assert.equal(entries[2].waitKnown,false);
  assert.equal(entries[3].parts.reduce((a,b)=>a+b,0),3);
});
test("timestamps require a real date with timezone. Unusable entries are counted",()=>{
  const r=h.fromHAR(pack(null,{},make(0,-1),make(0,1,{startedDateTime:"2025-02-30T06:00:00Z"}),
    make(0,3,{startedDateTime:"2025-01-01T12:00:00"}),
    make(0,1,{startedDateTime:"2024-01-01T08:00:00+08:00"}),make(2,1)));
  assert.equal(r.skipped,5);assert.equal(r.requests[1].at,2);
  assert.throws(()=>h.fromHAR(pack(make(0,1),make(86400000,2))),{code:"span"});
  assert.throws(()=>h.fromHAR(pack(make(0,99999999))),{code:"span"});
});
test("nearest-rank p95 counts measured waits only. Unknown status is distinct from HTTP failures",()=>{
  const reqs=Array.from({length:20},(_,i)=>make(i,i+1));
  const r=h.totals(h.fromHAR(pack(...reqs,make(0,1,{timings:{wait:-1},response:{status:0}}))));
  assert.equal(r.p95Wait,19);assert.equal(r.measuredWaits,20);
  assert.equal(r.unknownStatus,1);assert.equal(r.errors,0);
  assert.equal(h.totals(h.fromHAR(pack(make(0,20,{timings:null})))).p95Wait,null);
});
test("no raw metadata can reach a portable file, HTML or Markdown",()=>{
  const token="SYNTHETIC_CANARY_723";
  const input=pack(make(0,50,{
    _resourceType:token,comment:token,serverIPAddress:token,connection:token,cache:{beforeRequest:{eTag:token}},
    request:{method:token,url:"https://"+token+"@"+token+".example/"+token+"?q="+token+"#"+token,
      headers:[{name:token,value:token}],cookies:[{name:token,value:token}],queryString:[{name:token,value:token}],
      postData:{mimeType:token,text:token}},
    response:{status:404,statusText:token,headers:[{name:token,value:token}],cookies:[{name:token,value:token}],
      content:{mimeType:token,text:"</script>"+token},redirectURL:token},
    timings:{wait:50,send:0,receive:0,comment:token}
  }));
  input.log.creator={name:token,version:token};
  input.log.pages=[{title:token}];
  const data=h.parse(JSON.stringify(input));
  for(const text of [JSON.stringify(data),JSON.stringify(h.totals(data)),report.html(data),report.html(data,true),
    report.markdown(data),report.markdown(data,true)]) {
    assert.doesNotMatch(text,/SYNTHETIC_CANARY|\.example|2024-01-01|<script|http:|https:/i);
  }
  assert.equal(data.requests[0].kind,"other");
  assert.equal(data.requests[0].family,4);
});
test("grouping uses temporary origin indexes and never persists hosts",()=>{
  const urls=["https://alice.example/x","data:text/plain,x","https://alice.example/y","https://alice.example:444/x","file:///data"];
  const r=h.fromHAR(pack(...urls.map((url,i)=>make(i,1,{request:{url}}))));
  assert.deepEqual(r.requests.map(x=>x.site),[1,0,1,2,0]);
  assert.doesNotMatch(JSON.stringify(r),/alice|plain|file:/);
});
test("foreign fields, forged dimensions, categories or inconsistent totals cannot enter reports",()=>{
  const changes=[
    (obj,r)=>{obj.extra="hidden";},(obj,r)=>{r.url="hidden";},(obj,r)=>{r.kind="<img>";},
    (obj,r)=>{r.no=2;},(obj,r)=>{r.family=6;},(obj,r)=>{r.at=-1;},
    (obj,r)=>{r.parts[0]++;},(obj,r)=>{r.site=99;},(obj,r)=>{r.waitKnown=false;},
    (obj,r)=>{r.duration=Infinity;},(obj,r)=>{r.parts.splice(0,1);},
    (obj,r)=>{r.quality="inconsistent";},(obj,r)=>{obj.requests[1].at=-0.5;}
  ];
  for(const mutate of changes){
    const x=structuredClone(sample);mutate(x,x.requests[0]);
    assert.throws(()=>h.portable(x),{code:"report"});
    assert.throws(()=>report.html(x),{code:"report"});
  }
});
test("only the longest 300 rows go to a static, script-free snapshot",()=>{
  const r=h.fromHAR(pack(...Array.from({length:301},(_,i)=>make(i,i+1))));
  const html=report.html(r);
  assert.doesNotMatch(html,/<script|<iframe|<img|<form|href=|src=/i);
  assert.match(html,/300 longest/);
  assert.doesNotMatch(html,/<th>#1<\/th>/);
  assert.match(html,/<th>#301<\/th>/);
  assert.equal((html.match(/<tr><th>#/g)||[]).length,300);
  assert.equal(h.totals(r).requests,301);
});
test("invalid captures fail with fixed messages, including platform JSON parser errors",()=>{
  for(const [text,code] of [["{ private value","json"],['{"log":{"entries":[]}}',"none"],
        ['{"format":"unknown"}',"report"],["{}","shape"]]){
    assert.throws(()=>h.parse(text),e=>e.code===code&&!e.message.includes("private"));
  }
  assert.throws(()=>h.decode(new Uint8Array([255])),{code:"utf8"});
  assert.throws(()=>h.fromHAR({log:{entries:Array(10001)}}),{code:"many"});
  assert.throws(()=>h.decode({byteLength:h.MAX_BYTES+1}),{code:"size"});
});
test("800 synthetic timelines agree with independent millisecond occupancy counts",()=>{
  let seed=2026;
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(n*seed/4294967296);};
  for(let i=0;i<800;i++){
    const ranges=Array.from({length:1+rand(22)},()=>[rand(80),rand(20)]);
    const data=h.fromHAR(pack(...ranges.map(([at,time])=>make(at,time))));
    const {rows,counts:c,longestGap}=h.analyze(data);
    const first=Math.min(...ranges.map(([a])=>a)),last=Math.max(...ranges.map(([a,b])=>a+b));
    let alone=0,overlap=0,idle=0,gap=0,best=0,peak=0;
    const byRow=ranges.map(()=>0);
    for(let ms=first;ms<last;ms++) {
      const active=[];
      ranges.forEach(([a,b],j)=>{if(a<=ms && a+b>ms)active.push(j);});
      peak=Math.max(peak,active.length);
      if(!active.length){idle++;best=Math.max(best,++gap);}
      else {gap=0;if(active.length===1){alone++;byRow[active[0]]++;}else overlap++;}
    }
    assert.deepEqual([c.alone,c.overlap,c.idle,c.peak,c.span],[alone,overlap,idle,peak,last-first]);
    assert.equal(longestGap?.duration||0,best);
    for(const row of rows)assert.equal(row.solo,byRow[row.no-1]);
  }
});
