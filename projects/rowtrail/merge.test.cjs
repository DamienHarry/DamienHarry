"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const rt=require("./src/core.js");
const merge=require("./src/merge.js");
const io=require("./src/merge-files.js");
const reader=require("./src/workbook.js");
const writer=require("./src/text-book.js");
const {pack,parts,header,row,inline}=require("./test/book.cjs");
const sample=name=>readFileSync(join(__dirname,"examples/merge",name));
const example=(prefix="")=>["base","left","right"].map(v=>rt.parse(rt.decode(sample(prefix+v+".csv"))));
const booking=tables=>merge.prepare(tables,["booking"],["studio","hour"]);
const simple=(s)=>rt.parse("id,slot,v\n"+s);
const prepare=(...versions)=>merge.prepare(versions.map(simple),["id"],["slot"]);

test("independent proposals still collide, with an exact two-vs-three release chain",()=>{
  const m=booking(example()),p=merge.analyze(m);
  assert.deepEqual(m.collisions.map(c=>m.slots[c.slot]),[["Pine","14:00"]]);
  assert.deepEqual(merge.counts(m,p),{format:"rowtrail-merge-counts/1",inputs:[6,6,6],keys:6,edits:7,
    shared:0,disputes:0,collisions:1,constrained:true,keep:0,hold:0,status:"optimal",accepted:5,held:2,
    always:5,sometimes:0,never:2});
  assert.deepEqual(p.accepted,[1,2,3,6,7]);
  const actual=merge.output(m,p);
  assert.deepEqual(actual.rows.map(row=>row[2]),["10:00","14:00","11:00","12:00","09:00","14:00"]);
  assert.deepEqual(actual.rows[1],["B2","Pine","14:00","Clay","Tao"]);
  assert.deepEqual(actual.rows[3],["B4","Pine","12:00","Type","Lee"]);
  const q=merge.change(m,p,5,"keep");
  assert.deepEqual(merge.difference(p,q),{extra:1,gained:[4,5],lost:[1,2,7]});
  assert.deepEqual(merge.output(m,q).rows.map(row=>row[2]),["09:00","10:00","12:00","14:00","13:00","14:00"]);
  const both=merge.change(m,q,2,"keep");
  assert.equal(both.status,"blocked");
  assert.equal(both.shortage.units.length,2);
  assert.deepEqual(merge.review(m,both).shortage.targets,[["Pine","14:00"]]);
  assert.throws(()=>merge.output(m,both),{code:"blocked"});
  assert.deepEqual(merge.change(m,both,2,"auto").accepted,q.accepted);
  assert.deepEqual(p.locks,{keep:[],hold:[]});
  const report=merge.review(m,p);
  assert.deepEqual(report.edits[1].records,[3,3,3]);
  assert.deepEqual(report.edits[4].records,[5,5,2]);
  assert.deepEqual(report.collisions[0].keys,[["B2"],["B4"]]);
  assert.equal(report.edits[1].acrossOptima,"always");
  for(const safe of [merge.counts(m,p),merge.proof(m,p),merge.proof(m,both)]){
    assert.doesNotMatch(io.stringify(safe),/Pine|14:00|B1|B3|Ceramics|studio|booking|Rae/);
  }
});

test("two same-cost release chains and two unaffected cell edits",()=>{
  const tables=example();
  tables[1].rows.find(r=>r[1]==="B5")[3]="13:00";
  const m=booking(tables),p=merge.analyze(m);
  assert.equal(p.held,2);
  assert.deepEqual(p.role,["sometimes","sometimes","always","sometimes","sometimes","always"]);
  for(const i of [2,5]){
    const q=merge.change(m,p,i,"keep",{preview:false});
    assert.equal(q.held,p.held);
    assert.equal(q.role[i-1],"always");
    assert.equal(q.role[6-i],"never");
    assert.equal(q.role.includes("sometimes"),false);
  }
});

test("delete/edit, simultaneous inserts, shared changes and two independent disputes",()=>{
  const m=merge.prepare(example("desks-"),["id"],["desk"]),p=merge.analyze(m);
  assert.deepEqual([m.shared,m.direct,p.held,m.collisions.length],[2,3,3,0]);
  assert.deepEqual(p.role,["always","sometimes","sometimes","always","never","always","always",
    "sometimes","sometimes","always"]);
  assert.equal(merge.output(m,p).rows.length,4);
  const q=merge.analyze(m,{keep:[9,3,5]});
  assert.deepEqual(q.locks.keep,[3,5,9]);
  assert.equal(q.held,4);
  assert.equal(q.role[9],"never");
  const out=merge.output(m,q);
  assert.deepEqual(out.rows,[["S1","101","Check-in","Liu"],["S2","102","Lamps","Sol"],
    ["S3","103","Sound","Tao"],["S5","106","Camera","Nina"]]);
  out.rows[1][1]="mutated";
  assert.equal(merge.output(m,q).rows[1][1],"102");
  const bad=merge.analyze(m,{keep:[3,2]});
  assert.deepEqual([bad.shortage.units.length,bad.shortage.slots.length],[1,0]);
});

test("two different edits to one composite target never invent a tuple",()=>{
  const tables=["Old,10","New,10","Old,12"].map(v=>rt.parse("site,id,room,hour\n1,01,"+v));
  const m=merge.prepare(tables,["id","site"],["room","hour"]);
  assert.equal(m.direct,1);
  for(const [locks,tuple] of [[{keep:[1]},["New","10"]],[{keep:[2]},["Old","12"]],[{hold:[1,2]},["Old","10"]]]){
    assert.deepEqual(merge.output(m,merge.analyze(m,locks)).rows[0].slice(2),tuple);
  }
  const independent=merge.prepare(tables,["site","id"]);
  assert.equal(independent.direct,0);
  assert.deepEqual(merge.output(independent,merge.analyze(independent)).rows[0].slice(2),["New","12"]);
});

