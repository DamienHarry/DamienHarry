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
const baseline="examples/baseline.json";
test("compare a HAR with a timing report and enforce both relative limits",()=>{
  const r=run(har,"--baseline",baseline,"--max-span-increase","430","--max-wait-increase","230","--strict");
  assert.equal(r.status,0);
  const c=JSON.parse(r.stdout);
  assert.equal(c.delta.span,430);
  for(const args of [["--max-span-increase","429"],["--max-wait-increase","229"]]){
    const fail=run("--baseline",baseline,har,...args);
    assert.equal(fail.status,1);
    assert.equal(fail.stdout,r.stdout);
    assert.equal(run(baseline,"--baseline",har,...args).status,0);
  }
  assert.match(run(har,"--baseline",baseline,"--format","markdown","--zh").stdout,/单请求等待.*\+230/);
  assert.equal(run(baseline,"--baseline",har,"--max-wait","480").status,0);
  const html=fs.readFileSync(join(__dirname,"index.html"),"utf8");
  const script=id=>html.split('id="'+id+'">')[1].split("</script>")[0];
  const {Silhouette:h,Report:report}=vm.runInNewContext(script("engine")+"\n"+script("reports")+";({Silhouette,Report})");
  const b=JSON.parse(script("prior")),demo=JSON.parse(script("sample"));
  assert.deepEqual(c,JSON.parse(JSON.stringify(h.compare(b,demo))));
  assert.equal(run(har,"--baseline",baseline,"--format","markdown").stdout,report.changes(b,demo));
});
test("a comparison rejects unsupported formats, unpaired limits and ambiguous baselines",()=>{
  for(const options of [["--baseline"],["--baseline","--zh"],["--baseline",baseline,"--baseline",har],
    ["--max-wait-increase","1"],["--max-span-increase","3"],["--baseline",baseline,"--max-span-increase","1.1"],
    ["--baseline",baseline,"--format","json"],["--baseline",baseline,"--format","html"],
    ["--baseline","SECRET_PATH_CANARY"]]){
    const r=run(har,...options);assert.equal(r.status,2);assert.equal(r.stdout,"");
    assert.doesNotMatch(r.stderr,/SECRET_PATH_CANARY/);
  }
});
test("missing measurements in either capture cannot pass the relevant budget",()=>{
  const dir=fs.mkdtempSync(join(require("node:os").tmpdir(),"silhouette-baseline-"));
  const file=join(dir,"earlier.har");
  try{
    for(const kind of ["skipped","wait","status"]){
      const raw=JSON.parse(require("./examples/create.cjs"));
      if(kind==="skipped")delete raw.log.entries[0].time;
      if(kind==="wait")delete raw.log.entries[1].timings.wait;
      if(kind==="status")delete raw.log.entries[2].response.status;
      fs.writeFileSync(file,JSON.stringify(raw));
      for(const args of [[har,"--baseline",file],[file,"--baseline",har]]){
        assert.equal(run(...args,"--strict").status,1);
        assert.equal(run(...args,"--max-wait-increase","3000").status,kind==="status"?0:1);
        assert.equal(run(...args,"--max-span-increase","3000").status,kind==="skipped"?1:0);
      }
    }
  }finally{if(fs.existsSync(file))fs.unlinkSync(file);fs.rmdirSync(dir);}
});
