"use strict";
(() => {
  const $ = id => document.getElementById(id);
  const source = JSON.parse($("payload").textContent);
  const list = source.apps;
  const presets = [
    ["Review a build","构建审查","rowtrail har-silhouette maskpair suite-delta buildslip omitmap lagproof pluraldeck",
     "M9 4h6m-3 0v3M5 8h14v12H5zM2 11h3m-3 5h3m14-5h3m-3 5h3M9 12h6m-6 4h4"],
    ["Review data","数据审阅","rowtrail lagproof csv-markdown-workbench ipynb-diff-desk notebook-merge json-pointer-diff",
     "M3 4h18v16H3zM3 10h18m-12 0v10m6-10v10"],
    ["Edit subtitles","字幕整理","cueharbor subtitle-offset-studio bilingual-subtitle-weaver anki-updates",
     "M2 5h20v14H2zM6 14h3m3 0h6m-12-4h7m3 0h2"],
    ["Study physics","物理学习","fieldatlas physics-notebook-atlas phase-loom yieldtrace study-session-ledger review-calendar-ics",
     "M12 6Q7 3 2 6v13q5-3 10 0 5-3 10 0V6q-5-3-10 0v13"],
    ["Check docs","文档核对","heading-bridge csv-markdown-workbench duet-evidence fieldatlas article-heading-map source-shelf-browser papertrail-bridge",
     "M5 3h10l4 4v14H5zM14 3v6h5M8 14l3 3 5-5"],
    ["Plan rehearsals","排练日程","review-calendar-ics rehearsal-delta",
     "M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M8 15l3 3 5-5"]
  ].map(([en,cn,ids,path])=>({en,cn,ids:ids.split(" "),path}));
  const chosen = new Set(presets[0].ids);
  let zh = location.hash==="#zh", only = false, zipUrl = "";
  const t = (en,cn) => zh ? cn : en;
  const count = n => zh ? n+" 款" : n+(n===1?" tool":" tools");
  const size = n => n<1024 ? n+" B" : (n/1024).toFixed(1)+" KiB";
  const normalize = text => text.normalize("NFKC").toLowerCase().replace(/[-_./\s]+/g," ").trim();
  const create = (tag,txt,cls) => {
    const el=document.createElement(tag);
    if (cls) el.className=cls;
    if (txt) el.textContent=txt;
    return el;
  };
  function icon(path) {
    const span=create("span",null,"sticker");
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    for (const [key,value] of Object.entries({viewBox:"0 0 24 24",width:"22",height:"22",fill:"none",
      stroke:"currentColor","stroke-width":"1.8","stroke-linecap":"round","stroke-linejoin":"round","aria-hidden":"true"}))
      svg.setAttribute(key,value);
    const line=document.createElementNS(ns,"path");
    line.setAttribute("d",path);svg.append(line);span.append(svg);
    return span;
  }
  const rows=list.map(p=>{
    const article=create("article"), head=create("div",null,"mini"), name=create("h3"),
      label=create("label"), check=create("input"), desc=create("p"), actions=create("div",null,"actions"),
      open=create("a"), code=create("a");
    check.type="checkbox"; check.value=p.id;
    check.addEventListener("change",()=>{
      if(check.checked)chosen.add(p.id);else chosen.delete(p.id);
      if(!chosen.size)only=false;
      refresh();
      if(article.hidden)$("chosen").focus();
    });
    label.append(check,create("span",p.name));name.append(label);
    head.append(name,create("span",size(p.bytes),"weight"));
    const html = PortableZip.unpackBase64(p.data);
    open.href=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
    open.target=code.target="_blank";
    open.rel=code.rel="noopener noreferrer";
    code.href=p.repo;
    actions.append(open,code);
    article.append(head,desc,actions);$("apps").append(article);
    const search=normalize([p.id,p.en,p.zh,p.name,p.tags].join(" "));
    return {p,article,check,desc,open,code,search};
  });
  const groups=presets.map(p=>{
    const b=create("button",null,"preset"), info=create("span"),
      title=create("strong"), n=create("small");
    info.append(title,n);
    b.type="button";
    b.append(icon(p.path),info);
    b.addEventListener("click",()=>{
      chosen.clear();
      for(const id of p.ids)chosen.add(id);
      $("query").value="";only=false;refresh();
    });
    $("presets").append(b);
    return {p,b,title,n};
  });
  function filter() {
    const tokens=normalize($("query").value).split(" ").filter(Boolean);
    let visible=0;
    for (const {p,article,search} of rows) {
      article.hidden=(only&&!chosen.has(p.id))||tokens.some(w=>!search.includes(w));
      if(!article.hidden)visible++;
    }
    $("matches").textContent=t(visible+" of "+list.length+" tools", "显示 "+visible+" / "+list.length+" 款工具");
    const canAdd=rows.some(row=>!row.article.hidden&&!chosen.has(row.p.id));
    $("select").disabled=!canAdd;
    $("select").textContent=canAdd ? t("Add all shown","加入全部结果") : t("All shown selected","当前结果均已选");
    $("select").hidden=visible===0;
    $("chosen").setAttribute("aria-pressed",String(only));
    $("chosen").textContent=t("Selected only","只看已选");
    $("empty").hidden=visible>0;
  }
  function refresh() {
    const items=list.filter(p=>chosen.has(p.id));
    for (const {p,article,check} of rows) {
      check.checked=chosen.has(p.id);article.classList.toggle("selected",check.checked);
    }
    for (const {p,b} of groups)
      b.setAttribute("aria-pressed",String(chosen.size===p.ids.length&&p.ids.every(id=>chosen.has(id))));
    $("count").textContent=count(items.length);
    $("selected").replaceChildren(...items.map((p,i)=>{
      const li=create("li"), remove=create("button","×");
      remove.type="button";remove.setAttribute("aria-label",t("Remove ","移除 ")+p.name);
      remove.addEventListener("click",()=>{
        chosen.delete(p.id); if(!chosen.size)only=false;
        refresh();
        const next=$("selected").querySelectorAll("button");
        (next[Math.min(i,next.length-1)]||$("query")).focus();
      });
      li.append(create("span",p.name),remove);return li;
    }));
    $("clear").disabled=!chosen.size;
    $("warning").hidden=true;
    $("save").removeAttribute("href");
    $("save").setAttribute("aria-disabled","true");
    $("size").textContent="0 KiB";
    // A real download link, prepared before the click, also works in Safari.
    if(zipUrl)URL.revokeObjectURL(zipUrl);
    zipUrl="";
    if(items.length)try{
      const zip=PortableZip.archive(PortableZip.makeFiles(items,source,zh));
      zipUrl=URL.createObjectURL(zip);
      $("size").textContent=size(zip.size);
      $("save").href=zipUrl;$("save").setAttribute("aria-disabled","false");
    }catch{
      $("warning").hidden=false;
      $("warning").textContent=t("Cannot build the ZIP. Open an unmodified copy of the toolbox in a modern browser.",
        "无法生成 ZIP。请用新版浏览器打开一份完整的离线工具箱。");
    }
    filter();
  }
  function translate() {
    document.documentElement.lang=zh?"zh-CN":"en";
    document.title=t("Offline toolbox","离线工具箱")+" · DamienHarry";
    $("lang").textContent=t("中文","English");
    $("lang").lang=t("zh-CN","en");
    $("skip").textContent=t("Find a tool","搜索工具");
    $("eyebrow").textContent=t("Offline collection · "+count(list.length),"离线工具箱 · "+count(list.length)+"工具");
    $("title").textContent=t("Pack the tools you need","带走你需要的工具");
    $("lead").textContent=t("Try the examples or select tools for a ZIP you can use offline. Extract it and open index.html. No server or installation required.",
      "直接试用，或勾选工具打包成 ZIP。解压后打开 index.html 即可离线使用，不用安装软件。");
    $("starterLabel").textContent=t("Start with a set, then adjust it","选一组工具，再按需增减");
    $("query").placeholder=t("Search tools or file types","搜索任务或文件格式");
    $("query").setAttribute("aria-label",$("query").placeholder);
    $("none").textContent=t("No tools match these filters.","没有匹配的工具。");
    $("reset").textContent=t("Show all tools","清空筛选");
    $("apps").setAttribute("aria-label",t("Available tools","可选工具"));
    $("basketTitle").textContent=t("Your ZIP","我的离线包");
    $("clear").textContent=t("Clear","清空");
    $("saveText").textContent=t("Download ZIP","下载 ZIP");
    $("tip").textContent=t("Includes an offline index, original HTML files, licenses and checksums.","包含本地目录、工具原文件、许可证和校验值。");
    $("note").textContent=t("Your selection stays in this tab. Only the built-in apps and their samples go into the ZIP. To keep study notes, open the extracted tool in the same location.",
      "选择只在当前页面生效。ZIP 只收录工具、内置示例和说明。需要保存笔记时，请在固定位置打开解压出的工具。");
    $("licenseTitle").textContent=t("About this copy and its licenses","关于离线副本和开源许可");
    $("local").textContent=t("This page already contains each tool. Opening a sample and building the archive make no network requests. GitHub and source links require a connection. Some studies use browser storage. Keep independent backups. Inspect even masked screenshots and timing reports before you share them.",
      "所有工具均已内置。试用与生成 ZIP 无需联网，GitHub 和源码链接需要联网。部分学习工具使用浏览器存储，请另做备份。分享前请检查打码图片和时序报告。");
    $("foot").textContent=t("DamienHarry · Source links need a connection.","DamienHarry · 源码链接需要联网。");
    $("back").textContent=t("Back to top","回到顶部");
    for (const {p,b,title,n} of groups) {
      title.textContent=t(p.en,p.cn);n.textContent=count(p.ids.length);
      b.title=t("Replace selection with ","改选为 ")+p.ids.map(id=>list.find(q=>q.id===id).name).join(", ");
    }
    for (const {p,open,code,desc} of rows){
      desc.textContent=t(p.en,p.zh);
      open.hash=PortableZip.demo(p.id,zh);
      open.textContent=t("Try tool","试用工具");
      open.setAttribute("aria-label",open.textContent+" "+p.name+t(" (new tab)","（新标签页）"));
      code.textContent=t("Source","源码");
      code.setAttribute("aria-label",code.textContent+" "+p.name+" · GitHub");
    }
    refresh();
  }
  $("query").addEventListener("input",filter);
  $("chosen").addEventListener("click",()=>{only=!only;filter()});
  $("reset").addEventListener("click",()=>{only=false;$("query").value="";filter();$("query").focus()});
  $("select").addEventListener("click",()=>{
    for(const r of rows)if(!r.article.hidden)chosen.add(r.p.id);
    refresh();
  });
  $("clear").addEventListener("click",()=>{chosen.clear();only=false;refresh();$("query").focus()});
  $("lang").addEventListener("click",()=>{
    zh=!zh; translate();
    location.hash=t("en","zh");
  });
  window.addEventListener("hashchange",()=>{
    if(location.hash==="#zh"||location.hash==="#en"||!location.hash){
      const next=location.hash==="#zh";
      if(next!==zh){zh=next;translate();}
    }
  });
  $("notice").textContent=["DamienHarry",source.directory,...Object.entries(source.licenses).flatMap(([key,body])=>
    [list.filter(p=>p.license===key).map(p=>p.name).join(", "),body]),
    "RowTrail, LagProof and SuiteDelta include saxes 6.0.0 and xmlchars 2.2.0. Their full notices are in each HTML file.",
    "Heading Bridge includes Markdown and HTML parsers, heading utilities and their notices.",
    "PluralDeck includes FormatJS packages, fast-memoize and intl-messageformat. The full notices are in pluraldeck.html.",
    "MaskPair includes pixelmatch 8.0.0 under ISC. See maskpair.html for the full notice."].join("\n\n");
  document.addEventListener("keydown",e=>{
    if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
    if(e.key==="/"&&e.target!==$("query")){e.preventDefault();$("query").focus();$("query").select()}
    if(e.key==="Escape"&&e.target===$("query")){$("query").value="";filter()}
  });
  translate();
})();
