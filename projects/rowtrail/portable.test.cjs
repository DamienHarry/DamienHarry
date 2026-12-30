"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {tmpdir}=require("node:os");
const {join}=require("node:path");
const fs=require("node:fs");
const {spawnSync}=require("node:child_process");
const build=require("./build-cli.cjs");
const entry="rowtrail.cjs";
const source=join(__dirname,entry);
const builder=join(__dirname,"build-cli.cjs");
const run=(file,args,input="")=>{
  const r=spawnSync(process.execPath,[file,...args],{input,encoding:"utf8",timeout:15000,
    cwd:require("node:path").dirname(file)});
  assert.ifError(r.error);
  assert.equal(r.signal,null);
  return {status:r.status,stdout:r.stdout,stderr:r.stderr};
};
function portable(t){
  const root=fs.mkdtempSync(join(tmpdir(),"rowtrail-"));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const app=join(root,entry);
  const first=run(builder,["--out",app]);
  assert.equal(first.status,0,first.stderr);
  assert.deepEqual(fs.readFileSync(app),build());
  return app;
}
test("a download is reproducible, verifies without running it and cannot overwrite a file",t=>{
  const app=portable(t);
  const body=fs.readFileSync(app,"utf8");
  assert.match(body,/MIT License/);
  assert.doesNotMatch(body,/\brequire\(\s*["']\.|\b__dirname\b|\beval\(/);
  assert.equal(run(builder,["--check",app]).status,0);
  assert.equal(run(builder,["--out",app]).status,2);
  fs.writeFileSync(app,body.slice(0,-1)+"x");
  assert.equal(run(builder,["--check",app]).status,1);
  assert.equal(run(builder,["--out",app]).status,2);
  assert.equal(fs.readFileSync(app,"utf8"),body.slice(0,-1)+"x");
});

test("try the booking proof without input files, then apply the same edits to real CSVs",t=>{
  const app=portable(t);
  const original=join(__dirname,"merge.cjs");
  const input=["base","left","right"].map(id=>join(__dirname,"examples/merge/"+id+".csv"));
  const rules=["--key","booking","--unique","studio","--unique","hour"];
  for(const [locked,loss] of [[[],2],[["--keep","5"],3],[["--keep","2","--keep","5"],undefined]]){
    const flags=[...locked,"--format","proof"];
    const sample=["--merge","--example",...flags];
    const paper=run(original,[...input,...rules,...flags]);
    assert.equal(paper.status,0);
    assert.equal(JSON.parse(paper.stdout).loss,loss);
    assert.equal(JSON.parse(paper.stdout).status,loss===undefined?"blocked":"optimal");
    assert.doesNotMatch(paper.stdout,/B4|Mira|Pine|14:00|hour|lead|studio/);
    assert.deepEqual(run(source,sample),paper);
    assert.deepEqual(run(app,sample),paper);
    assert.deepEqual(run(app,["--merge",...input,...rules,...flags]),paper);
  }
  const probe=run(app,["--merge","--example","--probe","5"]);
  assert.equal(JSON.parse(probe.stdout).delta.extra,1);
  assert.equal(run(app,["--merge","--example","--check"]).status,1);
  const help=run(app,["--merge","--help"]);
  assert.match(help.stdout,/rowtrail\.cjs --merge/);
  assert.doesNotMatch(help.stdout,/node merge\.cjs/);
});

test("sample mode rejects mixed inputs, changed rules and disk output",t=>{
  const app=portable(t);
  for(const args of [["--output","out.txt"],["file"],["--format","xlsx"],["--format","csv"],
    ["--accept"],["--replay","file"],["--key","id"],["--example"],["--probe","1","--format","review"]]){
    assert.equal(run(app,["--merge","--example",...args]).status,2,String(args));
  }
  assert.deepEqual(fs.readdirSync(require("node:path").dirname(app)),[entry]);
});

test("run XLSX comparison, replay and three-way text-only XLSX output away from the checkout",t=>{
  const app=portable(t);
  const body=fs.readFileSync(app,"utf8");
  assert.match(body,/saxes 6\.0\.0[\s\S]*ISC License[\s\S]*xmlchars 2\.2\.0[\s\S]*Louis-Dominique Dubeau/);
  const inventory=join(__dirname,"examples/inventory.xlsx");
  const compare=[inventory,inventory,"--sheet-before","Before","--sheet-after","After","--key","sku"];
  for(const args of [["--list-sheets",inventory],compare,
      ["--replay",join(__dirname,"examples/inventory.case.json"),"--format","markdown","--check"]]){
    const files=run(source,args);
    assert.notEqual(files.status,2,files.stderr);
    assert.deepEqual(run(app,args),files);
  }
  const book=join(__dirname,"examples/merge/studio.xlsx");
  const flags=[book,book,book,"--sheet-base","Base","--sheet-a","A","--sheet-b","B",
    "--key","booking","--unique","studio","--unique","hour","--format","xlsx","--accept"];
  const folder=require("node:path").dirname(app);
  const a=join(folder,"a.xlsx"),b=join(folder,"b.xlsx");
  assert.equal(run(join(__dirname,"merge.cjs"),[...flags,"--output",a]).status,0);
  const r=run(app,["--merge",...flags,"--output",b]);
  assert.equal(r.status,0,r.stderr);
  assert.deepEqual(fs.readFileSync(a),fs.readFileSync(b));
  assert.equal(run(app,["--merge",...flags,"--output",b]).status,2);
});
