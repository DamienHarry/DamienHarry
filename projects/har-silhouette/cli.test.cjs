"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const {join}=require("node:path");
const {spawnSync}=require("node:child_process");
const vm=require("node:vm");
const har="examples/demo.har";
const run=(...args)=>spawnSync(process.execPath,["silhouette.cjs",...args],{cwd:__dirname,encoding:"utf8",timeout:10000});
test("CI budget thresholds are inclusive and failed checks still emit the summary",()=>{
  assert.equal(run(har,"--max-errors","1","--max-wait","710","--strict").status,0);
  for(const args of [["--max-errors","0"],["--max-wait","709"]]){
    const r=run(har,...args);assert.equal(r.status,1);assert.equal(JSON.parse(r.stdout).p95Wait,710);
  }
});
test("invalid input errors omit paths and raw data",()=>{
  for(const args of [[har,"--format","x"],[har,"--max-wait","-1"],["SYNTHETIC_CANARY"],[],
                    ["LICENSE"],[har,"--strict","--strict"]]){
    const r=run(...args);assert.equal(r.status,2);
    assert.doesNotMatch(r.stderr,/SYNTHETIC_CANARY|MIT License/);
    assert.equal(r.stdout,"");
  }
});
test("example and all report formats have browser/CLI parity",()=>{
  const html=fs.readFileSync(join(__dirname,"index.html"),"utf8").replace(/\r\n/g,"\n");
  assert.equal(html,require("./build.cjs")());
  const script=id=>html.split('id="'+id+'">')[1].split("</script>")[0];
  const {Silhouette:h,Report:r}=vm.runInNewContext(script("engine")+"\n"+script("reports")+";({Silhouette,Report})");
  const demo=JSON.parse(script("sample"));
  assert.equal(run(har,"--format","json").stdout.trim(),JSON.stringify(demo));
  assert.deepEqual(JSON.parse(run(har).stdout),JSON.parse(JSON.stringify(h.totals(demo))));
  assert.equal(run(har,"--format","html","--zh").stdout,r.html(demo,true));
  assert.equal(run(har,"--format","markdown").stdout,r.markdown(demo));
  new vm.Script(html.split("<script>")[1].split("</script>")[0]);
});
test("the limit checks require full coverage, even with generous budgets",()=>{
  const folder=fs.mkdtempSync(join(require("node:os").tmpdir(),"silhouette-incomplete-"));
  const path=join(folder,"test.har");
  try{
    const raw=JSON.parse(require("./examples/create.cjs"));
    delete raw.log.entries[0].timings.wait;
    delete raw.log.entries[1].response.status;
    fs.writeFileSync(path,JSON.stringify(raw));
    for(const args of [["--strict"],["--max-errors","20"],["--max-wait","2000"]])
      assert.equal(run(path,...args).status,1);
    assert.equal(run(path).status,0);
  }finally{
    if(fs.existsSync(path))fs.unlinkSync(path);
    fs.rmdirSync(folder);
  }
});
