"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const rt=require("./src/core.js");
const load=name=>readFileSync(join(__dirname,"examples/"+name+".csv"),"utf8");
const compare=(x,y,keys=["id"],ignore=[],trim=false)=>rt.compare(rt.parse(x),rt.parse(y),rt.recipe(keys,ignore,trim));
test("the documented warehouse example has seven cell edits despite reordering",()=>{
  const a=rt.parse(load("before")), b=rt.parse(load("after"));
  const top=rt.suggest(a,b)[0];
  assert.deepEqual(top.keys,["sku"]);assert.equal(top.overlap,11);
  const result=rt.compare(a,b,rt.recipe(top.keys));
  assert.deepEqual(rt.summary(result),{format:"rowtrail-counts/1",before:12,after:13,same:7,
    changed:4,added:2,removed:1,changedCells:7,addedColumns:0,removedColumns:0,
    unresolvedGroups:0,unresolvedBefore:0,unresolvedAfter:0});
  assert.deepEqual(result.columns.byColumn,[0,1,2,2,2]);
  assert.equal(result.rows[0].before[0],3);
  assert.equal(result.rows[0].after[0],2);
  assert.equal(rt.detail(result).rows.length,7);
});
test("column order, record order and quoting alone are equal",()=>{
  const r=compare('id,value\n1,"abc"\n2,xyz\n','value,id\nxyz,2\nabc,1');
  assert.equal(r.counts.same,2); assert.equal(rt.different(r),false);
});
test("new and removed columns are structural changes even in empty tables",()=>{
  const r=compare("id,x,old\n01,v,gone","new,id,x\nhello,01,v");
  assert.deepEqual(r.columns.added,["new"]);assert.deepEqual(r.columns.removed,["old"]);
  assert.equal(r.counts.changed,0);assert.equal(rt.different(r),true);
  assert.equal(rt.different(compare("id,x","id,y")),true);
});
test("a blank component or duplicates quarantine the entire key on both sides",()=>{
  const a="id,region,n\n1,a,1\n1,b,2\n1,b,3\n2,,4\n3,c,5\n4,d,6";
  const b="region,id,n\nb,1,2\na,1,1\n,2,4\nc,3,5\nc,3,6\ne,5,0";
  const r=compare(a,b,["id","region"]);
  assert.equal(r.counts.unresolved,3);
  assert.equal(r.counts.blockedBefore,4);assert.equal(r.counts.blockedAfter,4);
  assert.equal(r.counts.same,1);
  assert.equal(r.counts.removed,1);assert.equal(r.counts.added,1);
  assert.equal(r.rows.find(x=>x.reason==="blank").status,"unresolved");
  assert.equal(rt.different(r),true);
});
test("an unpaired duplicate is unresolved, never two insertions",()=>{
  const r=compare("id,x","id,x\n3,one\n3,two");
  assert.equal(r.counts.unresolved,1);assert.equal(r.counts.added,0);
  assert.deepEqual(r.rows[0].after,[2,3]);
});
test("composite tuples are collision-free and suggestions can find a pair",()=>{
  const a='id,region,x\n"a,b",c,0\na,"b,c",0\na,c,0';
  const b='region,id,x\n"b,c",a,0\nc,"a,b",1\nc,a,0';
  const r=compare(a,b,["id","region"]);
  assert.equal(r.counts.changed,1);assert.equal(r.counts.same,2);
  assert.equal(rt.suggest(rt.parse(a),rt.parse(b))[0].keys.length,2);
});
test("optional trim affects only values, not keys. IDs retain leading zeros",()=>{
  const a="id,city,time\n0001, Hangzhou ,1\n2,Suzhou,4\n 3,Wuxi,6";
  const b="id,city,time\n1,Hangzhou,1\n2, Suzhou ,3\n3,Wuxi,6";
  const r=compare(a,b,["id"],["time"],true);
  assert.equal(r.counts.same,1); assert.equal(r.counts.added,2); assert.equal(r.counts.removed,2);
  assert.equal(compare(a,b).counts.cells,2);
});
test("BOM, escaped quotes, empty fields, quoted record separators and final empty data row",()=>{
  const r=rt.parse('\uFEFF"id","x;y",n\r\n1,"你好, ""N""\r\n2",\r\n2,"",0\r\n');
  assert.deepEqual(r.rows,[["1",'你好, "N"\n2',""],["2","","0"]]);
  assert.deepEqual(rt.parse("id\n\n").rows,[[""]]);
  for(const [name,sep] of Object.entries(rt.separators))
    assert.equal(rt.parse("x"+sep+"y\nA"+sep+"B").delimiter,name);
});
test("fail early on ambiguous or malformed data",()=>{
  for(const [raw,code] of [["id,name;x","ambiguous"],["x,x","header"],["x, ","header"],
      ['a,b\n"c,d',"quote"],['id,x\n1,"no"tail',"quote"],['id,x\nab"c,ok',"quote"],
      ["id,x\n1","width"],["","empty"],["id\u0000","encoding"],["a".repeat(257),"longHeader"]])
    assert.throws(()=>rt.parse(raw),{code});
  assert.deepEqual(rt.parse("id;name,x\n1;t,w","semicolon").header,["id","name,x"]);
  assert.throws(()=>rt.decode(Uint8Array.of(255,255)),{code:"encoding"});
  assert.throws(()=>rt.parse("x","constructor"),{code:"delimiter"});
  assert.throws(()=>rt.parse("id\n"+"a\n".repeat(100001)),{code:"large"});
});
test("literal object-like names are harmless and report counts exclude inputs",()=>{
  const r=compare("id,__proto__,constructor\nSECRET_KEY,private-A,12","id,constructor,__proto__\nSECRET_KEY,12,private-B");
  assert.equal(r.counts.changed,1);
  assert.doesNotMatch(JSON.stringify(rt.summary(r))+rt.markdown(r),/SECRET|private|proto|constructor/);
  assert.match(JSON.stringify(rt.detail(r)),/private-B/);
});
test("rules cannot hide key columns or ignore missing columns",()=>{
  assert.throws(()=>rt.recipe([]),{code:"key"});
  assert.throws(()=>rt.recipe(["id"],["id"]),{code:"recipe"});
  assert.throws(()=>rt.readRecipe({format:"rowtrail-rules/2",keys:["id"]}),{code:"recipe"});
  assert.throws(()=>compare("id,x","id",["id"],["x"]),{code:"missing"});
  assert.throws(()=>compare("id\n1","n\n2"),{code:"missing"});
});
test("600 generated pairs agree with independent scans and conserve every record",()=>{
  let seed=257;
  const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed/4294967296*n);};
  const generate=()=>Array.from({length:rand(42)},()=>[rand(9)?String(rand(25)):"", String(rand(4))]);
  const csv=rows=>["id,value",...rows.map(r=>r.join(","))].join("\n");
  for(let trial=0;trial<600;trial++) {
    const a=generate(),b=generate(),r=compare(csv(a),csv(b)),c=r.counts;
    assert.equal(c.before,c.same+c.changed+c.removed+c.blockedBefore);
    assert.equal(c.after,c.same+c.changed+c.added+c.blockedAfter);
    const keys=new Set([...a,...b].map(row=>row[0]));
    assert.equal(r.rows.length,keys.size);
    for(const id of keys) {
      const left=a.filter(x=>x[0]===id),right=b.filter(x=>x[0]===id);
      const expected=!id || left.length>1 || right.length>1?"unresolved":!left.length?"added":
          !right.length?"removed":left[0][1]===right[0][1]?"same":"changed";
      assert.equal(r.rows.find(row=>row.key[0]===id).status,expected);
    }
  }
});
test("200 independently quoted tables round-trip in every supported dialect",()=>{
  const values=["","1","a\nb","𝄞","a\tb","a;b","a|b","1,2",'a"b'];
  for(let trial=0;trial<200;trial++){
    const rows=Array.from({length:trial%11+1},(_,i)=>[String(i),values[(i*7+trial)%values.length],values[(trial+i*5)%values.length]]);
    const sep=Object.values(rt.separators)[trial%4];
    const raw=[["id","first","second"],...rows].map(r=>r.map(x=>'"'+x.replaceAll('"','""')+'"').join(sep)).join("\r\n");
    assert.deepEqual(rt.parse(raw).rows,rows);
  }
});
