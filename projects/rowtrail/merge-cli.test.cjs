"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync,writeFileSync,mkdtempSync,rmSync,existsSync}=require("node:fs");
const {tmpdir}=require("node:os");
const {join}=require("node:path");
const {spawnSync}=require("node:child_process");
const {open}=require("./src/workbook.js");
const root="examples/merge/",files=["base","left","right"].map(n=>root+n+".csv");
const tab=root+"studio.xlsx";
const sheets=[tab,tab,tab,"--sheet-base","Base","--sheet-a","A","--sheet-b","B"];
const rules=["--key","booking","--unique","studio","--unique","hour"];
const args=files.concat(rules);
const run=(...more)=>spawnSync(process.execPath,["merge.cjs",...more],{cwd:__dirname,encoding:"utf8"});
const fixture=name=>JSON.parse(readFileSync(join(__dirname,root+name+".json"),"utf8"));

test("aggregate default, mixed sheets, plan and two certificates reproduce the example files",()=>{
  const csv=run(...args,"--check");
  assert.equal(csv.status,1);
  assert.equal(csv.stderr,"");
  assert.doesNotMatch(csv.stdout,/booking|studio|\\.csv|Mira|B3/);
  assert.equal(JSON.parse(csv.stdout).held,2);
  assert.equal(run(...sheets,...rules).stdout,csv.stdout);
  assert.equal(run(files[0],tab,files[2],"--sheet-a","A",...rules).stdout,csv.stdout);
  for(const [format,tag,locks] of [["proof","studio",[]],["plan","studio",[]],["proof","blocked",["--keep","2","--keep","5"]]]){
    const r=run(...args,"--format",format,...locks);
    assert.equal(r.status,0);
    assert.deepEqual(JSON.parse(r.stdout),fixture(tag+"."+format));
  }
  const plan=run(...sheets,"--replay",root+"studio.plan.json","--format","review");
  assert.deepEqual(JSON.parse(plan.stdout).summary,JSON.parse(csv.stdout));
  assert.deepEqual(JSON.parse(run(...args,"--probe","5").stdout).delta,{extra:1,gained:[4,5],lost:[1,2,7]});
  assert.equal(JSON.parse(run(...args,"--keep","2","--probe","5").stdout).after.status,"blocked");
  assert.equal(run(...files,...rules.slice(0,2),"--check").status,0);
  assert.equal(run(...args,"--keep","2","--keep","5","--check").status,1);
  assert.equal(run("--help").status,0);
});

test("requires explicit acceptance to write a partial merge, refuses a blocked one, creates files exclusively",async t=>{
  const folder=mkdtempSync(join(tmpdir(),"rowtrail-"));
  t.after(()=>rmSync(folder,{recursive:true,force:true}));
  const target=join(folder,"result.xlsx");
  const command=[...args,"--format","xlsx","--output",target];
  assert.equal(run(...command).status,2);
  assert.equal(run(...command,"--keep","2","--keep","5","--accept").status,2);
  assert.equal(existsSync(target),false);
  const wrote=run(...command,"--keep","5","--accept");
  assert.equal(wrote.stdout,"");
  assert.equal(wrote.status,0);
  const original=readFileSync(target);
  const table=(await (await open(original)).read()).table;
  assert.equal(table.rows[3][2],"14:00");
  assert.equal(table.rows[1][2],"10:00");
  assert.equal(run(...command,"--accept").status,2);
  assert.deepEqual(readFileSync(target),original);
  assert.equal(run(...args,"--format","csv").stdout,"");
  const literal=join(folder,"safe.csv");
  writeFileSync(literal,"booking,label\nB1,=SUM(2)\n");
  const clean=[literal,literal,literal,"--key","booking","--format"];
  const rejected=run(...clean,"csv");
  assert.equal(rejected.status,2);
  assert.doesNotMatch(rejected.stderr,/SUM|B1/);
  assert.equal(JSON.parse(run(...clean,"table").stdout).rows[0][1],"=SUM(2)");
});

test("malformed flags, stale input and invalid choices never print source data",()=>{
  for(const extra of [["--unsafe"],["--cached"],["--probe","9"],["--keep","01"],["--hold","7","--keep","7"],
    ["--delimiter","comma","--delimiter","comma"],["--format","constructor"],["--sheet-base","PRIVATE_TAB"],
    ["--format","xlsx","--accept"],["--accept"],["--unique","booking"],["--escapes","literal"],
    ["--format","counts","--probe","2"],["--output"],["--replay","PRIVATE_PLAN"]]){
    const result=run(...args,...extra);
    assert.equal(result.status,2);
    assert.equal(result.stdout,"");
    assert.doesNotMatch(result.stderr,/PRIVATE|booking|Pine|Clay|examples|Mira|Cove/);
  }
  assert.equal(run(...files.toReversed(),"--replay",root+"studio.plan.json").status,2);
  const missing=run(files[0],"DO_NOT_PRINT.csv",files[2],...rules);
  assert.equal(missing.status,2);
  assert.doesNotMatch(missing.stderr,/DO_NOT_PRINT/);
});
