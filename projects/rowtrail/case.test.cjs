"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const rt=require("./src/core.js");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const load=name=>readFileSync(join(__dirname,"examples",name),"utf8");
const quote=x=>'"'+String(x).replaceAll('"','""')+'"';
const csv=rows=>rows.map(row=>row.map(quote).join(",")).join("\n")+"\n";
function roundTrip(a,b,keys,ignore=[],trim=false){
  const left=rt.parse(a), right=rt.parse(b);
  const original=rt.compare(left,right,rt.recipe(keys,ignore,trim));
  const text=rt.writeCase(left,right,original);
  const copy=rt.readCase(text);
  assert.deepEqual(copy.result.counts,original.counts);
  assert.deepEqual(copy.result.columns.byColumn,original.columns.byColumn);
  assert.equal(copy.result.rows.length,original.rows.length);
  for(const [i,r] of copy.result.rows.entries()){
    const raw=original.rows[i];
    assert.equal(r.status,raw.status);
    assert.equal(r.reason,raw.reason);
    assert.deepEqual(r.before,raw.before);
    assert.deepEqual(r.after,raw.after);
    assert.deepEqual(r.edits.map(e=>e.field),raw.edits.map(e=>e.field));
  }
  assert.equal(rt.writeCase(...copy.tables,copy.result),text);
  // The only string value in a case, including deeply nested arrays, is
  // its constant format identifier.
  function walk(x){
    if(Array.isArray(x))return x.forEach(walk);
    assert.ok(typeof x==="boolean"||Number.isSafeInteger(x));
  }
  const {format,...data}=JSON.parse(text);
  assert.equal(format,"rowtrail-case/1");
  Object.values(data).forEach(walk);
  return {original,copy,text};
}
test("the committed inventory example replays the same seven edit positions",()=>{
  const {text,copy}=roundTrip(load("before.csv"),load("after.csv"),["sku"]);
  assert.equal(load("inventory.case.json").trim(),text);
  assert.equal(copy.result.counts.cells,7);
  assert.doesNotMatch(text,/RB-|price|warehouse|sku|inventory/);
  const normalized=rt.readCase("\uFEFF"+JSON.stringify(JSON.parse(text),null,2)+"\r\n");
  assert.deepEqual(normalized.csv,copy.csv);
});
test("case bytes only depend on structure, not value length, content or repetition in non-key fields",()=>{
  const a=roundTrip("user,home,old\nPERSONAL_NAME,Paris,LOCATION\nOTHER,Paris,UNIQUE",
    "home,user,new\nTokyo,OTHER,LABEL\nParis,PERSONAL_NAME,SECRET",["user"]);
  const b=roundTrip("编号,国家,备注\n12,🇨🇳,末尾\n19,Canada,其他",
    "国家,编号,新增\nBrazil,19,query\n🇨🇳,12,SECRET_OTHER",["编号"]);
  assert.equal(a.text,b.text);
  assert.doesNotMatch(a.text+a.copy.csv.join(""),/PERSONAL|Tokyo|Paris|OTHER|LOCATION|UNIQUE|SECRET|user|home/);
});
test("blank key variants, duplicates, trim and column additions survive a replay",()=>{
  const x=csv([["identifier","seq","cost","memo","left"],
    ["","1","p","n","z"],[" ","1","p","n","z"],["\t","1","p","n","z"],["\n","1","p","n","z"],
    ["ok","1","x ","!","0"],["ok","2","x","!","0"],["ok","3","x","!","0"],["ok","3","z","!","0"]]);
  const y=csv([["cost","identifier","right","memo","seq"],
    ["x","ok","z","o","1"],["y","ok","z","n","2"],["n","ok","z","n","3"],["b","","z","n","1"]]);
  const {copy}=roundTrip(x,y,["identifier","seq"],["memo"],true);
  const c=copy.result.counts;
  assert.deepEqual([c.same,c.changed,c.unresolved,c.columnsAdded,c.columnsRemoved],[1,1,5,1,1]);
  assert.deepEqual(copy.rules,{format:"rowtrail-rules/1",keys:["c1","c2"],ignore:["c4"],trim:true});
  roundTrip('id\n""\n" "\n"   "\n"\t"\n','id\n""\n" "\n" "\n',["id"]);
  roundTrip("blank\n","blank\n",["blank"]);
  roundTrip("one\n","one\n1\n2\n3\n",["one"]);
});

