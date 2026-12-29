"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {spawnSync}=require("node:child_process");
const vm=require("node:vm");
const core=require("./src/core.js");
const run=(...args)=>spawnSync(process.execPath,["rowtrail.cjs",...args],{cwd:__dirname,encoding:"utf8",timeout:10000});
const files=["examples/before.csv","examples/after.csv"];
test("CLI exits distinguish a clean check, a difference and an error",()=>{
  const same=run(files[0],files[0],"--key","sku","--check");
  assert.equal(same.status,0);
  const r=run(...files,"--key","sku","--check");
  assert.equal(r.status,1);
  assert.equal(JSON.parse(r.stdout).changed,4);
  assert.doesNotMatch(r.stdout,/RB-|sku|warehouse|stock|price|Inventory/i);
  const invalid=run(...files,"--key","bad","--check");
  assert.equal(invalid.status,2);
  assert.equal(invalid.stdout,"");
});
test("CLI honors saved rules, counts only markdown and explicit details",()=>{
  const r=run(...files,"--rules","examples/stock-rules.json");
  assert.equal(r.status,0);
  assert.equal(JSON.parse(r.stdout).changed,3);
  const md=run(...files,"--key","sku","--ignore","price","--format","markdown");
  assert.equal(md.status,0);
  assert.doesNotMatch(md.stdout,/RB-|sku|warehouse|price/);
  assert.match(md.stdout,/5 changed cells/);
  const detail=run(...files,"--key","sku","--format","details");
  assert.equal(JSON.parse(detail.stdout).rows[0].key[0],"RB-408");
  assert.deepEqual(JSON.parse(run(...files,"--suggest").stdout)[0].keys,["sku"]);
});
test("invalid argument combinations and files produce errors",()=>{
  for(const args of [[],["--key"],["--key","sku","--rules","x"],["--suggest","--check"],
      ["--key","sku","--format","typo"],["--nope"],["--rules","examples/before.csv"]])
    assert.equal(run(...files,...args).status,2);
  const badFile=run("SECRET_filename","a","--key","a");
  assert.equal(badFile.status,2);assert.doesNotMatch(badFile.stderr,/SECRET/);
});
test("the distributed page is rebuilt from source with identical sample output",()=>{
  const html=readFileSync(join(__dirname,"index.html"),"utf8").replace(/\r\n/g,"\n");
  assert.equal(html,require("./build.cjs")());
  const code=html.split('<script id="engine">')[1].split("</script>")[0];
  const rt=vm.runInNewContext(code+";RowTrail");
  const sample=JSON.parse(html.split('type="application/json">')[1].split("</script>")[0]);
  const r=rt.compare(rt.parse(sample.before),rt.parse(sample.after),rt.recipe(["sku"]));
  const browser=JSON.parse(JSON.stringify(rt.summary(r)));
  assert.deepEqual(browser,JSON.parse(run(...files,"--key","sku").stdout));
  assert.equal(rt.markdown(r),core.markdown(r));
  new vm.Script(html.split("<script>")[1].split("</script>")[0]);
});
test("share a numeric-only case, replay it without original files, and keep normal exit semantics",()=>{
  const p="examples/inventory.case.json";
  const saved=run(...files,"--key","sku","--format","case");
  assert.equal(saved.status,0);
  assert.equal(saved.stdout.trim(),readFileSync(join(__dirname,p),"utf8").trim());
  const replay=run("--replay",p,"--check");
  assert.equal(replay.status,1);
  assert.deepEqual(JSON.parse(replay.stdout),JSON.parse(run(...files,"--key","sku").stdout));
  assert.equal(run("--replay",p,"--format","case").stdout,saved.stdout);
  assert.doesNotMatch(run("--replay",p,"--format","details").stdout,/RB-|sku|warehouse|price/);
  for(const args of [["--key","sku"],["--suggest"],["--delimiter","comma"],["--rules",p],files,["--trim"]]){
    assert.equal(run("--replay",p,...args).status,2);
  }
  assert.equal(run("--replay","examples/stock-rules.json").status,2);
});
