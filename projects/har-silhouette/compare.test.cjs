"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const h=require("./src/core.js");
const report=require("./src/reports.js");
const sample=h.parse(require("./examples/create.cjs"));
const earlier=h.portable(require("./examples/baseline.json"));
const doc=(...requests)=>({format:h.FORMAT,requests,skipped:0});
function request(no,at,send,wait,receive,quality="ok"){
  return {no,at,site:1,kind:"document",family:2,duration:send+wait+receive,
    parts:[0,0,0,send,wait,receive,0],quality,waitKnown:true};
}
const parts=["idle","soloWait","soloOther","soloUncertain","overlap"];
const elapsed=c=>parts.reduce((n,k)=>n+c[k],0);
test("account for the entire 430 ms span difference and preserve direction",()=>{
  const x=h.compare(earlier,sample),y=h.compare(sample,earlier);
  assert.equal(x.format,"har-silhouette-compare/1");
  assert.equal(x.unit,"ms");
  assert.deepEqual(parts.map(k=>x.delta[k]),[200,230,0,0,0]);
  assert.deepEqual([x.delta.span,x.delta.p95Wait,x.baseline.span,x.current.span],[430,230,2410,2840]);
  assert.equal(x.resources.find(r=>r.kind==="data").delta.p95Wait,230);
  assert.equal(x.status.current["4xx"],1);
  assert.deepEqual(x.baseline,y.current);
  for(const k of Object.keys(x.delta))assert.equal(x.delta[k]+y.delta[k],0);
  assert.ok(Object.values(h.compare(sample,sample).delta).every(v=>v===0));
  assert.match(report.changes(earlier,sample),/\| Solo wait \| 480 \| 710 \| \+230 \|/);
  assert.match(report.changes(sample,earlier,true),/记录跨度 \| 2840 \| 2410 \| -430/);
});
test("a wait interrupted by parallel work contributes only its solitary pieces",()=>{
  const a=doc(request(1,0,10,80,10),request(2,15,1,5,4),request(3,45,1,23,6));
  const b=doc(request(1,0,0,0,0),request(2,9,0,0,0));
  const x=h.compare(a,b);
  assert.deepEqual(parts.map(k=>x.baseline[k]),[0,40,20,0,40]);
  assert.deepEqual(parts.map(k=>x.current[k]),[9,0,0,0,0]);
  assert.equal(x.current.p95Wait,0);
  assert.equal(x.delta.span,elapsed(x.delta));
  assert.equal(h.analyze(a).rows[0].soloWait,40);
});
test("do not infer phase positions from incomplete timings or turn missing waits into zero",()=>{
  const a=doc(request(1,0,10,50,2,"partial"));
  const b=doc({...request(1,0,0,0,90,"partial"),kind:"script",family:0,waitKnown:false});
  const x=h.compare(a,b);
  assert.equal(x.baseline.soloUncertain,62);
  assert.equal(x.baseline.p95Wait,50);
  assert.equal(x.current.soloUncertain,90);
  assert.equal(x.current.soloOther,0);
  assert.equal(x.delta.soloWait,0);
  assert.equal(x.delta.p95Wait,null);
  assert.equal(x.current.p95Wait,null);
  assert.equal(x.resources[0].delta.p95Wait,null);
  assert.equal(x.status.delta.unknown,1);
  assert.match(report.changes(a,b),/Incomplete coverage/);
  assert.match(report.changes(a,b),/resource mix changed/);
  assert.match(report.changes(a,b),/\| p95 wait \(ms\) \| 50 \| — \| — \|/);
  const c=doc({...request(1,0,0,0,0,"inconsistent"),duration:90,parts:[0,0,0,0,0,0,90],waitKnown:false});
  assert.equal(h.compare(a,c).current.soloUncertain,90);
});
test("two different private captures can have identical aggregate output",()=>{
  const raw=JSON.parse(require("./examples/create.cjs"));
  for(const [i,e] of raw.log.entries.entries()){
    e.request.url="https://secret-"+i+".example/PRIVATE?CANARY";
    e.request.cookies=[{name:"opaque",value:"PRIVATE"}];e.response.headers=[{name:"X",value:"CANARY"}];
    e.comment="<script>test</script>";e.response.content.text="SENSITIVE";
    e.startedDateTime=new Date(Date.parse(e.startedDateTime)+88888888).toISOString();
  }
  raw.log.entries.reverse();
  const x=h.fromHAR(raw),one=h.compare(earlier,sample),two=h.compare(earlier,x);
  assert.notDeepEqual(x,sample);
  assert.deepEqual(one,two);
  for(const lang of [true,false])assert.equal(report.changes(x,earlier,lang),report.changes(sample,earlier,lang));
  assert.doesNotMatch(JSON.stringify(two)+report.changes(earlier,x),/PRIVATE|CANARY|example|SENSITIVE|<script>|"site"|"at"|"no"|"parts"/i);
  for(const side of [true,false]){
    const invalid=structuredClone(sample);
    invalid.requests[0].payload="secret";
    assert.throws(()=>side?h.compare(invalid,x):h.compare(x,invalid),h.CaptureError);
    assert.throws(()=>side?report.changes(invalid,x):report.changes(x,invalid),h.CaptureError);
  }
});
test("1,000 random captures match an independent millisecond census of the five categories",()=>{
  let state=1401;
  const random=n=>((state=(Math.imul(1664525,state)+1013904223)>>>0)>>>5)%n;
  const fixture=()=>{
    const records=[];
    for(let i=random(15)+1;i>0;--i){
      const start=records.length?random(100):0;
      const r=request(i,start,random(9),random(23),random(12),random(4)?"ok":"partial");
      r.family=random(6);r.kind=h.KINDS[random(h.KINDS.length)];
      if(!random(4)){
        r.quality="partial";r.waitKnown=false;r.parts[6]=r.parts[4];r.parts[4]=0;
      }
      records.push(r);
    }
    return doc(...records);
  };
  function census(data,c){
    const records=data.requests,span=Math.max(...records.map(r=>r.at+r.duration));
    const bins=[0,0,0,0,0];
    for(let i=0;i<span;++i){
      const active=records.filter(r=>i>=r.at&&i<r.at+r.duration);
      if(!active.length){bins[0]++;continue;}
      if(active.length>1){bins[4]++;continue;}
      const r=active[0];
      if(r.quality!=="ok"){bins[3]++;continue;}
      let remaining=i-r.at;
      const phase=r.parts.findIndex(n=>(remaining-=n)<0);
      bins[phase===4?1:2]++;
    }
    assert.deepEqual(parts.map(k=>c[k]),bins);
    assert.equal(elapsed(c),span);
    assert.equal(c.alone,bins[1]+bins[2]+bins[3]);
  }
  for(let i=0;i<500;i++){
    const a=fixture(),b=fixture(),x=h.compare(a,b);
    census(a,x.baseline);census(b,x.current);
    assert.equal(elapsed(x.delta),x.delta.span);
    for(const k of ["baseline","current","delta"]){
      const counts=x[k];
      assert.equal(Object.values(x.status[k]).reduce((n,v)=>n+v,0),counts.requests);
      for(const key of ["measuredWaits","errors","requests"])
        assert.equal(x.resources.reduce((n,r)=>n+r[k][key],0),counts[key]);
    }
  }
});
