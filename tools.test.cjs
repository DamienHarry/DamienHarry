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
const {catalog,categories,readFilter,languageFromHash,prepare,search,classify,inspectNames,rankFormats,formats,demoTarget,firstCommand,bookingExample}=vm.runInNewContext(
  core+";({catalog,categories,readFilter,languageFromHash,prepare,search,classify,inspectNames,rankFormats,formats,demoTarget,firstCommand,bookingExample})"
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
    if(p.embedded) {
      const prefix=["rowtrail","har-silhouette"].includes(p.slug)?"":"DamienHarry/tree/main/projects/";
      assert.equal(p.repo,"https://github.com/DamienHarry/"+prefix+p.id.slice(1));
      assert.ok(readFileSync(join(__dirname,"projects",p.id.slice(1),"README.md"),"utf8").trim());
      if(p.live){
        assert.equal(p.live,"https://damienharry.github.io/DamienHarry/projects/"+p.id.slice(1)+"/");
        assert.equal(p.file,p.live+"index.html");
        assert.equal(p.release,"");
        assert.ok(readFileSync(join(__dirname,"projects",p.id.slice(1),"index.html"),"utf8").includes("<html"));
      } else assert.equal(p.file,"");
      continue;
    }
    const gallery=["fieldatlas","cueharbor","streamloom","maskpair","suite-delta","buildslip","duet-evidence","heading-bridge","omitmap","lagproof","pluraldeck","papertrail-bridge","rehearsal-delta","yieldtrace"].includes(p.id);
    if(p.live)assert.equal(p.live,"https://damienharry.github.io/"+(gallery?"DamienHarry/demos/":p.id==="source-shelf-browser"?"DamienHarry/projects/":"")+p.id+"/");
    if(gallery||p.id==="phase-loom"){
      assert.equal(p.file,"https://damienharry.github.io/DamienHarry/demos/"+p.id+"/index.html");
      const raw=readFileSync(join(__dirname,"demos",p.id,"index.html"),"utf8");
      assert.ok(raw.includes("<html"));
      assert.doesNotMatch(raw,/<script[^>]*\bsrc=|<link rel="stylesheet"/i);
    }else if(p.file)assert.equal(p.file,p.live+"index.html");
    if(p.release)assert.match(p.release,/\/releases\/tag\/v\d+\.\d+\.\d+$/);
  }
  for(const bad of ["https://example.org","@../../oops","a?x","@","a b","/x","x#ref"])
    assert.throws(()=>prepare(["ai",bad,"name","description","标题","terms"]));
  assert.throws(()=>prepare(["all","good","name","guide","标题","words"]));
  assert.throws(()=>prepare(["ai","good","name","guide","标题","words","../../"]));
});
test("the same examples can be found in Chinese, English and full-width input",()=>{
  assert.equal(ids("ChatGPT JSON")[0],"chat-export-branch-reader");
  assert.equal(ids("跨分支")[0],"chat-export-branch-reader");
  assert.equal(ids("多线索")[0],"chat-export-branch-reader");
  assert.equal(ids("same path")[0],"chat-export-branch-reader");
  assert.equal(ids("  .IpYnb  diff")[0],"ipynb-diff-desk");
  assert.equal(ids("Jupyter 对比")[0],"ipynb-diff-desk");
  assert.equal(ids("Jupyter 审阅清单")[0],"ipynb-diff-desk");
  assert.equal(ids("ipynb saved results")[0],"ipynb-diff-desk");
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
    assert.deepEqual(ids(input,group,"cli"),expected("cli"));
  }
  assert.ok(ids("","media","offline").includes("bilingual-subtitle-weaver"));
  assert.ok(ids("","media","offline").includes("subtitle-offset-studio"));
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

test("extension and export-name recognition never depends on file contents",()=>{
  const samples={
    "report.HAR":"har","private.HAR.JSON":"har","Ｃ：＼数据．ＣＳＶ":"csv",
    "conversations-004.json":"chat","CONVERSATION.JSON":"chat","conversations_1.json":"chat",
    "archive.tsv":"tsv","实验.IPYNB":"ipynb",".vtt":"vtt","one.webvtt":"vtt","a.markdown":"md",
    "folder.har/note.json":"json","report.csv.exe":null,"payload.__proto__":null,"abc.chat":null,
    "capture.rar.zip":null,"no suffix":null,"README":null
  };
  for(const [name,kind] of Object.entries(samples))assert.equal(classify(name),kind,name);
  const files=Object.keys(samples).map(name=>new Proxy({name},{get(t,key){
    if(key!=="name")throw Error("unexpected read of "+String(key));
    return t.name;
  }}));
  const summary=inspectNames(files);
  assert.equal(summary.unknown,6);
  assert.deepEqual(Array.from(summary.types),["har","csv","chat","tsv","ipynb","vtt","md","json"]);
  assert.doesNotMatch(JSON.stringify(summary),/private|report|数据|004/);
  assert.equal(inspectNames(Array(71).fill({name:"test.csv"})).extra,7);
});
test("suggestions have real targets, favor multi-format matches and respect other filters",()=>{
  for(const [key,values] of Object.entries(formats)){
    assert.equal(new Set(values).size,values.length,key);
    assert.deepEqual(Array.from(rankFormats(catalog,[key]),p=>p.id),Array.from(values));
  }
  const recommend=(keys,q="",group="all",where="any")=>Array.from(rankFormats(search(q,group,where),keys),p=>p.id);
  assert.equal(recommend(["srt","vtt"])[0],"bilingual-subtitle-weaver");
  assert.equal(recommend(["csv","tsv"])[0],"@rowtrail");
  for(const ext of ["csv","tsv"]) {
    assert.equal(recommend([ext,classify("README.md")])[0],"csv-markdown-workbench");
    assert.equal(recommend([ext,"md"],"","all","offline")[0],"csv-markdown-workbench");
  }
  assert.equal(ids("发布规则")[0],"csv-markdown-workbench");
  for(const f of ["saved.jsonld","highlights.moved.JSONLD","annotations.json","highlights (2).json"]){
    assert.equal(classify(f),"jsonld");
    assert.deepEqual(recommend([classify(f)]),["duet-evidence"]);
  }
  assert.equal(classify("other.annotations.json"),"json");
  assert.equal(recommend(["txt","md"])[0],"duet-evidence");
  assert.equal(ids("重复引文")[0],"duet-evidence");
  assert.equal(ids("README CSV")[0],"csv-markdown-workbench");
  assert.deepEqual(recommend([classify("库存.XLSX")]),["@rowtrail","lagproof"]);
  assert.deepEqual(ids("．ＸＬＳＸ"),["@rowtrail","lagproof"]);
  assert.equal(classify("report.xlsm"),null);
  assert.deepEqual(recommend(["har"]),["@har-silhouette","llm-stream-inspector"]);
  assert.deepEqual(recommend([classify("streams.har.json")],"","ai"),["llm-stream-inspector"]);
  assert.deepEqual(recommend([classify("split.case.json")]),["llm-stream-inspector"]);
  assert.equal(classify("unknown.case.json"),"json");
  assert.equal(classify("x.harpack"),null);
  assert.equal(classify("x.splitcase"),null);
  assert.deepEqual(ids("HAR SSE"),["llm-stream-inspector"]);
  assert.deepEqual(ids("分块乱码"),["llm-stream-inspector"]);
  for(const name of ["capture.har.zip","request.HAR.GZ","trace.zip","run-Trace-3.zip","0-trace.network","run.network.gz","two-runs.zip"]){
    assert.equal(classify(name),"harpack");
    assert.deepEqual(recommend([classify(name)]),["@har-silhouette"]);
  }
  for(const name of ["stacktrace.zip","trace.tar.gz","archive.gz","two-runs.zip.bak"])assert.equal(classify(name),null);
  assert.deepEqual(ids("trace.zip"),["@har-silhouette"]);
  assert.deepEqual(ids(".har.gz"),["@har-silhouette"]);
  assert.deepEqual(ids("Playwright trace"),["@har-silhouette"]);
  assert.deepEqual(recommend([classify("pair-A.PNG")]),["maskpair"]);
  assert.equal(ids("截图对比")[0],"maskpair");
  assert.equal(ids("测试报告")[0],"suite-delta");
  assert.equal(ids("playwright")[0],"suite-delta");
  assert.equal(classify("archive.playwright"),null);
  for(const query of ["JUnit XML","pytest","surefire"])assert.equal(ids(query)[0],"suite-delta");
  for(const name of ["JUnit.xml","android.junit.XML","TEST-junit-jupiter.xml","test-package.Cart.xml",
    "pytest-results.xml","before.PYTEST.xml","vitest.xml","GTEST.xml","surefire-report.XML"]){
    assert.equal(classify(name),"junit",name);
    assert.deepEqual(recommend([classify(name)]),["suite-delta"]);
  }
  for(const name of ["draft.xml","feed.xml","notjunit.xml","program.junit","junit.xml.exe","TEST-.xml"])
    assert.equal(classify(name),null,name);
  for(const name of ["Playwright.json","checks.playwright.json","playwright-report.JSON","BASE_PLAYWRIGHT_RESULTS.json"]){
    assert.equal(classify(name),"playwright");
    assert.deepEqual(recommend([classify(name)]),["suite-delta","json-pointer-diff"]);
  }
  assert.ok(recommend(["json"]).includes("suite-delta"));
  assert.equal(ids("覆盖率")[0],"buildslip");
  for(const name of ["coverage-summary.json","private.COVERAGE-SUMMARY.JSON","lighthouse.json","lighthouse-report-1.json","web.lighthouse.2.json"]){
    assert.equal(classify(name),"build");
    assert.deepEqual(recommend([classify(name)]),["buildslip","json-pointer-diff"]);
  }
  assert.equal(classify("notlighthouse.json"),"json");
  assert.equal(classify("coverage-final.json"),"build");
  for(const file of ["lcov.info","coverage.info","current.INFO","code.lcov","change.diff","shell.patch"]){
    assert.deepEqual(recommend([classify(file)]),["buildslip"]);
  }
  assert.equal(classify("project.info"),null);
  assert.equal(classify("notcoverage-final.json"),"json");
  assert.equal(ids("LCOV")[0],"buildslip");
  assert.equal(ids("新增行覆盖率")[0],"buildslip");
  assert.equal(classify("notes.build"),null);
  assert.ok(recommend(["json"]).includes("buildslip"));
  assert.deepEqual(recommend([classify("lecture.WEBM")]),["@vscode-video-margins"]);
  assert.ok(recommend(["csv"],"稀释曲线").includes("@transect-diversity"));
  assert.ok(recommend(["csv"],"signal").includes("@close-to-close-audit"));
  assert.ok(recommend(["json"],"标签").includes("@cc-switch-inventory"));
  assert.deepEqual(recommend(["ipynb"],"","all","browser"),["ipynb-diff-desk"]);
  assert.deepEqual(recommend(["csv"],"","all","offline"),["@rowtrail","csv-markdown-workbench","lagproof","close-price-lab","yieldtrace","subtitle-offset-studio"]);
  assert.deepEqual(recommend(["csv"],"","media","offline"),["subtitle-offset-studio"]);
  assert.equal(classify("two-cameras.OTIO"),"otio");
  assert.equal(classify("two-cameras.otioz"),null);
  assert.equal(ids("OpenTimelineIO")[0],"cutline-conform");
  assert.equal(ids("剪辑后校时")[0],"subtitle-offset-studio");
  assert.deepEqual(recommend(["otio"]),["cutline-conform"]);
  assert.deepEqual(recommend(["ics"]),["review-calendar-ics","rehearsal-delta"]);
  assert.deepEqual(recommend(["ics"],"","study","offline"),["review-calendar-ics","rehearsal-delta"]);
  for(const name of ["weekly-settings.json","weekly-settings (2).json","LOCAL-CHANGES.JSON"]){
    assert.equal(classify(name),"weeklyplan");
    assert.equal(recommend([classify(name)])[0],"rehearsal-delta");
  }
  assert.equal(classify("input.weeklyplan"),null);
  assert.equal(ids("跨时区")[0],"rehearsal-delta");
  assert.equal(ids("daylight saving")[0],"rehearsal-delta");
  for(const name of ["study-dates.json","review-plan (2).json","REVIEW-PLAN.JSON"]){
    assert.equal(classify(name),"studyplan");
    assert.equal(recommend([classify(name)])[0],"review-calendar-ics");
  }
  assert.equal(classify("study-sessions.json"),"journal");
  assert.equal(recommend(["journal"])[0],"study-session-ledger");
  assert.equal(classify("my.studyplan"),null);
  assert.equal(classify("txt.journal"),null);
  assert.equal(classify("personal-study-dates.json"),"json");
  assert.equal(ids("多科复习")[0],"review-calendar-ics");
  assert.equal(ids("导出学习日")[0],"study-session-ledger");
  assert.equal(recommend(["srt","otio"])[0],"cutline-conform");
  assert.equal(recommend(["csv","srt"])[0],"subtitle-offset-studio");
  assert.equal(recommend(["csv"],"losslesscut")[0],"subtitle-offset-studio");
  assert.deepEqual(recommend(["chat"],"","ai"),["chat-export-branch-reader"]);
  for(const name of ["ChatGPT-Export-2026.ZIP","openai_export.zip","branch-reader-example.zip","Conversations.zip"]){
    assert.equal(classify(name),"chatzip");
    assert.deepEqual(recommend([classify(name)]),["chat-export-branch-reader"]);
  }
  for(const name of ["notes.chatzip","report.zip","notchatgpt.zip","openai.zip.md.zip"])assert.equal(classify(name),null);
  assert.equal(ids("ChatGPT ZIP")[0],"chat-export-branch-reader");
  assert.deepEqual(recommend(["har"],"","media"),[]);
  assert.deepEqual(recommend(["unknown","constructor"]),ids(""));
  assert.deepEqual(ids(".har"),["@har-silhouette","llm-stream-inspector"]);
  assert.throws(()=>prepare(["code","@something","Name","Guide","简介","words","v1.0.0"]));
});
test("a saved site and its Markdown share a local link checker",()=>{
  const names=["private.md","guide.markdown","docs/One.HTML","试用网页.HTM"];
  const result=inspectNames(names.map(name=>({name})));
  assert.deepEqual(Array.from(result.types),["md","html"]);
  assert.equal(result.unknown,0);
  assert.doesNotMatch(JSON.stringify(result),/private|试用网页|guide|One/);
  for(const keys of [["md"],["html"],["md","html"]]){
    assert.equal(rankFormats(search("","code","offline"),keys)[0].id,"heading-bridge");
  }
  for(const q of ["锚点","页内链接","Markdown HTML","pandoc"])assert.equal(ids(q)[0],"heading-bridge");
});
test("a backup, private map and full review lead to the standalone notebook",()=>{
  const files=["source-shelf.backup.json","KEEP-PRIVATE.return-map (2).JSON","duet-report.json","research-review.json"];
  const result=inspectNames(files.map(name=>({name})));
  assert.deepEqual(Array.from(result.types),["shelf"]);
  assert.equal(rankFormats(search("","study","offline"),result.types)[0].id,"source-shelf-browser");
  assert.equal(classify("notes.shelf"),null);
  assert.equal(classify("my-research-review.json"),"json");
  assert.ok(!JSON.stringify(result).includes("PRIVATE"));
  for(const word of ["Zotero","对照文件","参考文献","CSL JSON"])assert.equal(ids(word)[0],"source-shelf-browser");
});
test("all file matches stay local and user strings stay out of navigation",()=>{
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/new FileReader|\.arrayBuffer\s*\(|\.stream\s*\(|\.text\s*\(|localStorage|sessionStorage|indexedDB|innerHTML\s*=/);
  for(const line of html.split("\n").filter(line=>/location\.(?:hash|href)\s*=[^=]/.test(line)))assert.ok(!/routing|q"\)|name|classify|file/.test(line));
  assert.ok(catalog.find(p=>p.id==="antigravity-family-pulse").en.includes("fork"));
  const liveFolders=catalog.filter(p=>(p.embedded || p.slug==="source-shelf-browser") && p.live);
  for(const tool of liveFolders){
    const path=join(__dirname,"projects",tool.slug);
    for(const filename of ["LICENSE","README.zh-CN.md","index.html","README.md"]){
      assert.ok(readFileSync(join(path,filename),"utf8").trim());
    }
  }
});

test("npm lockfiles route to OmitMap and counts go to BuildSlip without retaining paths",()=>{
  const names=["path/package-lock.json","C:\\private\\PACKAGE-LOCK (2).JSON","package-lock.v3.json",
    "npm-shrinkwrap.json","ＰＡＣＫＡＧＥ－ＬＯＣＫ．ｊｓｏｎ","package-lock-before.json"];
  const files=names.map(name=>({name,get text(){throw new Error("Unexpected file read");}}));
  const result=inspectNames(files);
  assert.deepEqual(Array.from(result.types),["npmlock"]);
  assert.equal(result.unknown,0);
  assert.doesNotMatch(JSON.stringify(result),/private|before|v3|shrinkwrap/);
  assert.equal(rankFormats(search("","code","offline"),result.types)[0].id,"omitmap");
  for(const name of ["omitmap-counts.json","OMITMAP-counts (3).JSON","swap-counts.json"]){
    assert.equal(classify(name),"npmsummary");
    assert.equal(rankFormats(search("","code","offline"),[classify(name)])[0].id,"buildslip");
  }
  for(const name of ["memo.npmlock","x.npmsummary","package-lock.json.bak"])assert.equal(classify(name),null);
  for(const name of ["old-package-lock.json","package.json","pnpm-lock.json"])assert.equal(classify(name),"json");
  for(const term of ["package-lock.json","共享依赖","npm","开发依赖转入","锁文件"])assert.equal(ids(term)[0],"omitmap");
});

test("bibliographies and Pandoc document names lead to the key review without reading contents",()=>{
  const json=["references.json","relinked (2).JSON","manuscript.json","saved-csl.JSON","private.csl.json","private.csljson","notices-before.json"];
  const bib=["Lab.bib","paper.BIBLATEX","private.BibTeX"];
  const names=[...json,...bib].map(name=>({name,get text(){throw Error("no file reads");}}));
  const found=inspectNames(names);
  assert.deepEqual(Array.from(found.types),["csljson","bibliography"]);
  assert.equal(found.unknown,0);
  assert.doesNotMatch(JSON.stringify(found),/private|Lab|relinked/);
  const result=rankFormats(search("","ai","offline"),found.types);
  assert.equal(result[0].id,"papertrail-bridge");
  assert.ok(result[0].live.endsWith("/demos/papertrail-bridge/"));
  assert.equal(classify("draft.bibliography"),null);
  assert.equal(classify("draft.bib.json"),"json");
  assert.equal(classify("custom.csl"),null);
  for(const term of ["引用键","biblatex","doi","撤稿"])assert.ok(ids(term).includes("papertrail-bridge"));
});

test("recognize an explicit Session Lens handoff and keep generic plans generic",()=>{
  for(const filename of ["session-lens.plan.json","SESSION-PLAN (3).JSON","trading_plan.json","C:\\quotes\\sessions-plan.json"]){
    const id=classify(filename);
    assert.equal(id,"sessionplan");
    const match=(where)=>Array.from(rankFormats(search("","all",where),[id]),p=>p.id);
    assert.deepEqual(match("any"),["close-price-lab","closecast","json-pointer-diff"]);
    assert.deepEqual(match("offline"),["close-price-lab","json-pointer-diff"]);
  }
  assert.equal(classify("x.sessionplan"),null);
  assert.equal(classify("plan.json"),"json");
  assert.equal(classify("close-proof.json"),"json");
  for(const term of ["drawdown","回撤","收盘价","单日上限"])assert.equal(ids(term)[0],"close-price-lab");
});

test("review cases and raw stress-strain samples recommend the right viewer",()=>{
  for(const raw of ["strain-order.json","YIELDTRACE.case (5).json","C:\\private\\Strain_Order.JSON",
    "yieldtrace-branches.csv","yieldtrace-contacts (7).CSV","stress-strain.csv"]){
    const file={name:raw,get text(){throw Error("no reading of measurements");}};
    const found=inspectNames([file]);
    assert.deepEqual(Array.from(found.types),[raw.toLowerCase().endsWith(".csv")?"tensilecsv":"straincase"]);
    assert.equal(rankFormats(search("","all","offline"),found.types)[0].id,"yieldtrace");
    assert.ok(!JSON.stringify(found).includes(raw));
  }
  for(const q of ["330 MPa","proof stress","规定塑性延伸强度"])assert.equal(ids(q)[0],"yieldtrace");
  assert.equal(ids("采样顺序")[0],"strain-ledger");
  assert.equal(classify("curve.straincase"),null);
  assert.equal(classify("curve.tensilecsv"),null);
  assert.equal(classify("review.json"),"json");
  assert.equal(classify("yieldtrace-counts.json"),"json");
  assert.equal(classify("notes-strain-order.json"),"json");
  assert.ok(formats.json.includes("yieldtrace"));
});

test("recognize saved merge decisions using only the filename",()=>{
  for(const name of ["studio.plan.json","RowTrail-Decisions.plan (3).JSON","C:\\schedules\\rowtrail-decisions.plan.json"]){
    const info=inspectNames([{name,get text(){throw Error("unexpected file read");}}]);
    assert.deepEqual(Array.from(info.types),["rowplan"]);
    assert.equal(rankFormats(search("","code","offline"),info.types)[0].id,"@rowtrail");
    assert.doesNotMatch(JSON.stringify(info),/schedules|decisions|studio/i);
  }
  assert.equal(classify("sample.rowplan"),null);
  assert.equal(classify("other.plan.json"),"json");
  for(const q of ["三方合并","double booking","唯一组合"])assert.equal(ids(q)[0],"@rowtrail");
});

test("route only the named numerical proofs to the verifier without reading them",()=>{
  for(const name of ["studio.proof.json","RowTrail-Assignment.proof (3).JSON","C:\\Private\\booking.proof.json",
                     "desk.proof.json","blocked.proof.json","pinned.proof.json"]){
    const info=inspectNames([{name,get text(){throw Error("unexpected proof read");}}]);
    assert.deepEqual(Array.from(info.types),["rowproof"]);
    assert.equal(rankFormats(search("","code","offline"),info.types)[0].id,"buildslip");
    assert.doesNotMatch(JSON.stringify(info),/booking|private|studio|assignment|json/i);
  }
  assert.equal(classify("sample.rowproof"),null);
  assert.equal(classify("contract.proof.json"),"json");
  for(const q of ["maxHeldEdits","数值证明","numerical proof"])assert.equal(ids(q)[0],"buildslip");
});

test("historical replay and ordinary spreadsheet comparison remain separate recommendations",()=>{
  for(const raw of ["C:\\Data\\lagproof-shipping.xlsx","shipping.xlsx","LAGPROOF-EVENTS (3).CSV","rates-history.tsv","quote.events.csv","lagproof-changes.csv"]){
    const file={name:raw,get text(){throw Error("no table reads");}};
    const info=inspectNames([file]);
    assert.deepEqual(Array.from(info.types),["lagdata"]);
    assert.deepEqual(rankFormats(search("","code","offline"),info.types).map(p=>p.id).join(","),"lagproof,@rowtrail");
    assert.ok(!JSON.stringify(info).includes(raw));
  }
  for(const raw of ["lagproof-counts.json","LAGPROOF-COUNTS (3).JSON","C:\\Private\\LagProof-Counts.json"]){
    const info=inspectNames([{name:raw,get text(){throw Error("unexpected read");}}]);
    assert.deepEqual(Array.from(info.types),["lagcounts"]);
    assert.equal(rankFormats(search("","code","offline"),info.types)[0].id,"buildslip");
    assert.doesNotMatch(JSON.stringify(info),/Private|json/);
  }
  assert.equal(classify("lagproof-report.json"),"json");
  assert.equal(classify("file.lagcounts"),null);
  assert.equal(classify("file.lagdata"),null);
  assert.equal(classify("history.csv"),"csv");
  assert.equal(classify("shipping.xlsx.bak"),null);
  for(const query of ["asof","point in time","补录","历史回放","运费","available_at"])assert.equal(ids(query)[0],"lagproof");
  const app=catalog.find(x=>x.id==="lagproof");
  assert.equal(app.live,"https://damienharry.github.io/DamienHarry/demos/lagproof/");
  assert.ok(html.includes('id="art-lagproof"'));
});

test("ICU projects and replay fixtures open in PluralDeck, counts route to BuildSlip",()=>{
  const entries={
    pluralproject:["pluraldeck.json","C:\\Personal\\pluraldeck-compact-project.json","locker.pinned.json",
      "locker.narrow.json","locker.compact.json","PLURALDECK-SAVED-PROJECT (4).JSON","messages.pluraldeck.json",
      "pluraldeck-before.json","pluraldeck-after.json","PluralDeck-review (3).JSON",
      "alerts.before.json","alerts.after.json","alerts.review.json"],
    pluralfixtures:["pluraldeck-compact-fixtures.json","pluraldeck-saved-fixtures.json","locker.expected.json",
      "ＰｌｕｒａｌＤｅｃｋ－ＡＰＰＥＮＤ－ＦＩＸＴＵＲＥＳ．ＪＳＯＮ"],
    pluralcounts:["locker.counts.json","pluraldeck-counts.json","pluraldeck-counts (3).JSON",
      "pluraldeck-original.json","pluraldeck-fixed.json","pluraldeck-narrow.json",
      "pluraldeck-delta.json","alerts.delta.json","PluralDeck-delta (2).JSON","wording-original.json",
      "wording-reviewed.json","wording-fixed.json","wording-scope.json"]
  };
  for(const [kind,files] of Object.entries(entries)){
    const info=inspectNames(files.map(name=>({name,get size(){throw Error("metadata read");}})));
    assert.deepEqual(Array.from(info.types),[kind]);
    assert.doesNotMatch(JSON.stringify(info),/Personal|locker|\.json/i);
    assert.equal(rankFormats(search("","code","offline"),info.types)[0].id,kind==="pluralcounts"?"buildslip":"pluraldeck");
  }
  for(const key of Object.keys(entries))assert.equal(classify("test."+key),null);
  for(const key of ["pluraldeck-report.json","report.pluraldeck-counts.json","en.json","it.json","locker.json"])
    assert.equal(classify(key),"json");
  for(const q of ["ＩＣＵ","i18n","ICU MessageFormat","FormatJS","波兰语","复数","本地化","多语言","通知偏好","compare versions"])
    assert.equal(ids(q)[0],"pluraldeck",q);
  for(const q of ["pluraldeck-counts","minReachableBranches","maxMissedBranches","maxUnseenMessages","pluraldeck-delta","对比文案"])assert.equal(ids(q)[0],"buildslip");
  assert.ok(html.includes('id="art-pluraldeck"'));
});

test("StreamLoom separates UI messages, native tool calls and generic SSE by public type only",()=>{
  const app=catalog.find(p=>p.id==="streamloom");
  for(const q of ["Vercel AI SDK","SSE tool calls","Anthropic 参数","数字精度","丢失 编号"])
    assert.equal(ids(q)[0],app.id,q);
  for(const [names,kind,route] of [
    [["sdk-numbers.sse","sdk-strings.SSE","sdk-defaults (1).sse","ui-message-stream.sse","AI-sdk-ui.sse"],"uistream","sdk"],
    [["interleaved.sse","parcel-chat.sse","studio-messages.sse","tool-calls (3).sse"],"toolstream","compare"],
    [["private-sdk-numbers.sse","misc.sse","a.interleaved.sse"],"sse","inspect"]
  ]) {
    const r=inspectNames(names.map(name=>({name:"private/"+name,get data(){throw Error("contents");}})));
    assert.equal(r.types.join(","),kind);
    assert.ok(!JSON.stringify(r).includes("private"));
    const matches=rankFormats(search("","ai","offline"),r.types).map(p=>p.id);
    assert.equal(matches[0],kind==="sse"?"llm-stream-inspector":app.id);
    assert.equal(demoTarget(app,r.types,true),app.live+"#"+route+"-zh");
    assert.equal(demoTarget(app,r.types,false),app.live+"#"+route);
  }
  assert.equal(demoTarget(app,[],true),app.live+"#sdk-zh");
  assert.equal(classify("sdk-numbers.sse.txt"),"txt");
  assert.equal(classify("private.uistream"),null);
  assert.equal(classify("private.toolstream"),null);
  assert.ok(html.includes('id="art-streamloom"'));
});

test("notebook history searches and public examples link to the relevant state",()=>{
  const app=catalog.find(p=>p.slug==="ipynb-diff-desk");
  for(const [path,kind,route,query] of [
    ["fare-saved.ipynb","nbmissing","order","Jupyter 执行顺序"],
    ["fare-fresh (3).IPYNB","nbfresh","fresh","fresh run"],
    ["points.ipynb","nbpoints","points","two histories"],
    ["tax.IPYNB","nbtax","tax","Jupyter 逆序"]
  ]){
    const summary=inspectNames([{name:"private/"+path,get text(){throw Error("read notebook");}}]);
    assert.equal(summary.types.join(","),kind);
    assert.doesNotMatch(JSON.stringify(summary),/private|ipynb/);
    assert.equal(rankFormats(catalog,summary.types)[0].id,app.id);
    assert.equal(ids(query)[0],app.id,query);
    assert.equal(demoTarget(app,summary.types,true),app.live+"#"+route+"-zh");
    assert.equal(demoTarget(app,summary.types,false),app.live+"#"+route);
  }
  assert.equal(demoTarget(app,[],true,"Ｊｕｐｙｔｅｒ 执行顺序"),app.live+"#order-zh");
  assert.equal(demoTarget(app,[],false,"Jupyter counter"),app.live+"#order");
  assert.equal(demoTarget(app,["nbmissing","nbfresh"],false),app.live+"#order");
  assert.equal(demoTarget(app,["ipynb"],true),app.live);
  assert.equal(demoTarget(app,[],false,"Jupyter saved results"),app.live);
  assert.equal(classify("notebook-order (3).json"),"nbstats");
  assert.equal(classify("private-points.ipynb"),"ipynb");
  assert.equal(classify("secret.nbpoints"),null);
});

test("subtitle review routes use only public example names and task words",()=>{
  const app=catalog.find(p=>p.slug==="bilingual-subtitle-weaver");
  for(const [file,key,route,query] of [
    ["BIKE-en.srt","weavebike","cards","Anki cards"],
    ["bike-zh (2).vtt","weavebike","cards","字幕 制卡"],
    ["thanks-en.srt","weavethanks","thanks","两句谢谢"],
    ["lake-zh.vtt","weavelake","joined","webvtt 合并"],
    ["subtitle-pairs (4).json","weavepairs","cards","字幕配对"]
  ]){
    const summary=inspectNames([{name:"private/"+file,get text(){throw Error("read subtitles");}}]);
    assert.equal(summary.types.join(","),key);
    assert.doesNotMatch(JSON.stringify(summary),/private|\.srt|\.vtt/);
    assert.equal(rankFormats(catalog,summary.types)[0].id,app.id);
    assert.equal(ids(query)[0],app.id,query);
    assert.equal(demoTarget(app,summary.types,true),app.live+"#"+route+"-zh");
    assert.equal(demoTarget(app,summary.types,false),app.live+"#"+route);
  }
  assert.equal(demoTarget(app,[],true,"Ａｎｋｉ 卡片"),app.live+"#cards-zh");
  assert.equal(demoTarget(app,[],false,"timing drift"),app.live+"#drift");
  assert.equal(demoTarget(app,["srt","vtt"],true),app.live);
  assert.equal(classify("private-bike-en.srt"),"srt");
  assert.equal(classify("bike-en.vtt"),"vtt");
  assert.equal(classify("private-subtitle-pairs.json"),"json");
});

test("abridged quotations open their own review, separate from contiguous highlights",()=>{
  const app=catalog.find(p=>p.slug==="duet-evidence");
  for(const [query,route] of [["引文省略","gaps"],["ellipsis","gaps"],["two readings","readings"],
    ["two gaps","multigap"],["两处省略","multigap"],["断章取义","gaps"],["missing words","gaps"]]){
    assert.equal(ids(query)[0],app.id,query);
    assert.equal(demoTarget(app,[],true,query),app.live+"#"+route+"-zh");
    assert.equal(demoTarget(app,[],false,query),app.live+"#"+route);
  }
  assert.equal(classify("duet-omissions (2).JSON"),"duetcounts");
  assert.equal(classify("private/READINGS-ZH.txt"),"duetgaps");
  assert.equal(classify("notes.txt"),"txt");
  assert.equal(classify("private.duetgaps"),null);
  assert.equal(demoTarget(app,["duetcounts"],false),app.live+"#gaps");
  assert.equal(demoTarget(app,["duetgaps"],true),app.live+"#gaps-zh");
  assert.equal(demoTarget(app,["jsonld"],true),app.live);
});

test("draft questions open the relevant example without treating reports as manuscripts",()=>{
  const app=catalog.find(p=>p.slug==="papertrail-bridge");
  for(const [query,route] of [["compare drafts","drafts"],["draft comparison","drafts"],["重复段落","copies"],
    ["repeated paragraphs","copies"],["rekey","rekey"],["改键","rekey"],["论文出处","drafts"],["编号没变","drafts"]]){
    assert.equal(ids(query)[0],app.id,query);
    assert.equal(demoTarget(app,[],true,query),app.live+"#"+route+"-zh");
    assert.equal(demoTarget(app,[],false,query),app.live+"#"+route);
  }
  const s=inspectNames([{name:"private/DRAFT-PAIRINGS (2).json",get text(){throw Error("no private data");}}]);
  assert.doesNotMatch(JSON.stringify(s),/private|PAIRINGS/);
  assert.equal(s.types.join(","),"draftreport");
  assert.equal(classify("draft-counts.json"),"draftreport");
  assert.equal(classify("private-draft-pairings.json"),"json");
  assert.equal(classify("before.json"),"json");
  assert.equal(demoTarget(app,s.types,false),app.live+"#drafts");
  assert.equal(demoTarget(app,["csljson"],true),app.live);
  assert.equal(rankFormats(catalog,s.types)[0].id,"json-pointer-diff");
});

test("field notes, fixed breaks and study dates lead to different tools",()=>{
  const app=catalog.find(p=>p.slug==="fieldatlas");
  for(const [query,route] of [["分段学习","windows"],["study windows","windows"],["碎片时间","windows"],
    ["locked break","locked"],["锁定时段","locked"],["截止时段","early"],["挪一分钟","minute"],
    ["move a minute","minute"],["two labs","route"],["连续学习","route"]]){
    assert.equal(ids(query)[0],app.id,query);
    assert.equal(demoTarget(app,[],true,query),app.live+"#"+route+"-zh");
    assert.equal(demoTarget(app,[],false,query),app.live+"#"+route);
  }
  const info=inspectNames([{name:"private/FIELDATLAS-WINDOWS (3).json",get text(){throw Error("no body");}}]);
  assert.doesNotMatch(JSON.stringify(info),/private|FIELDATLAS/);
  assert.equal(info.types.join(","),"atlaswindows");
  assert.equal(classify("fieldatlas-windows.md"),"md");
  assert.equal(classify("study-dates.json"),"studyplan");
  assert.equal(demoTarget(app,info.types,true),app.live+"#windows-zh");
  assert.equal(demoTarget(app,["md"],false),app.live);
  assert.equal(rankFormats(catalog,info.types)[0].id,"json-pointer-diff");
  assert.equal(rankFormats(catalog,["studyplan"])[0].id,"review-calendar-ics");
});

test("ChatGPT export questions open an example without using a filename or search phrase in its URL",()=>{
  const app=catalog.find(p=>p.slug==="chat-export-branch-reader");
  for(const [query,route] of [
    ["Claude","claude"],["Anthropic","claude"],["混合导出","claude"],["chat_messages","claude"],
    ["two exports","rewind"],["旧回复","rewind"],["old answer","rewind"],["对比两次导出","rewind"],
    ["追踪旧词","rewritten"],["rewritten message","rewritten"],["same words","echo"],["相同文字","echo"],
    ["two clues","clues"],["多线索","clues"],["three clues","three"],["三条线索","three"]
  ]){
    assert.equal(ids(query)[0],app.id,query);
    assert.equal(demoTarget(app,[],true,query),app.live+"#"+route+"-zh");
    assert.equal(demoTarget(app,[],false,query+" PRIVATE"),app.live+"#"+route);
  }
  for(const [name,kind,route] of [["branch-changes.json","branchcounts","rewind"],["BRANCH-FOLLOW (2).json","branchsubset","rewritten"]]){
    const info=inspectNames([{name:"personal/"+name,get text(){throw Error("contents");}}]);
    assert.equal(info.types.join(","),kind);
    assert.doesNotMatch(JSON.stringify(info),/personal|.json/i);
    assert.equal(rankFormats(catalog,info.types)[0].id,"json-pointer-diff");
    assert.equal(demoTarget(app,info.types,false),app.live+"#"+route);
  }
  assert.equal(classify("private-branch-follow.json"),"json");
  assert.equal(demoTarget(app,["chat"],true),app.live);
});

test("language bookmarks are explicit, bounded and compatible with earlier categories",()=>{
  for(const lang of ["en","zh"]){
    assert.equal(languageFromHash("#"+lang),lang);
    for(const section of Object.keys(categories))for(const kind of ["any","offline","browser","cli"]){
      const hash="#"+section+"/"+kind+"/"+lang;
      assert.equal(languageFromHash(hash),lang);
      assert.deepEqual(Object.values(readFilter(hash)),[section,kind]);
    }
  }
  for (const hash of ["", "#media/browser","#private/any/zh","#zh/private", "#code/offline/zh/data","#all/offline/private","#__proto__/any/en"])
    assert.equal(languageFromHash(hash),null);
});
test("Anki correction links and hints never open a supplied filename",()=>{
  const app=catalog.find(x=>x.slug==="bilingual-subtitle-weaver");
  assert.equal(catalog.filter(x=>x.updates).length,1);
  assert.equal(app.updates,app.live+"updates.html");
  for(const query of ["update Anki cards","study baseline","Anki GUID","card edits","flashcard corrections","修订学习卡","修改卡片","复习记录"]){
    assert.equal(ids(query)[0],app.id,query);
    for (const cn of [true,false])assert.equal(demoTarget(app,[],cn,query),app.updates+(cn?"#zh":"#en"));
  }
  for(const name of ["study-cards.tsv","STUDY-baseline (3).TSV","study-stable.tsv"]){
    const summary=inspectNames([{name:"sensitive/"+name,get text(){throw Error("File read");}}]);
    assert.equal(summary.types.join(","),"weaveupdate");
    assert.doesNotMatch(JSON.stringify(summary),/sensitive|\.tsv|study-/);
    assert.equal(rankFormats(catalog,summary.types)[0].id,app.id);
    assert.equal(demoTarget(app,summary.types,false),app.updates+"#en");
  }
  assert.equal(classify("my-study-cards.tsv"),"tsv");
  assert.equal(classify("anki-corrections.txt"),"txt");
  assert.equal(demoTarget(app,[],false,"Anki cards"),app.live+"#cards");
  for(const file of ["README.md","README.zh-CN.md"]){
    const guide=readFileSync(join(__dirname,file),"utf8");
    assert.ok(guide.includes("]("+app.repo+"/releases/download/"+app.version+"/updates.html)"));
    assert.ok(guide.includes("]("+app.updates+(file==="README.md"?"#en":"#zh")+")"));
  }
});
test("open the matching merge example without changing existing run-order routes",()=>{
  const app=catalog.find(x=>x.slug==="ipynb-diff-desk");
  assert.equal(catalog.filter(x=>x.merge).length,1);
  assert.equal(app.merge,app.live+"merge.html");
  for(const [example,terms] of [
    ["loop",["order loop","git conflict","merge notebooks","Jupyter three way merge","nbmerge.json","合并笔记本","笔记本 三方合并","顺序循环"]],
    ["insert",["two insertions","同处插入"]],
    ["edit",["edit or delete","修改与删除"]]
  ]){
    for(const query of terms){
      assert.equal(ids(query)[0],app.id,query);
      for(const zh of [true,false])assert.equal(demoTarget(app,[],zh,query),app.merge+"#"+example+(zh?"-zh":""));
    }
  }
  for(const query of ["three way merge","三方合并"]){
    assert.ok(ids(query).includes("@rowtrail"));
    assert.ok(ids(query).includes(app.id));
    assert.equal(demoTarget(app,[],false,query),app.merge+"#loop");
  }
  assert.equal(demoTarget(app,["ipynb"],false,"run order"),app.live+"#order");
  for(const file of ["README.md","README.zh-CN.md"]){
    const guide=readFileSync(join(__dirname,file),"utf8");
    assert.ok(guide.includes("]("+app.repo+"/releases/download/"+app.version+"/merge.html)"));
    assert.ok(guide.includes("]("+app.merge+(file==="README.md"?"#loop":"#loop-zh")+")"));
  }
});
test("a merge bundle routes locally without opening it or retaining its name",()=>{
  const app=catalog.find(x=>x.slug==="ipynb-diff-desk");
  for(const name of ["private.nbmerge.json","private.NBMERGE (3).JSON"]){
    const result=inspectNames([{name:"sensitive/"+name,get text(){throw Error("file read");}}]);
    assert.equal(result.types.join(","),"nbmerge");
    assert.doesNotMatch(JSON.stringify(result),/sensitive|private|json/);
    assert.deepEqual(Array.from(rankFormats(catalog,result.types),p=>p.id),[app.id]);
    assert.equal(demoTarget(app,result.types,true),app.merge+"#loop-zh");
  }
  for(const name of ["notebook-merge-report.json","nbmerge.json","other-nbmerge.json"])assert.equal(classify(name),"json");
});
test("release links lead to tested versions of the three HTML tools",()=>{
  const releases=catalog.filter(p=>p.release);
  assert.equal(releases.length,3);
  for(const p of releases){
    assert.equal(p.version,p.slug==="ipynb-diff-desk"?"v1.2.0":"v1.3.0");
    assert.equal(p.release,p.repo+"/releases/tag/"+p.version);
  }
});
test("reach a guarded edit, a conflict or rehearsal padding from an English or Chinese clue",()=>{
  for (const [slug,task,terms] of [
    ["json-pointer-diff","drift",["wrong record","same old value","newer file","改错记录","旧值相同","三份文件"]],
    ["json-pointer-diff","collision",["JSON conflict","补丁冲突"]],
    ["json-pointer-diff","stops",["reorder array","调序"]],
    ["cueharbor","padding",["rehearsal clips","ferry","末班渡船","留白"]],
    ["cueharbor","duet",["opera","戏曲","行当"]]
  ]){
    const app=catalog.find(p=>p.slug===slug);
    for (const query of terms){
      assert.ok(ids(query).includes(slug),query);
      for(const lang of ["zh","en"])assert.equal(demoTarget(app,[],lang==="zh",query),app.live+"#"+task+"-"+lang);
    }
  }
  for (const [name,key,slug,task] of [
    ["replay-patch.json","replay","json-pointer-diff","drift"],
    ["replay-copy (1).JSON","replay","json-pointer-diff","drift"],
    ["LAST-FERRY (4).VTT","ferry","cueharbor","padding"],
    ["cueharbor-keep.csv","cuecuts","cueharbor","padding"]
  ]) {
    const type=classify(name);
    assert.equal(type,key);
    const app=rankFormats(search("","all","offline"),[type])[0];
    assert.equal(app.slug,slug);
    assert.equal(demoTarget(app,[type],false),app.live+"#"+task+"-en");
  }
  assert.equal(classify("private-replay-summary.json"),"json");
  assert.equal(classify("private-last-ferry.vtt"),"vtt");
});

test("both profile guides offer the same standalone releases as the catalog",()=>{
  for(const file of ["README.md","README.zh-CN.md"]){
    const guide=readFileSync(join(__dirname,file),"utf8");
    for(const p of catalog.filter(app=>app.release)){
      const url=p.repo+"/releases/download/"+p.version+"/"+p.slug+".html";
      assert.ok(guide.includes("]("+url+")"),file+" missing "+p.slug);
    }
  }
});

test("the privacy and replacement examples are directly searchable in both languages",()=>{
  for(const [slug,page,route,phrases] of [
    ["chat-export-branch-reader","live","mask",["mask variants","hidden space","missed name","摘录","全半角","零宽空格"]],
    ["bilingual-subtitle-weaver","updates","identity",["same counts","Anki replacement","recheck","笔记重建","标识变化"]]
  ]){
    const p=catalog.find(app=>app.slug===slug);
    for(const q of phrases){
      assert.ok(ids(q).includes(p.id),q);
      for(const zh of [false,true])assert.equal(demoTarget(p,[],zh,q),p[page]+"#"+route+(zh?"-zh":""));
    }
  }
});
test("the CLI filter offers six pinned downloads and fixed local examples",()=>{
  const entries=catalog.filter(p=>p.cli);
  assert.deepEqual(Array.from(entries,p=>p.slug),["rowtrail","buildslip","chat-export-branch-reader","bilingual-subtitle-weaver","ipynb-diff-desk","notebook-output-cleaner"]);
  for(const p of entries){
    const scripts={"chat-export-branch-reader":"compare.cjs","notebook-output-cleaner":"notebook-clean.pyz",
      "bilingual-subtitle-weaver":"updates.cjs","ipynb-diff-desk":"merge.cjs"};
    const expected=scripts[p.slug]||p.slug+".cjs";
    const version=p.release?p.version:"v0.1.0";
    assert.equal(p.cli.file,expected);
    assert.equal(p.cli.download,p.repo+"/releases/download/"+version+"/"+expected);
    assert.equal(p.cli.notes,p.repo+"/releases/tag/"+version);
    assert.ok(ids(expected,"all","cli").includes(p.id));
    assert.match(firstCommand(p,false),/^(node|python) [a-z.-]+ (demo|--demo|--demo --rows|--demo loop --witness|--merge --example --probe 5)$/);
    assert.equal(firstCommand(p,true),firstCommand(p,false)+(["buildslip","notebook-output-cleaner"].includes(p.slug)?" --zh":""));
  }
  assert.deepEqual(ids("claude","all","cli"),["chat-export-branch-reader"]);
  assert.equal(firstCommand(entries[2],true),"node compare.cjs --demo --rows");
  assert.deepEqual(ids("apply-reviewed","all","cli"),["notebook-output-cleaner"]);
  assert.equal(ids("命令行","all","cli").length,6);
  for(const p of catalog.filter(app=>app.cli)){
    assert.deepEqual(ids(p.cli.file.toUpperCase(),"all","cli"),[p.id]);
    assert.deepEqual(ids(p.cli.file),[p.id]);
  }
  assert.deepEqual(ids("merge.cjs","media","cli"),[]);
  assert.ok(ids("merge","all","cli").length>1);
  assert.ok(ids("recheck").includes("article-heading-map"));
  assert.deepEqual(ids("Anki recheck"),["bilingual-subtitle-weaver"]);
  assert.deepEqual(ids("updates.cjs","all","cli"),["bilingual-subtitle-weaver"]);
  assert.ok(!ids("notebook","all","offline").includes("notebook-output-cleaner"));
});

test("the two-tool walkthrough never puts search text or private file names on the command line",()=>{
  const options=[""," --keep 5"," --keep 2 --keep 5"];
  for(let i=0;i<options.length;i++)for(const zh of [false,true]){
    const x=bookingExample(i,zh);
    assert.equal(x.exit,i===0?0:1);
    assert.equal(x.command,"node rowtrail.cjs --merge --example"+options[i]+
      " --format proof | node buildslip.cjs --stdin --max-held 2 --check"+(zh?" --zh":""));
    assert.equal(/[\u4e00-\u9fff]/.test(x.expected),zh);
  }
  for(const n of [-1,3,null,"1","file.txt",0.1,NaN])assert.throws(()=>bookingExample(n,false));
});

test("both profile guides link to the current CLI assets and matched ZIP source",()=>{
  for(const [file,language] of [["README.md","en"],["README.zh-CN.md","zh"]]){
    const guide=readFileSync(join(__dirname,file),"utf8");
    assert.ok(guide.includes("](https://damienharry.github.io/DamienHarry/tools.html#all/cli/"+language+")"));
    for(const p of catalog.filter(app=>app.cli)){
      assert.ok(guide.includes("]("+p.cli.download+")"),file+" missing "+p.cli.file);
    }
    const tag=guide.match(/\/releases\/tag\/(tool-finder-v\d+\.\d+\.\d+)\)/)[1];
    assert.ok(guide.includes("](https://github.com/DamienHarry/DamienHarry/blob/"+tag+"/scripts/portable/README.md#"));
    const kit="https://github.com/DamienHarry/DamienHarry/releases/download/"+tag+"/Offline-CLI.zip";
    assert.ok(guide.includes("]("+kit+")"));
    assert.ok(guide.includes("](https://github.com/DamienHarry/DamienHarry/blob/"+tag+"/scripts/commands/README.md#check-or-rebuild-the-kit)"));
    assert.ok(html.includes('id="kitArchive" href="'+kit+'"'));
    assert.ok(guide.includes("](https://damienharry.github.io/DamienHarry/commands.html#reader"+(language==="zh"?"-zh":"")+")"));
  }
});

test("the independent script checker pins the same downloads and local commands as Tool Finder",()=>{
  const guide=readFileSync(join(__dirname,"commands.html"),"utf8");
  const part=name=>JSON.parse(guide.split('<script type="application/json" id="'+name+'">')[1].split("</script>")[0]);
  const scenes=part("examples"),assets=part("assets");
  new vm.Script(guide.split("<script>")[1].split("</script>")[0]);
  assert.match(guide,/connect-src 'none'/);
  assert.doesNotMatch(guide,/\.innerHTML\s*=|\b(?:fetch|localStorage|sessionStorage|indexedDB|XMLHttpRequest|eval|WebSocket)\b/);
  const tools=catalog.filter(p=>p.cli);
  assert.deepEqual(Object.keys(assets).sort(),Array.from(tools,p=>p.slug).sort());
  assert.equal(scenes.length,tools.length+3);
  const sums=new Set();
  for(const p of tools){
    const example=scenes.find(item=>item.id===p.cli.scene);
    assert.deepEqual(example.tools,[p.slug]);
    const [version,file,size,sum]=assets[p.slug];
    assert.equal(version,p.cli.tag);
    assert.equal(file,p.cli.file);
    assert.ok(Number.isSafeInteger(size)&&size>0&&size<1048576);
    assert.match(sum,/^[a-f0-9]{64}$/);
    assert.ok(!sums.has(sum));sums.add(sum);
    const scene=scenes.find(s=>s.tools.length===1&&s.tools[0]===p.slug);
    assert.equal(scene.command,firstCommand(p,false));
    assert.equal(scene.command+(scene.localized?" --zh":""),firstCommand(p,true));
  }
  for(const [i,scene] of scenes.filter(s=>s.tools.length>1).entries()){
    assert.deepEqual(scene.tools,["rowtrail","buildslip"]);
    assert.equal(scene.command,bookingExample(i,false).command);
    assert.equal(scene.command+(scene.localized?" --zh":""),bookingExample(i,true).command);
    assert.deepEqual(scene.values[2],["exit",String(bookingExample(i,false).exit)]);
  }
});

test("a two-reading worksheet distinguishes the four possible multiplier changes",()=>{
  const app=catalog.find(p=>p.id==="matrix-witness-check");
  const file="projects/matrix-witness/examples/trace.html";
  assert.equal(app.report,"https://damienharry.github.io/DamienHarry/"+file);
  assert.equal(app.file,"");
  assert.equal(app.cli,null);
  for(const term of ["row operations","wrong step","Gaussian elimination","行变换","矩阵 倍数"]){
    assert.equal(ids(term)[0],app.id,term);
  }
  const page=readFileSync(join(__dirname,file),"utf8");
  const data=JSON.parse(page.split('<script id="data" type="application/json">')[1].split("</script>")[0]);
  assert.ok(data.example);
  assert.equal(data.verified,false);
  assert.deepEqual(data.tree.steps,[1,2,3,4]);
  const choose=(node,value)=>node.question.choices.find(c=>c.value===value).next;
  const second=choose(data.tree,"4");
  assert.deepEqual(second.steps,[1,2]);
  assert.deepEqual(choose(second,"6").steps,[2]);
  assert.equal(data.candidates[1].replacement,"2/3");
  for(const [file,lang] of [["README.md","en"],["README.zh-CN.md","zh"]]){
    assert.ok(readFileSync(join(__dirname,file),"utf8").includes("]("+app.report+"#"+lang+")"));
  }
});

test("the Python research tool links to a bilingual report with fictional inputs",()=>{
  const reports=catalog.filter(p=>p.report);
  assert.deepEqual(Array.from(reports,p=>p.id).sort(),["deep-brain-research","matrix-witness-check"]);
  const app=reports.find(p=>p.id==="deep-brain-research");
  assert.equal(app.id,"deep-brain-research");
  assert.equal(app.file,"");
  assert.equal(app.cli,null);
  const file="projects/deep-brain-research/examples/overlap.html";
  assert.equal(app.report,"https://damienharry.github.io/DamienHarry/"+file);
  const report=readFileSync(join(__dirname,file),"utf8");
  const data=JSON.parse(report.split('<script type="application/json" id="snapshot">')[1].split("</script>")[0]);
  assert.equal(data.teaching,true);
  assert.equal(data.first,1);
  assert.deepEqual(data.losses[1],[1,3]);
  for(const term of ["shared sources","DOI overlap","共同引用","来源重叠"])assert.ok(ids(term).includes(app.id));
});