test("700 generated composite-key cases reproduce every status, reason and row position",()=>{
  let seed=651;
  const rand=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>6)%n;
  const pool=["",""," ","\t","   ","\n","0","007"," name ","private","a,b","中","🇬🇧",'"q"',"__proto__","constructor"];
  const pick=()=>pool[rand(pool.length)];
  for(let trial=0;trial<700;trial++){
    const keys=rand(3)?["a","b"]:["a"];
    const source=Array.from({length:rand(34)},()=>[pick(),pick(),pick(),pick(),pick()]);
    const out=source.filter(()=>rand(5)).map(([a,b,c,d])=>[rand(3)?c:pick(),b,a,rand(3)?d:pick(),pick()]);
    for(let i=rand(7);i>0;i--)out.splice(rand(out.length+1),0,[pick(),pick(),pick(),pick(),pick()]);
    for(let i=out.length-1;i>0;i--){const j=rand(i+1);[out[i],out[j]]=[out[j],out[i]];}
    roundTrip(csv([["a","b","c","d","x"],...source]),csv([["c","b","a","d","y"],...out]),
      keys,rand(2)?[]:["d"],!!rand(2));
  }
});
test("reject noncanonical data, hidden fields, invalid aliases and inconsistent row groups",()=>{
  const valid=load("inventory.case.json").trim();
  function bad(text){
    assert.throws(()=>rt.readCase(text),e=>e instanceof rt.DataError&&e.code==="invalidCase"&&!e.message.includes("PRIVATE"));
  }
  const mutations=[
    r=>r.secret="PRIVATE", r=>r.format="rowtrail-case/2", r=>r.groups.reverse(),
    r=>r.keys=[], r=>r.ignore=[1], r=>r.after[1]=1, r=>r.trim=1, r=>r.ignore=null,
    r=>r.groups[0][1]=[500000000],r=>r.groups[0][2]=[3],r=>r.groups[0][0]=["1"],
    r=>r.groups[0][0]=[null],r=>r.groups[0][0]=[{"toString":0}],r=>r.groups[0][0]=[0],
    r=>r.groups[0][3]=[4,4],r=>r.groups[0][3]=[1],r=>r.groups[0][3]=[17],
    r=>r.groups[0][3]=[6,4],r=>r.groups[0][0]=[-1],r=>r.groups[0][0]=[7],
    r=>r.groups[0].push("PRIVATE"),r=>r.groups[1][1]=[],r=>r.groups[3][3]=[2]
  ];
  for(const edit of mutations){const obj=JSON.parse(valid);edit(obj);bad(JSON.stringify(obj));}
  const duplicate=valid.replace('"trim":','"trim":"PRIVATE","trim":');
  for(const invalid of [duplicate,'null','{}','{"toString":4}','[1]','PRIVATE','',null,
    valid.replace('"keys":','"k\\u0065ys":'),valid.replace('"keys":[1]','"keys":[1e0]')])bad(invalid);
});
test("bound replay allocations by total cells, before building the substitute tables",()=>{
  const cols=Array.from({length:250},(_,i)=>"k"+i);
  const body=cols.join(",")+"\n"+("id"+",".repeat(249)+"\n").repeat(500);
  const a=rt.parse(body);
  const r=rt.compare(a,a,rt.recipe(["k0"]));
  assert.throws(()=>rt.writeCase(a,a,r),e=>e.code==="caseSize");
  const ids=cols.map((_,i)=>i+1);
  const group=[[1],Array.from({length:500},(_,i)=>i+2),Array.from({length:500},(_,i)=>i+2),[]];
  assert.throws(()=>rt.readCase(JSON.stringify({format:"rowtrail-case/1",before:ids,after:ids,
    keys:[1],ignore:[],trim:false,groups:[group]})),e=>e.code==="caseSize");
});
