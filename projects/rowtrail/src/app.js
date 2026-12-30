"use strict";
const rt=RowTrail;
const $=id=>document.getElementById(id);
const standalone="<!doctype html>\n"+document.documentElement.outerHTML;
const fixtures=JSON.parse($("examples").textContent);
let zh=/^#(?:merge|tie|desks|compare)-zh$/.test(location.hash)||/^zh/i.test(navigator.language);
const words={
  modeCompare:["Compare","双表对比"],modeMerge:["3-way merge","三方合并"],
  mergeTitle:["Merge three tables","合并三份表格"],
  mergeSub:["Match two revisions to a shared base. Check what still fits together.","从同一份原表出发，看看两个版本的改动能否同时生效。"],
  mergeImport:["Open tables","打开表格"],mergeEdits:["Review edits","复核改动"],
  tabs:["Choose worksheets","选择工作表"],workbook:["Two tabs in one Excel file","一个 Excel 文件中的两张表"],
  tabsTip:["Compare Before and After in the sample inventory workbook.","直接对比示例库存工作簿里的 Before 和 After。"],
  saveBook:["Save sample .xlsx","保存示例 .xlsx"],
  bookHelp:["Use a table beginning at A1. Hidden rows and columns are included. Hidden sheets are skipped.","表头从 A1 开始。导入包含隐藏的行和列，跳过隐藏的工作表。"],
  pairTabs:["Compare two sheets from this workbook","在这个工作簿中选择两张表进行对比"],
  sameSheet:["Choose two different worksheets.","请选择两张不同的工作表。"],
  codes:["How should printable _xHHHH_ codes be read?","如何读取可打印的 _xHHHH_ 编码？"],
  chooseCode:["Choose a policy","请选择处理方法"],
  literal:["Keep _x0041_ as text","保留原文 _x0041_"],
  decode:["Decode _x0041_ as A","将 _x0041_ 解码为 A"],
  cached:["Allow saved formula results","允许使用已缓存的公式结果"],
  cachedNote:["Formulas never run here. Cached values can be stale. Recalculate and save first.","这里不会运行公式。缓存结果可能过期，请先重新计算并保存。"],
  stored:["XLSX uses stored values. Dates may be serial numbers and number formats are ignored.","XLSX 读取存储值，忽略数字格式。日期可能显示为序列号。"],
  hasHidden:["Includes hidden rows or columns.","包含隐藏的行或列。"],
  hiddenSheets:["Hidden sheets skipped","已跳过的隐藏工作表"],
  useCache:["Cached formula results","已用缓存的公式结果"],
  readTabs:["Import selection","导入所选工作表"],
  byField:["Edits by column","各列修改次数"],unpin:["Clear column","取消列筛选"],
  matchHint:["Review each key or choose a different combination.","请核对每个主键，或选择其他组合。"],
  title:["Compare two tables","对比两份表格"],local:["On this device","仅在本机处理"],
  sample:["Sample data","示例数据"],examples:["Examples","载入示例"],clear:["Clear","清空"],help:["Guide","指南"],
  sub:["Match CSV or Excel rows by key, even after sorting.","按主键对比 CSV 或 Excel，行列顺序打乱也能找到改动。"],
  export:["Export","导出"],paste:["Paste","粘贴"],open:["Open","打开"],
  rules:["Match rules","匹配规则"],auto:["Auto","自动识别"],delimiter:["Delimiter","分隔符"],
  key:["Row key","主键"],suggested:["Suggested key","建议主键"],verify:["Verify before sharing","请核对"],
  exact:["Exact values","精确比较"],trim:["Trimmed values","去首尾空格"],ignored:["ignored","列已忽略"],
  changed:["Changed","修改"],added:["Added","新增"],removed:["Removed","删除"],same:["Unchanged","未变"],
  unresolved:["Unresolved","待核对"],all:["All differences","全部差异"],before:["Before","修改前"],after:["After","修改后"],
  field:["Column","列名"],empty:["empty","空值"],unnamed:["Missing key","空白主键"],record:["record","记录"],
  query:["Find a key, label or changed field","搜索主键、名称或修改列"],none:["No matching rows","没有匹配的行"],
  tryFilter:["Clear your search or select another count.","请清空搜索或点击其他统计项。"],
  equal:["No row differences","没有行差异"],equalSub:["Check column changes above, or select Unchanged to browse matched rows.","可核对列结构的变化，或点击「未变」查看匹配成功的行。"],
  showSame:["Show unchanged fields","显示未变的字段"],next:["Next row (J)","下一行 (J)"],prev:["Previous row (K)","上一行 (K)"],
  nextPage:["Next page","下一页"],prevPage:["Previous page","上一页"],navigate:["Move between rows","逐行切换"],
  swap:["Swap before and after","交换前后版本"],close:["Close","关闭"],saveApp:["Save offline app","下载离线版"],
  privacy:["No uploads, storage or tracking.","只在本机比较，不上传、不保存、不追踪。"],
  drop:["Drop a file or paste text","拖入文件或粘贴文本"],waiting:["Add both tables to compare","请载入两份表格"],
  waitText:["Drop one XLSX with two tabs, or two tables in before / after order.","拖入一个含两张表的 XLSX 文件，或按修改前、修改后的顺序拖入两份表格。"],
  noKey:["Choose a shared column","请设置主键"],noShared:["No matching column names. Check headers and delimiters.","没有同名列，请检查表头和分隔符。"],
  needKey:["Open Match rules to choose one or more columns.","打开「匹配规则」选择一列或多列。"],
  split:["Try another key","换个主键"],blank:["At least one part of this key is empty. No match was inferred.","主键中存在空值，未自行配对。"],
  duplicate:["Several records use this key. Add another key column to disambiguate them.","多行共用此主键，请增加主键列来区分。"],
  conflicts:["Some records could not be paired. Check the unresolved groups.","部分记录无法配对，请核对「待核对」分组。"],
  pasted:["Pasted data","粘贴的表格"],pasteHelp:["Include the header row. Spreadsheet selections usually use tabs.","请包含表头。直接从电子表格复制的区域通常使用制表符。"],
  use:["Use table","载入表格"],cancel:["Cancel","取消"],apply:["Apply rules","应用规则"],loadRules:["Open rules","导入规则"],
  rulesHelp:["A good key is stable and unique on each side. Combine columns to resolve duplicates. Keys are compared literally.","请选择两边都稳定且唯一的主键。可组合多列，主键始终按原文匹配。"],
  hints:["Suggested keys","建议主键"],hintText:["Ranked by uniqueness and overlap. Suggestions sample up to 1,200 rows per side. Confirm the meaning of each key.","按唯一性和交集排序，每份数据最多抽取前 1200 行。请自行判断主键的含义。"],
  compare:["Compare","比较"],ignore:["Ignore","忽略"],trimCheck:["Trim outer whitespace in compared values","忽略比较值两端的空白"],
  counts:["Counts JSON","统计 JSON"],countsHelp:["Totals only. No filenames, keys, headers or cell text.","仅含数量，不含文件名、主键、列名或内容。"],
  markdown:["Markdown summary","Markdown 摘要"],mdHelp:["A counts-only table for a pull request.","用于提交审查的统计表，不含表格原文。"],
  details:["Detailed JSON","明细 JSON"],detailHelp:["Includes keys, record numbers, header names and changed values. Review before sharing.","含主键、记录号、表头和变更值，分享前请检查。"],
  saveRules:["Reusable rules","复用匹配规则"],saveHelp:["Column names and options for this page or the CLI. No cell values.","保存列名与选项，不含单元格内容。可在网页或命令行复用。"],
  caseTitle:["Structural case","结构复现样例"],caseBadge:["Replayed case","复现模式"],
  caseHelp:["Reproduce changed positions and duplicate groups without copying filenames, headers or cell contents.","去掉文件名、列名和单元格内容，复现改动位置及重复分组。"],
  caseInfo:["Replayed case. All headers and values are synthetic. The original match settings are locked. Open a table to start a new comparison.","复现模式。所有列名和内容均为替代值，匹配规则已锁定。打开新表即可退出复现模式。"],
  caseWarn:["Still visible: table sizes, column order, matching patterns, blank key parts, row positions and changed fields. Review these before sharing.","仍会展示表格大小、列顺序、匹配关系、空白主键、行位置和改动字段。请在分享前核对。"],
  caseVerify:["Replay verified","已重放核对"],caseSave:["Save case JSON","保存复现 JSON"],
  caseOpen:["Open a saved case","打开复现样例"],
  caseRead:["Drop one case JSON here or choose Open on either side. This replaces both tables.","拖入一份复现 JSON，或点击任一侧的「打开」。样例会替换两张表。"],
  casePreview:["First records with substitute values","替代后的前几条记录"],
  allReports:["Exports cover the full comparison, independent of search or selection.","导出包括全部比较结果，搜索和筛选不会缩小范围。"],
  retained:["Previous data retained.","已保留先前数据。"],
  io:["Unable to read the file. Use UTF-8 text.","无法读取，请使用 UTF-8 文本。"],
  tooMany:["Choose up to two files, before first.","最多选择两份文件，修改前版本在先。"],
  reading:["Reading locally…","正在本机读取…"],ruleError:["Invalid rules file. Choose RowTrail rules JSON.","规则无效，请选择 RowTrail 规则 JSON。"],
  mainSample:["Inventory · reordered rows","库存变动 · 乱序匹配"],secondSample:["Orders · duplicate keys","订单明细 · 重复主键"],
  mainTip:["Find a stock change, a price cut and a new status for RB-408.","查看 RB-408 的库存变化、降价和状态变动。"],
  secondTip:["Open Match rules and combine order_id with line to resolve the duplicate.","打开「匹配规则」，把 order_id 和 line 合成主键，消除重复。"],
  guide1:["1. Match by identity","1. 按主键匹配"],guide2:["2. Read the counts","2. 看懂统计"],guide3:["3. Reuse or share","3. 复用与分享"],
  step1:["Open an XLSX workbook, load two UTF-8 tables or paste spreadsheet ranges. Confirm the suggested key. Blank or duplicate keys on either side form unresolved groups. Record 1 is the header, even when a cell spans lines.","打开 XLSX 工作簿、两份 UTF-8 文本，或粘贴表格。核对建议主键。任一边出现空白或重复主键都会列为待核对。表头是第 1 条记录，多行字段只算一条记录。"],
  step2:["Select a count to filter, then select it again to return to all differences. Row order and column order are ignored. Only shared columns affect cell edits. Added and removed columns are listed separately.","点击统计项筛选，再点一次恢复全部差异。行序和列序不影响结果。仅比较共有列中的值，新增及删除的列单独列出。"],
  step3:["Choose Markdown or Counts JSON for aggregates. Detailed JSON includes values. Load saved rules from Match rules. Limits per file are 12 MiB, 256 columns, 100,000 rows and one million cells.","Markdown 与统计 JSON 只含汇总，明细 JSON 含原文。可在「匹配规则」导入已保存选项。每份文件限 12 MiB、256 列、10 万行数据及 100 万个单元格。"]
};
const t=id=>words[id][+zh];
const fmt=n=>n.toLocaleString(zh?"zh-CN":"en-US");
function el(tag,cls,text) {
  const n=document.createElement(tag);
  if (cls) n.className=cls;
  if (text!==undefined) n.textContent=text;
  return n;
}
function button(text,cls,action) {
  const b=el("button",cls,text);
  b.type="button";b.onclick=action;return b;
}
function icon(id) {
  const ns="http://www.w3.org/2000/svg";
  const svg=document.createElementNS(ns,"svg"),use=document.createElementNS(ns,"use");
  svg.setAttribute("aria-hidden","true");use.setAttribute("href","#i-"+id);
  svg.append(use);return svg;
}
function aria(n,message) { n.setAttribute("aria-label",message);n.title=message; }
function status(msg="") { $("notice").textContent=msg;$("notice").hidden=!msg; }
function warn(msg="") { $("warning").textContent=msg;$("warning").hidden=!msg; }
const errorText=e=>(e instanceof rt.DataError || e instanceof SheetBook.BookError)?e.local(zh):t("io");
function save(name,text,type="application/json") {
  const href=URL.createObjectURL(new Blob([text],{type:type+";charset=utf-8"}));
  const a=el("a");a.download=name;a.href=href;
  document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
function label() {
  document.documentElement.lang=zh?"zh-CN":"en";
  $("lang").textContent=zh?"English":"中文";
  document.querySelectorAll("[data-t]").forEach(node=>{node.textContent=t(node.dataset.t);});
  for(const id of ["prev","next","prevPage","nextPage","close","swap","query"]) aria($(id),t(id));
  aria($("dialect"),t("delimiter"));
  $("query").placeholder=t("query");
  for(const i of [0,1]) for(const action of ["paste","open"])
    aria($(action+i),t(action)+" · "+t(i?"after":"before"));
  $("overview").setAttribute("aria-label",t("all"));
}
let sources=[null,null], tables=[null,null], demo=false, rules=null, inferred=false, result=null;
let pinned=-1, filter="all", focus=0, visible=[], showSame=false, generation=0, tickets=[0,0], labels=[];
const pageSize=50;
const keyText=entry=>entry.key.map(x=>x.trim()?x:"∅").join(" · ");
const positions=list=>list.length?"#"+list.slice(0,5).join(", #")+(list.length>5?" … ("+list.length+")":""):"—";
function subtitle(entry) {
  const i=entry.after.length?1:0, table=tables[i];
  const record=(i?entry.after:entry.before)[0]-2;
  if(entry.status==="unresolved")return (entry.reason==="blank"?t("unnamed"):t("unresolved"))+
      " · A "+entry.before.length+" / B "+entry.after.length;
  const id=labels[i];
  return id!==undefined && table.rows[record][id] ? table.rows[record][id] :
    "A "+positions(entry.before)+" → B "+positions(entry.after);
}
function resetView(){
  pinned=-1;filter="all";focus=0;visible=[];showSame=false;$("query").value="";
  $("rows").scrollTop=0;
}
function invalidateReads(){generation++;tickets=[0,0];}
function setPair(incoming,sample=false,keys=null) {
  const next=incoming.map(x=>x?x.table??rt.parse(x.text,$("dialect").value):null);
  let newRules=null;
  if (next.every(Boolean)) {
    const pick=keys || rt.suggest(...next)[0]?.keys;
    if (pick) newRules=rt.recipe(pick);
  }
  demo=sample;sources=incoming;tables=next;rules=newRules;
  inferred=!!newRules && !keys;
  run();
}
function run() {
  result=null;resetView();status("");
  if(tables.every(Boolean) && rules) {
    result=rt.compare(...tables,rules);
    labels=tables.map(table=>{
      const name=table.header.find(k=>/^(item|title|name|product|label|名称|商品|项目|标题)$/i.test(k) &&
        !rules.keys.includes(k) && !rules.ignore.includes(k));
      return table.index.get(name);
    });
  }
  paint();
}
function paint() {
  label();
  const replay=demo==="case";
  $("sampleTag").hidden=!demo;
  $("sampleTag").textContent=t(replay?"caseBadge":"sample");
  $("caseInfo").hidden=!replay;
  $("dialect").disabled=replay||sources.every(x=>x?.sheet);
  const imported=sources.filter(x=>x?.sheet);
  const messages=imported.length?[t("stored")]:[];
  if(imported.some(x=>x.hidden))messages.push(t("hasHidden"));
  for(const policy of new Set(imported.map(x=>x.escapes).filter(Boolean)))messages.push(t(policy));
  const cached=imported.reduce((sum,x)=>sum+x.formulaCount,0);
  if(cached)messages.push(t("useCache")+" · "+fmt(cached));
  $("sheetInfo").hidden=!messages.length;
  $("sheetInfo").textContent=messages.join(" ");
  for(const [i,tab] of tables.entries()) {
    const file=sources[i];
    const name=file?(file.pasted?t("pasted"):file.sheet?file.sheet+" · "+file.name:file.name):t(i?"after":"before");
    $("name"+i).textContent=name;$("name"+i).title=name;
    $("info"+i).textContent=tab?(zh?fmt(tab.rows.length)+" 行 · "+tab.header.length+" 列":
      fmt(tab.rows.length)+" rows · "+tab.header.length+" columns"):t("drop");
  }
  const both=tables.every(Boolean),hasCommon=both && rt.shared(...tables).length;
  $("swap").disabled=!tables.some(Boolean);
  $("rules").disabled=!hasCommon||replay;$("export").disabled=!result;
  const info=$("ruleInfo");info.replaceChildren(icon("key"));
  if(rules) {
    info.append(t(inferred?"suggested":"key"));
    for(const key of rules.keys.slice(0,4))info.append(el("span","key",key));
    if(rules.keys.length>4)info.append("+"+(rules.keys.length-4));
    if(inferred)info.append(el("span","badge",t("verify")));
    const note=[t(rules.trim?"trim":"exact")];
    if(rules.ignore.length)note.push(rules.ignore.length+" "+t("ignored"));
    info.append(el("span","muted",note.join(" · ")));
  } else info.append(t(both?"noKey":"waiting"));
  $("review").hidden=!result;$("empty").hidden=!!result;
  if(!result) {
    $("emptyTitle").textContent=t(both?"noKey":"waiting");
    $("emptyMessage").textContent=t(both?(hasCommon?"needKey":"noShared"):"waitText");
    for(const id of ["rows","stats","inspector","bars","pin","parts","schemaBody","focusKey","focusMeta","totals","found","range","listTitle","schemaLabel"])
      $(id).replaceChildren();
    return;
  }
  paintStats();paintFields();
  const {added,removed}=result.columns;
  const counts=result.counts;
  $("schema").hidden=!(added.length || removed.length || counts.unresolved);
  $("schemaLabel").textContent=[counts.unresolved?t("conflicts"):"",
    (added.length||removed.length)?(zh?"列变化":"Column changes")+" · +"+added.length+" / −"+removed.length:""].filter(Boolean).join("  ·  ");
  $("schemaBody").textContent=[added.length?"+ "+added.join(", "):"",removed.length?"− "+removed.join(", "):"",
    counts.unresolved?t("matchHint"):""].filter(Boolean).join("\n");
  $("totals").textContent=zh?"共有列中修改了 "+fmt(counts.cells)+" 个单元格 · 记录号包含表头":
    fmt(counts.cells)+(counts.cells===1?" changed cell":" changed cells")+" in shared columns · Record numbers include the header";
  applySearch();
}

function paintStats() {
  $("stats").replaceChildren(); $("parts").replaceChildren();
  for (const status of ["changed","added","removed","same","unresolved"]) {
    const count=result.counts[status];
    const stat=button("",null,()=>{
      filter=filter===status?"all":status;
      pinned=-1;syncFields();
      focus=0;$("rows").scrollTop=0;
      syncStats();applySearch();
    });
    stat.dataset.kind=status;
    const name=el("span","flex");
    name.append(el("i","dot"),t(status));
    stat.append(name,el("strong",null,fmt(count)));
    $("stats").append(stat);
    if(count){
      const part=el("span");
      part.dataset.kind=status;part.style.flex=String(count);$("parts").append(part);
    }
  }
  syncStats();
}
function syncStats() {
  for(const stat of $("stats").children)
    stat.setAttribute("aria-pressed",String(filter===stat.dataset.kind));
}
function setPin(field) {
  pinned=field===pinned ? -1 : field;
  filter=pinned<0?"all":"changed";
  focus=0;$("rows").scrollTop=0;
  syncFields();syncStats();applySearch();
}
function syncFields(){
  for(const b of $("bars").children)b.setAttribute("aria-pressed",String(Number(b.dataset.index)===pinned));
  $("pin").hidden=$("unpin").hidden=pinned<0;
  $("pin").textContent=pinned<0?"":result.columns.fields[pinned]+"  ×";
}
function paintFields(){
  const {fields,byColumn}=result.columns, box=$("bars");
  const ordered=byColumn.map((count,i)=>({count,i})).filter(o=>o.count>0).sort((a,b)=>b.count-a.count);
  box.replaceChildren();$("fields").hidden=!ordered.length;
  for(const {count,i} of ordered){
    const b=button("","fieldBar",()=>setPin(i));b.dataset.index=i;
    const track=el("span","track"), fill=el("span");
    fill.style.width=(100*count/ordered[0].count)+"%";track.append(fill);
    const label=el("span","fieldName",fields[i]);label.title=fields[i];
    b.append(label,track,el("strong",null,fmt(count)));box.append(b);
  }
  syncFields();
}
function applySearch() {
  const term=$("query").value.trim().toLowerCase();
  const fields=new Set();
  if(term)result.columns.fields.forEach((name,k)=>{if(name.toLowerCase().includes(term))fields.add(k);});
  visible=result.rows.filter(row=>{
    if (filter==="all"?row.status==="same":filter!==row.status) return false;
    if(pinned>=0 && !row.edits.some(edit=>edit.field===pinned))return false;
    return !term || keyText(row).toLowerCase().includes(term) ||
      subtitle(row).toLowerCase().includes(term) || row.edits.some(edit=>fields.has(edit.field));
  });
  focus=Math.min(focus,Math.max(0,visible.length-1));
  paintRows();
}
function emptyText(title,note) {
  const wrap=el("div","empty");
  wrap.append(el("h2",null,title),el("p",null,note));
  return wrap;
}
function paintRows(scroll=false) {
  const list=$("rows"), start=Math.floor(focus/pageSize)*pageSize;
  $("listTitle").textContent=t(filter);
  $("found").textContent=zh?fmt(visible.length)+" 项":fmt(visible.length)+(visible.length===1?" result":" results");
  $("pager").hidden=visible.length<=pageSize;
  $("prevPage").disabled=start===0;
  $("nextPage").disabled=start+pageSize>=visible.length;
  $("range").textContent=(start+1)+"–"+Math.min(start+pageSize,visible.length)+" / "+visible.length;
  const fragment=document.createDocumentFragment();
  for(let j=start;j<Math.min(visible.length,start+pageSize);j++){
    const record=visible[j];
    const item=button("","result",()=>select(j,false));
    const name=el("span","ident"),badge=el("span","badge",t(record.status));
    badge.dataset.kind=record.status;
    name.append(el("strong",null,keyText(record)),el("small",null,subtitle(record)));
    item.append(name,badge);
    fragment.append(item);
  }
  if(!visible.length)fragment.append(emptyText(t("none"),t("tryFilter")));
  list.replaceChildren(fragment);select(focus,scroll);
}
function select(i,scroll=true) {
  if(i<0 || (visible.length && i>=visible.length))return;
  const oldPage=Math.floor(focus/pageSize);
  focus=i;
  if(Math.floor(i/pageSize)!==oldPage){paintRows(true);return;}
  $("detailHeader").hidden=!visible.length;
  if(!visible.length) {
    const allSame=!result.rows.some(r=>r.status!=="same") && filter==="all" && !$("query").value;
    $("inspector").replaceChildren(emptyText(t(allSame?"equal":"none"),t(allSame?"equalSub":"tryFilter")));
    $("focusKey").textContent=$("focusMeta").textContent="";
    return;
  }
  $("rows").querySelector("[aria-current]")?.removeAttribute("aria-current");
  const item=$("rows").children[i%pageSize];
  item.setAttribute("aria-current","true");
  if(scroll)item.scrollIntoView({block:"nearest"});
  const row=visible[i];
  $("focusKey").textContent=keyText(row);
  $("focusStatus").dataset.kind=row.status;$("focusStatus").textContent=t(row.status);
  $("focusMeta").textContent="A "+positions(row.before)+"  →  B "+positions(row.after);
  $("prev").disabled=i===0;$("next").disabled=i+1>=visible.length;
  renderDetail(row);
}
function cellValue(value,tone) {
  const td=el("td",tone?"":"same");
  if(value===undefined)td.append(el("span","ghost","—"));
  else if(value==="")td.append(el("span","ghost","("+t("empty")+")"));
  else {
    const span=el("span","val",value.length>1000?value.slice(0,1000)+"…":value);
    if(tone)span.dataset.kind=tone;
    td.append(span);
    if(value.length>1000) {
      const b=button(zh?"显示全文":"Show full value","link",()=>{span.textContent=value;b.remove();});
      td.append(el("br"),b);
    }
  }
  return td;
}
function renderDetail(row,keepFocus=false){
  const info=$("inspector");info.replaceChildren();
  if(row.status==="unresolved") {
    info.append(el("p","hint",t(row.reason)),button(t("split"),"link",editRules));
    for(const [side,numbers] of [row.before,row.after].entries()) {
      if(!numbers.length) continue;
      const tab=tables[side],group=el("div","bar");
      const picker=el("input");picker.type="number";picker.min=1;picker.max=numbers.length;picker.value=1;
      picker.style.cssText="width:6em;padding:6px";
      const heading=el("strong",null,t(side?"after":"before")),location=el("span","muted");
      aria(picker,heading.textContent+" · "+t("record"));
      group.append(heading,picker,"/ "+numbers.length,location);
      const table=el("table");
      picker.oninput=()=>{
        const j=Number(picker.value)-1;
        table.replaceChildren();location.textContent="";
        if(!Number.isInteger(j)||j<0||j>=numbers.length)return;
        location.textContent="#"+numbers[j];
        const cells=tab.rows[numbers[j]-2];
        for(const [k,name] of tab.header.entries()){
          if(rules.ignore.includes(name))continue;
          const tr=table.insertRow();tr.append(el("th",null,name),cellValue(cells[k]));
        }
      };
      picker.oninput();info.append(group,table);
    }
    return;
  }
  const header=el("div","bar");
  const meta=zh?row.edits.length+" 个字段修改":row.edits.length+(row.edits.length===1?" changed field":" changed fields");
  header.append(el("strong",null,row.status==="changed"?meta:
    (row.status==="same"?t("same"):t(row.status))+" · "+t("record")+" #"+(row.after[0]||row.before[0])));
  if(row.status==="changed"){
    const label=el("label","flex"),box=el("input");box.type="checkbox";box.id="showSame";box.checked=showSame;
    box.onchange=()=>{showSame=box.checked;renderDetail(row,true);};
    label.append(box,t("showSame"));header.append(label);
  }
  info.append(header);
  const table=el("table"),head=table.createTHead().insertRow();
  for(const key of ["field","before","after"])head.append(el("th",null,t(key)));
  const body=table.createTBody();
  const edits=new Set(row.edits.map(edit=>result.columns.fields[edit.field]));
  const names=new Set([...tables[0].header,...tables[1].header]);
  const value=(side,n,name)=>n.length?tables[side].rows[n[0]-2][tables[side].index.get(name)]:undefined;
  for(const name of names) {
    if(rules.ignore.includes(name))continue;
    if(row.status==="changed"&&!showSame&&!edits.has(name)) continue;
    const a=value(0,row.before,name),b=value(1,row.after,name);
    const tr=body.insertRow(),th=el("th",null,name);
    th.scope="row";
    const edited=edits.has(name)||a===undefined||b===undefined;
    tr.append(th,cellValue(a,edited?"removed":""),cellValue(b,edited?"added":""));
  }
  info.append(table);
  if(rules.ignore.length)info.append(el("p","muted",t("ignore")+" · "+rules.ignore.join(", ")));
  if(keepFocus)$("showSame")?.focus({preventScroll:true});
}

function dialog(title) {
  $("modalTitle").textContent=title;
  $("content").replaceChildren();warn();
  if (!$("modal").open) $("modal").showModal();
  return $("content");
}
function endButton(container,title,action){
  const row=el("div","flex end");
  row.append(button(t("cancel"),"link",()=>$("modal").close()),button(title,"primary",action));
  container.append(row);
}
function choice(title,help,run) {
  const item=button("","choice",run);
  item.append(el("strong",null,title),el("small",null,help));
  return item;
}
function editRules(){
  invalidateReads();
  const container=dialog(t("rules"));
  container.append(el("p",null,t("rulesHelp")));
  const selectors=new Map(),rows=el("div","ruleRows");
  for(const name of rt.shared(...tables)) {
    const label=el("label","bar"),picker=el("select");
    for(const type of ["key","compare","ignore"])picker.add(new Option(t(type),type));
    picker.value=rules?.keys.includes(name)?"key":rules?.ignore.includes(name)?"ignore":"compare";
    label.append(el("span",null,name),picker);
    rows.append(label);selectors.set(name,picker);
  }
  const suggested=el("div","flex");
  for(const pick of rt.suggest(...tables)) {
    suggested.append(button(pick.keys.join(" + "),"suggested",()=>{
      for(const [name,node] of selectors)
        node.value=pick.keys.includes(name)?"key":node.value==="ignore"?"ignore":"compare";
    }));
  }
  const trim=el("input");trim.type="checkbox";trim.checked=!!rules?.trim;
  const trimLabel=el("label","flex");trimLabel.append(trim,t("trimCheck"));
  container.append(el("h3",null,t("hints")),suggested,el("p","small",t("hintText")),rows,trimLabel,
    button(t("loadRules"),"link",()=>$("loadRules").click()));
  endButton(container,t("apply"),()=>{
    const columns=role=>[...selectors].filter(([,picker])=>picker.value===role).map(([name])=>name);
    try{
      const candidate=rt.recipe(columns("key"),columns("ignore"),trim.checked);
      invalidateReads();rules=candidate;inferred=false;run();$("modal").close();
    }catch(e){warn(errorText(e));}
  });
}
function paste(i){
  invalidateReads();
  const title=t("paste")+" · "+t(i?"after":"before");
  const container=dialog(title);
  const box=el("textarea");box.spellcheck=false;box.autocomplete="off";aria(box,title);
  container.append(el("p",null,t("pasteHelp")),box);
  endButton(container,t("use"),()=>{
    try{
      invalidateReads();
      const next=demo?[null,null]:sources.slice();
      next[i]={pasted:true,text:box.value};setPair(next);$("modal").close();
    }catch(e){warn(errorText(e));}
  });
  box.focus();
}
function sample(kind="main"){
  invalidateReads();$("dialect").value=$("dialect").dataset.last="auto";
  const d=kind==="main";
  setPair([
    {name:d?"inventory-may.csv":"orders-v1.csv",text:d?fixtures.before:"order_id,line,item,qty\n201,1,Brush,2\n201,2,Ink,1\n202,1,Pen,4"},
    {name:d?"inventory-june.csv":"orders-v2.csv",text:d?fixtures.after:"order_id,line,item,qty\n201,2,Ink,3\n202,1,Pen,4\n201,1,Brush,2"}
  ],true,[d?"sku":"order_id"]);
}
function showCase(){
  try {
    const {text:raw,replay}=rt.prepareCase(...tables,result);
    const {csv,result:copy}=replay;
    const container=dialog(t("caseTitle"));
    container.append(el("p",null,t("caseHelp")),el("p",null,t("caseWarn")));
    const c=copy.counts;
    container.append(el("p","badge",t("caseVerify")+" · "+fmt(c.before)+" → "+fmt(c.after)+
      " · "+t("changed")+" "+fmt(c.changed)+" · "+t("unresolved")+" "+fmt(c.unresolved)));
    container.append(el("h3",null,t("casePreview")));
    const lines=csv.map((body,i)=>t(i?"after":"before")+"\n"+
      body.trimEnd().split("\n").slice(0,4).map(line=>line.length>98?line.slice(0,96)+"…":line).join("\n"));
    const sample=el("pre","synthetic",lines.join("\n\n"));
    sample.tabIndex=0;container.append(sample,el("p",null,t("caseRead")));
    endButton(container,t("caseSave"),()=>{
      save("rowtrail-case.json",raw+"\n");$("modal").close();
    });
    $("modal").scrollTop=0;$("close").focus({preventScroll:true});
  }catch(e){warn(errorText(e));}
}
function replayCase(text){
  const data=rt.readCase(text);
  invalidateReads();
  $("dialect").value=$("dialect").dataset.last="auto";
  sources=data.csv.map((body,i)=>({text:body,name:i?"case-b.csv":"case-a.csv"}));
  tables=data.tables;rules=data.rules;demo="case";inferred=false;run();
}
function openExport(){
  invalidateReads();
  const container=dialog(t("export"));
  container.append(el("p",null,t("allReports")));
  if(inferred || result.counts.unresolved)container.append(el("p","badge",t(inferred?"verify":"conflicts")));
  const write=(key,fn)=>()=>{
    try{
      const text=fn();
      save("rowtrail-"+key+".json",text+"\n");$("modal").close();
    }catch {warn(new rt.DataError("tooMany").local(zh));}
  };
  container.append(
    choice(t("markdown"),t("mdHelp"),()=>{save("rowtrail.md",rt.markdown(result),"text/markdown");$("modal").close();}),
    choice(t("counts"),t("countsHelp"),write("counts",()=>JSON.stringify(rt.summary(result),null,2))),
    choice(t("details"),t("detailHelp"),write("details",()=>JSON.stringify(rt.detail(result)))),
    choice(t("saveRules"),t("saveHelp"),write("rules",()=>JSON.stringify(rules,null,2))),
    choice(t("caseTitle"),t("caseHelp"),showCase)
  );
}
async function readFiles(files,slot) {
  if(!files.length || $("modal").open)return;
  if(files.length>2){status(t("tooMany"));return;}
  const both=files.length===2;
  const isCase=files.some(f=>/\.json$/i.test(f.name));
  if (both && isCase) {invalidateReads();status(t("caseRead"));return;}
  const containsBook=files.some(f=>/\.xlsx$/i.test(f.name));
  if(both||isCase||containsBook)invalidateReads();
  const generationAtStart=generation;
  const ids=(both||isCase)?[0,1]:[slot];
  const values=ids.map(i=>++tickets[i]);
  const fresh=()=>generationAtStart===generation && ids.every((i,j)=>tickets[i]===values[j]);
  status(t("reading"));
  try{
    const batch=await Promise.all(files.map(async f=>{
      if(f.size>rt.limits.bytes)throw new rt.DataError("large");
      const data=await f.arrayBuffer();
      if(/\.xlsx$/i.test(f.name))return {name:f.name,book:await SheetBook.open(new Uint8Array(data))};
      return {name:f.name,text:rt.decode(data)};
    }));
    if(!fresh())return;
    const next=demo?[null,null]:sources.slice();
    if(isCase){replayCase(batch[0].text);return;}
    ids.forEach((i,j)=>{next[i]=batch[j];});
    if(containsBook){if(!$("modal").open)chooseSheets(next,both);return;}
    setPair(next);
  }catch(e){if(fresh())status(errorText(e)+(tables.some(Boolean)?" "+t("retained"):""));}
}
$("loadRules").onchange=async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  const rev=++generation;
  try{
    if(file.size>256*1024)throw Error();
    const candidate=rt.readRecipe(JSON.parse(rt.decode(await file.arrayBuffer())));
    if(rev!==generation||!$("modal").open)return;
    for(const name of [...candidate.keys,...candidate.ignore])
      if(tables.some(tab=>!tab?.index.has(name)))throw new rt.DataError("missing");
    invalidateReads();rules=candidate;inferred=false;run();$("modal").close();
  }catch(e){if(rev===generation)warn(e instanceof rt.DataError?errorText(e):t("ruleError"));}
};
for(const i of [0,1]){
  $("open"+i).onclick=()=>$("input"+i).click();
  $("paste"+i).onclick=()=>paste(i);
  $("input"+i).onchange=e=>{readFiles([...e.target.files],i);e.target.value="";};
  $("slot"+i).ondragover=e=>{if(e.dataTransfer.types.includes("Files"))$("slot"+i).classList.add("over");};
  $("slot"+i).ondragleave=()=>$("slot"+i).classList.remove("over");
}
document.addEventListener("dragover",e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault();});
document.addEventListener("drop",e=>{
  if(!e.dataTransfer.files.length)return;
  if($("compareView").hidden){e.preventDefault();return;}
  e.preventDefault();
  for(const i of [0,1])$("slot"+i).classList.remove("over");
  const slot=e.target.closest("#slot1")?1:e.target.closest("#slot0")?0:!demo&&tables[0]&&!tables[1]?1:0;
  readFiles([...e.dataTransfer.files],slot);
});
$("dialect").onchange=e=>{
  const last=$("dialect").dataset.last || "auto";
  invalidateReads();
  try {
    if(demo) setPair([null,null]);else setPair(sources);
    e.target.dataset.last=e.target.value;
  }catch(err){e.target.value=last;status(errorText(err));}
};
$("lang").onclick=()=>{zh=!zh;status("");paint();};
$("guide").onclick=()=>{
  const container=dialog(t("help"));
  for(const i of [1,2,3])container.append(el("h3",null,t("guide"+i)),el("p",null,t("step"+i)));
};
$("example").onclick=()=>{
  const container=dialog(t("examples"));
  for(const kind of ["main","second"])container.append(choice(t(kind+"Sample"),t(kind+"Tip"),()=>{
    $("modal").close();sample(kind);
  }));
  container.append(choice(t("workbook"),t("tabsTip"),tryWorkbook));
  container.append(choice(t("caseOpen"),t("caseRead"),()=>{
    $("modal").close();$("input0").click();
  }));
};
$("clear").onclick=()=>{invalidateReads();$("dialect").value=$("dialect").dataset.last="auto";setPair([null,null]);};
$("swap").onclick=()=>{invalidateReads();sources.reverse();tables.reverse();run();};
$("rules").onclick=editRules;
$("export").onclick=openExport;
$("modal").onclose=()=>{$("content").replaceChildren();warn();};
$("close").onclick=()=>$("modal").close();
$("pin").onclick=$("unpin").onclick=()=>setPin(-1);
$("query").oninput=()=>{focus=0;$("rows").scrollTop=0;applySearch();};
$("prev").onclick=()=>select(focus-1);
$("next").onclick=()=>select(focus+1);
$("prevPage").onclick=()=>select((Math.floor(focus/pageSize)-1)*pageSize);
$("nextPage").onclick=()=>select((Math.floor(focus/pageSize)+1)*pageSize);
$("saveApp").onclick=()=>save("rowtrail.html",standalone,"text/html");
document.addEventListener("keydown",e=>{
  if($("compareView").hidden || !result || !visible.length || $("modal").open || e.ctrlKey || e.metaKey || e.shiftKey ||
     e.altKey || e.isComposing || ["INPUT","SELECT","TEXTAREA"].includes(e.target.tagName)) return;
  if(e.key==="j" || e.key==="k"){e.preventDefault();select(focus+(e.key==="j"?1:-1));}
});
sample();
