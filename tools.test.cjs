"use strict";
// Run: node --test tools.test.cjs
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const vm=require("node:vm");
const html=readFileSync(join(__dirname,"tools.html"),"utf8");
const core=html.split('<script id="catalog">')[1].split("</script>")[0];
new vm.Script(html.split("<script>")[1].split("</script>")[0]);
const {catalog,categories,readFilter,prepare,search}=vm.runInNewContext(
  core+";({catalog,categories,readFilter,prepare,search})"
);
const ids=(...args)=>Array.from(search(...args),entry=>entry.id);
test("catalog entries are unique and usable in both languages",()=>{
  for(const key of ["name","id","repo"])assert.equal(new Set(catalog.map(item=>item[key])).size,catalog.length);
  for(const p of catalog){
    assert.ok(p.en&&p.cn);
    assert.ok(/[\u4e00-\u9fff]/.test(p.cn));
    assert.ok(search(p.name).some(m=>p.id===m.id),p.name);
    assert.ok(search(p.id.replace(/^@/,"")).some(m=>p.id===m.id),p.id);
    assert.ok(ids("",p.section).includes(p.id));
  }
});
test("only project or repository links are generated",()=>{
  for(const p of catalog){
    assert.match(p.repo,/^https:\/\/github\.com\/DamienHarry\/(DamienHarry\/tree\/main\/projects\/)?[a-z0-9-]+$/);
    if(p.live)assert.equal(p.live,"https://damienharry.github.io/"+p.id+"/");
    if(p.file){
      assert.ok(p.live);
      assert.match(p.release,/\/releases\/tag\/v\d+\.\d+\.\d+$/);
      const tag=p.release.split("/").pop();
      assert.equal(p.file,p.repo+"/releases/download/"+tag+"/"+p.id+".html");
    }
  }
  for(const bad of ["https://example.org","@../../oops","a?x","@","a b","/x","x#ref"])
    assert.throws(()=>prepare(["ai",bad,"name","description","标题","terms"]));
  assert.throws(()=>prepare(["all","good","name","guide","标题","words"]));
  assert.throws(()=>prepare(["ai","good","name","guide","标题","words","../../"]));
});
test("the same examples can be found in Chinese, English and full-width input",()=>{
  assert.equal(ids("ChatGPT JSON")[0],"chat-export-branch-reader");
  assert.equal(ids("跨分支")[0],"chat-export-branch-reader");
  assert.equal(ids("  .IpYnb  diff")[0],"ipynb-diff-desk");
  assert.equal(ids("Jupyter 对比")[0],"ipynb-diff-desk");
  assert.equal(ids("ＳＲＴ   合并")[0],"bilingual-subtitle-weaver");
  assert.deepEqual(ids("srt"),ids("ＳＲＴ"));
  assert.equal(ids("双语字幕")[0],"bilingual-subtitle-weaver");
  assert.ok(ids("引用").includes("duet-evidence"));
  assert.ok(!ids("diff").includes("canopy-census"));
  assert.deepEqual(ids("no-such-project-xyz"),[]);
});
test("each access filter is the intersection of task, category and access",()=>{
  for(const group of Object.keys(categories))for(const input of ["","csv","json","chat","笔记","subtitle"]){
    const inGroup=ids(input,group);
    const expected=field=>inGroup.filter(k=>catalog.find(x=>x.id===k)[field]);
    assert.deepEqual(ids(input,group,"offline"),expected("file"));
    assert.deepEqual(ids(input,group,"browser"),expected("live"));
  }
  assert.ok(ids("","media","offline").includes("bilingual-subtitle-weaver"));
  assert.deepEqual(ids("","media","offline").filter(x=>x==="subtitle-offset-studio"),[]);
});
test("bookmarks accept known categories and modes only",()=>{
  const values=hash=>Object.values(readFilter(hash));
  assert.deepEqual(values("#media/browser"),["media","browser"]);
  assert.deepEqual(values("#all/offline"),["all","offline"]);
  assert.deepEqual(values("#__proto__/constructor"),["all","any"]);
  assert.deepEqual(values("#constructor/unknown"),["all","any"]);
  assert.deepEqual(values(""),["all","any"]);
});
test("all labels and controls have corresponding unique HTML IDs",()=>{
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  const seen=new Set(ids);
  assert.equal(ids.length,seen.size);
  for(const [,key] of html.matchAll(/\$\("([^"]+)"\)/g))assert.ok(seen.has(key),key);
});