test("no keys changed, empty tables, one-sided inserts and deletes, swaps, UTF-8 and commas",()=>{
  const none=prepare("","","");
  assert.deepEqual(merge.output(none,merge.analyze(none)),{header:["id","slot","v"],rows:[]});
  const same=prepare("a,01,2","a,01,2","a,01,2");
  assert.equal(merge.analyze(same).held,0);
  const m=prepare('a,1,A\nb,2,京\nc,3,T','a,2,A\nb,1,京\n"j,k",3,"q""w"','a,1,A\nb,2,京\nc,3,T');
  const p=merge.analyze(m);
  assert.equal(p.held,0);
  const out=merge.output(m,p);
  assert.deepEqual(out.rows,[["a","2","A"],["b","1","京"],["j,k","3",'q"w']]);
  assert.deepEqual(rt.parse(merge.csv(out)).rows,out.rows);
  const q=merge.analyze(m,{hold:[1]});
  assert.equal(q.held,2);
});

test("keys and tuples are exact, distinct, nonblank and scoped to a version",()=>{
  for(const [text,code] of [["a,1,c\na,2,z","duplicate"],[" ,1,p","blank"],["a, ,p","blankSlot"],
    ["x,t,a\ny,t,a","duplicateSlot"]]){
    assert.throws(()=>prepare("","",text),e=>e.side===2&&e.code===code&&e.records[0]===2);
  }
  const ts=example();
  for(const args of [[[]],[["missing"]],[["hour"],["hour"]],[["hour","hour"]],[["hour"],["day"]]])
    assert.throws(()=>merge.prepare(ts,...args),{code:"rules"});
  assert.throws(()=>booking([ts[0],simple(""),ts[2]]),{code:"schema"});
  const m=booking(ts);
  for(const bad of [{keep:[0]},{keep:[1],hold:[1]},{hold:[8]},{keep:["2"]},{hold:[2,2]}])
    assert.throws(()=>merge.analyze(m,bad),{code:"locks"});
  assert.throws(()=>merge.change(m,merge.analyze(m),3,"maybe"),{code:"locks"});
  assert.throws(()=>io.stringify({records:Array(150).fill("a".repeat(100))},1000),{code:"long"});
});

test("XLSX is deterministic, text only and round trips all 256 columns",async()=>{
  const labels=Array.from({length:256},(_,i)=>"c"+i);
  const cells=["0012","=SUM(A1:B2)"," \tvalue  ","中😎\nQ","&<>","09:00","0.7","1E+20","https://example.com",
    "012334237978677012476519653961","","  ","]]>",'"'];
  const table={header:labels,rows:[labels.map((v,i)=>cells[i]??v)]};
  const data=writer.write(table);
  assert.deepEqual(data,writer.write(table));
  const xml=await require("./src/archive.js").open(data).xml("xl/worksheets/sheet1.xml",1024*1024);
  assert.doesNotMatch(xml,/<f\b|<hyperlink/);
  assert.match(xml,/IV2/);
  const wb=await reader.open(data);
  assert.deepEqual(wb.sheets,["Merged"]);
  const result=await io.sheet(wb);
  assert.deepEqual(result.header,labels);
  assert.deepEqual(result.rows,table.rows);
  for(const v of ["_x0041_","a\0","a\rb","n".repeat(32768),"\n".repeat(254)])
    assert.throws(()=>writer.write({header:["id"],rows:[[v]]}),{code:"text"});
  for(const v of ["=SUM(1,2)","＋一","-2","\u200b \t@x","\tx","  \n+2","＠x"])
    for(const t of [{header:[v],rows:[]},{header:["id"],rows:[[v]]}])
      assert.throws(()=>merge.csv(t),{code:"csv"});
});

test("hidden rows and cached formulas do not enter a merge",async()=>{
  for(const [r,code] of [[row(inline("secret"),'hidden="true"'),"hidden"],[row("<c><f>1+1</f><v>2</v></c>"),"formula"]]){
    const wb=await reader.open(pack(parts(header+r)));
    await assert.rejects(()=>io.sheet(wb),{code});
  }
});

test("decisions cross from CSV to XLSX but reject changed data, ordering, locks and stale results",async()=>{
  const csv=example(),m=booking(csv),p=merge.analyze(m,{keep:[5],hold:[1]});
  const plan=await io.decisions(csv,m,p);
  const text=io.stringify(plan);
  assert.doesNotMatch(text,/Pine|Cove|Ceramics|Studio|14:00/);
  const wb=await reader.open(sample("studio.xlsx"));
  const tables=await Promise.all(wb.sheets.map(name=>io.sheet(wb,name)));
  const seen=await io.replay(tables,text);
  assert.deepEqual(seen.p.accepted,p.accepted);
  assert.deepEqual(merge.output(seen.m,seen.p),merge.output(m,p));
  for(const v of ["{","[]","null",...[{hold:[]},{keep:[]},{extra:true},{accepted:[]},{checksum:"0".repeat(64)},
    {unique:["hour"]},{format:"rowtrail-decisions/2"},{keys:[42]},{inputs:[]}].map(o=>JSON.stringify({...plan,...o}))])
    await assert.rejects(()=>io.replay(csv,v),{code:"stale"});
  tables[1].rows.reverse();
  await assert.rejects(()=>io.replay(tables,text),{code:"stale"});
  csv[0].rows.at(-1)[3]="not even a changed row";
  await assert.rejects(()=>io.replay(csv,text),{code:"stale"});
});
