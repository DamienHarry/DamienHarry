"use strict";
const h=Silhouette,$=id=>document.getElementById(id);
const pageText="<!doctype html>\n"+document.documentElement.outerHTML;
const demoReport=JSON.parse($("sample").textContent);
const earlierDemo=JSON.parse($("prior").textContent);
const color=["#8497b8","#ec91be","#ad95ff","#70d4ba","#f2b269","#6acedf","#697387"];
const phaseText=[["Queue","排队"],["DNS","DNS"],["Connect","连接"],["Send","发送"],["Wait","等待"],["Receive","接收"],["Other","其他"]];
const text={
  title:["Network waterfall","请求瀑布图"],sample:["Sample capture","模拟记录"],local:["Local processing","本机处理"],
  desc:["Drop a HAR, .har.gz or Playwright trace ZIP. To compare two runs, put the baseline first.","拖入 HAR、.har.gz 或 Playwright 追踪 ZIP。对比两份记录时，基准在前。"],
  trackName:["Track","记录"],pickTrack:["Choose a network track","选择网络记录"],
  trackHelp:["Track numbers follow ZIP order. Only selected captures are decompressed. Screenshots, source code and attachments stay packed.","按压缩包顺序编号。只解压选中的记录，不解压截图、源码和附件。"],
  trackLarge:["Exceeds 32 MiB","超过 32 MiB"],
  zipExample:["Try a two-run ZIP","试用双记录 ZIP"],
  getZip:["Save sample ZIP","下载示例 ZIP"],
  pickBoth:["Compare two tracks in this ZIP","对比此 ZIP 中的两份记录"],
  chooseOne:["Or open one track","或单独打开一份"],
  selectSide:["Pick a baseline and a different current track. The order follows the ZIP directory.","选择基准和本次记录，两者不能相同。编号按 ZIP 目录顺序排列。"],
  trackInfo:["Playwright network","Playwright 网络"],
  pickAgain:["Reopen the ZIP to select a different track.","重新打开 ZIP 可以选择其他记录。"],
  compressed:["Pick one HAR or .network file from the root of a ZIP. For a Playwright trace, this shows recorded network snapshots only. It does not replay the session. Keep all trace archives private.","ZIP 仅支持根目录下的 HAR 或 .network 文件。Playwright 追踪仅显示网络快照，无法回放操作。请勿公开原始追踪包。"],
  compare:["Compare runs","对比两次记录"],exitCompare:["End comparison","结束对比"],addBase:["Add baseline","添加基准"],
  comparison:["Where did the time go?","时间差在哪里？"],swap:["Swap runs","交换顺序"],
  spanChange:["change in span","跨度变化"],elapsed:["Elapsed · ms","时间 · 毫秒"],
  base:["Baseline","基准"],current:["Current","本次"],change:["Change","变化"],
  waitAlone:["Solo wait","单请求等待"],soloOther:["Other solo time","单请求其他阶段"],
  soloUncertain:["Solo, timing unclear","单请求计时不全"],idleTime:["Idle","空闲"],overlap:["Parallel","并行"],
  soloWaitNote:["Solo wait counts only the time when the sole active request was waiting for a response and its timing was complete. The five categories add up to each span.","单请求等待只统计唯一活动请求处于等待响应阶段且计时完整的时间。五类时间之和等于记录跨度。"],
  breakdown:["Wait samples, HTTP status and resource types","等待样本、HTTP 状态与资源类型"],
  metric:["Metric","指标"],resourceP95:["p95 · ms","p95 · 毫秒"],measured:["Measured waits","有等待记录"],
  noStatus:["Unknown status","状态未知"],missing:["Partial timings","计时不全"],conflict:["Inconsistent timings","计时矛盾"],skipped:["Skipped","跳过"],
  inspectKind:["Show current requests by wait","按等待时间查看本次请求"],
  readP95:["Each resource shows p95 wait in ms, then measured waits / requests. A dash means unavailable. Choose a type to inspect the current run, longest wait first.","每类资源上方是等待 p95 毫秒数，下方是有等待记录的请求数 / 总请求数。横线表示无可用数据。点资源类型，可按等待时间从长到短查看本次请求。"],
  compareNote:["Current minus baseline. Requests and sites are never paired. Differences alone cannot establish a cause.","变化为本次减去基准。未配对请求或站点。差值本身无法确定原因。"],
  currentWaterfall:["Current waterfall","本次请求瀑布图"],
  mix:["The counts by resource type changed. Check the mix before comparing p95.","各类资源的请求数有变化，比较 p95 前请核对样本构成。"],
  coverage:["Incomplete data. Check timing and status coverage in both captures below.","数据不完整。请展开下表核对两份记录的计时与状态覆盖情况。"],
  deltaMD:["Comparison Markdown","对比 Markdown"],deltaMDHint:["Two runs, their differences and timing coverage. No request or site identifiers.","两次记录的汇总、差值和计时覆盖情况，无请求或站点编号。"],
  deltaJSON:["Comparison JSON","对比 JSON"],deltaJSONHint:["Aggregate changes for CI. This file cannot be reopened as a waterfall.","适用于持续集成的汇总差值。这种文件无法重新打开为瀑布图。"],
  changes:["Both captures","两份记录"],onlyCurrent:["Current capture only","仅本次记录"],
  fourth:["Compare two captures","比较两次记录"],
  step4:["Try Compare runs in the sample. For your own data, open the current capture and choose Add baseline for the earlier one. Or drop two files, baseline first. Check the totals and swap if needed. One new file replaces the whole view. Never mix a sample with private data.","示例中可以直接点「对比两次记录」。使用自有文件时，先打开本次记录，再点「添加基准」选择之前的记录。也可一次拖入两份文件，基准在前。请核对跨度，必要时交换顺序。新打开一份文件会替换整个视图。示例和个人记录分开使用。"],
  open:["Open file","打开文件"],export:["Export report","导出报告"],guide:["Guide","使用指南"],
  span:["Total span","记录跨度"],requests:["Requests","请求数"],peak:["Peak in flight","并发峰值"],active:["Concurrency","并发趋势"],
  wait95:["p95 wait","等待 p95"],duration:["Duration","耗时"],start:["Start time","开始时间"],site:["Site","站点"],
  type:["Resource","资源"],all:["All","全部"],issues:["HTTP errors","HTTP 错误"],solo:["Solo time","单独占用"],
  unknown:["Timing issues","计时异常"],noMatch:["No matching requests","没有匹配的请求"],reset:["Reset filters","重置筛选"],
  allocation:["Time on the network","时间分配"],parallel:["Parallel","多个请求"],idle:["Idle","没有请求"],
  soloNote:["Each millisecond is counted once. Solo time means one request was active. It does not predict how much faster the page could load.","每毫秒只归入一类。单独占用表示只有一个请求在运行，无法据此预测页面能加速多少。"],
  zoom:["Inspect gap","查看空闲区间"],unzoom:["Full timeline","完整时间轴"],gap:["Longest idle gap","最长空闲"],continuous:["No idle interval","记录中未出现空闲区间"],
  navigate:["Select request","逐项切换"],prev:["Previous request (K)","上一个请求 (K)"],next:["Next request (J)","下一个请求 (J)"],
  prevPage:["Previous page","上一页"],nextPage:["Next page","下一页"],close:["Close","关闭"],
  allTypes:["All resources","所有资源"],sort:["Sort","排序"],longest:["Longest first","按总耗时"],soloSort:["Most solo time","按单独占用"],waitSort:["Longest wait","按等待时长"],
  timing:["Request timing","请求时序"],noWait:["Wait unavailable","无等待记录"],partial:["Some phases were unavailable.","部分阶段没有可用数据。"],
  inconsistent:["The phase sum exceeds the recorded duration. Only the total is shown.","分段时间之和超过总时长，仅保留总时长。"],
  noActive:["Other requests cover this whole interval.","此区间内始终有其他请求并行。"],zero:["No measurable duration at millisecond precision.","毫秒精度下没有可测时长。"],
  alone:["No other captured request was active during this time.","在这段时间内，没有其他已记录的请求同时运行。"],
  saveApp:["Save offline app","下载离线版"],privacy:["URLs, headers and bodies stay out of these reports.","报告不含网址、请求头或正文。"],
  clear:["Clear","清空"],landing:["Drop a HAR, Playwright trace or portable report","拖入 HAR、Playwright 追踪或可重开报告"],
  types:["UTF-8 · gzip or ZIP · 32 MiB per capture · 10,000 requests · 24-hour span","UTF-8 · 支持 gzip 或 ZIP · 单份 32 MiB · 最多 1 万个请求 · 跨度不超过 24 小时"],
  loadSample:["Load sample","载入示例"],one:["Choose one file, or two with the baseline first.","请选择一份文件，或选择两份，基准在前。"],reading:["Reading locally…","正在本机读取…"],
  kept:["Previous view retained.","保留上次视图。"],quality:["All timings accounted for","计时数据完整"],view:["Select a request","请选择请求"],
  html:["Static HTML","静态 HTML"],htmlHint:["A script-free waterfall with the 300 longest requests and totals for the full capture.","无需脚本即可查看。展示耗时最长的 300 个请求及完整汇总。"],
  json:["Portable JSON","可重开的 JSON"],jsonHint:["Reopen every timing in Silhouette. Includes temporary site numbers, status groups, resource types and relative timings.","可重新载入全部时序，含站点临时编号、状态码分组、资源类型和相对计时。"],
  md:["Markdown for an issue","Issue 用 Markdown"],mdHint:["Aggregate counts and occupancy without individual requests.","仅汇总统计与时间分配，无单个请求。"],
  totals:["Counts JSON","汇总 JSON"],totalsHint:["Machine-readable aggregates for CI. No per-request data.","适合持续集成的机器可读汇总，无逐请求信息。"],
  shareNote:["Exports cover the entire capture, independent of filters. No raw URL, absolute timestamp, payload, cookie or header is included. Timing patterns and counts can still identify a service. Review before sharing.","导出基于完整记录，不受筛选影响。不含原网址、绝对时间、正文、Cookie 或请求头。时序和计数仍可能透露服务特征，请在分享前检查。"],
  first:["Find the gap","寻找空闲区间"],second:["Read the numbers","理解统计"],third:["Keep the raw file private","保管好原始文件"],
  step1:["In the sample, choose Inspect gap. A 280 ms interval separates the first burst from request #11. Select Solo time to find requests running alone. Switch back to Full timeline to restore the original scale.","在示例中点击「查看空闲区间」。第一次集中请求结束后，经过 280 毫秒才出现第 11 个请求。使用「单独占用」筛选独自运行过的请求，点击「完整时间轴」恢复。"],
  step2:["Bars use the first valid request as time zero. # is the original entry number. S1, S2 and so on group HTTP origins inside one file only. The p95 is the nearest rank among recorded waits. No timings are inferred from absent phases. TLS is included in Connect.","第一条有效请求为零点，# 表示原文件中的序号。S1、S2 等站点编号只在本文件内有效。等待 p95 用有记录的等待时长按最近秩计算。缺失阶段不做推测，TLS 已包含在连接内。"],
  step3:["Open a local HAR exported by browser developer tools, or a portable JSON from this app. Keep real captures off issue trackers and public repositories. This app discards raw fields and makes no network requests. Browser extensions and downloaded reports are outside its control.","选择浏览器开发者工具导出的本地 HAR，或本应用导出的可重开 JSON。请勿公开原始记录。应用不请求外部数据，解析后仅保留白名单字段。浏览器扩展和下载后文件的使用不受应用控制。"]
};
const sources=new WeakMap();
let zh=/^zh/i.test(navigator.language), result=null, sample=false, loadId=0;
let baseline=null, comparison=null, reading=false;
let mode="all", category="all", order="start", selection=0, zoom=false, rows=[], windowRange=[0,1];
const pageSize=75;
const t=id=>text[id][+zh];
const fmt=n=>n.toLocaleString(zh?"zh-CN":"en-US");
const ms=n=>n===null?"—":fmt(n)+" ms";
const seconds=n=>Number((n/1000).toFixed(3))+" s";
const duration=n=>n>=1000?seconds(n):ms(n);
function el(tag,cls,content){
  const item=document.createElement(tag);if(cls)item.className=cls;
  if(content!==undefined)item.textContent=content;return item;
}
function button(name,cls,onclick){
  const b=el("button",cls,name);b.type="button";b.onclick=onclick;return b;
}
function aria(node,label){node.setAttribute("aria-label",label);node.title=label;}
function tone(node,fill){node.style.setProperty("--color",fill);return node;}
function notify(message=""){$("notice").hidden=!message;$("notice").textContent=message;}
function translate(){
  document.documentElement.lang=zh?"zh-CN":"en";$("lang").textContent=zh?"English":"中文";
  document.querySelectorAll("[data-t]").forEach(item=>item.textContent=t(item.dataset.t));
  for(const id of ["prev","next","prevPage","nextPage","close","sort"])aria($(id),t(id));
  aria($("kind"),t("type"));
  $("kind").replaceChildren(new Option(t("allTypes"),"all"),...h.KINDS.map(kind=>
    new Option(Report.kind({kind},zh),kind)));
  $("kind").value=category;
  $("sort").replaceChildren(...["start","longest","waitSort","soloSort"].map(key=>new Option(t(key),key)));
  $("sort").value=order;
  $("legend").replaceChildren(...phaseText.map((titles,i)=>{
    const key=el("span");key.append(tone(el("i","swatch"),color[i]),titles[+zh]);return key;
  }));
}
function number(id,value,unit="") {
  const b=$(id);b.textContent=value;
  if(unit)b.append(el("small",null,unit));
}
function timeStat(id,n) {
  if(n===null)number(id,"—");
  else if(n>=1000)number(id,String(Number((n/1000).toFixed(2))),"s");
  else number(id,fmt(n),"ms");
  $(id).title=ms(n);
}
function overview(){
  const {counts:c,segments}=result;
  timeStat("span",c.span);number("count",fmt(c.requests));number("peak",fmt(c.peak));
  timeStat("wait95",c.p95Wait);number("errors",fmt(c.errors));
  $("errors").classList.toggle("warn",c.errors>0);
  $("sampleEnd").textContent="0 – "+duration(c.span);
  // Peak per horizontal bin preserves narrow bursts on large captures.
  const bins=new Uint16Array(200);
  for(const seg of segments){
    const start=Math.floor(seg.at/c.span*bins.length);
    const end=Math.min(bins.length,Math.ceil((seg.at+seg.duration)/c.span*bins.length));
    for(let j=start;j<end;j++)bins[j]=Math.max(bins[j],seg.count);
  }
  let d="M0 53",last=-1;
  for(const [i,value] of bins.entries()){
    if(last===value)continue;
    const y=53-49*value/(c.peak||1);
    d+="H"+2*i+"V"+y.toFixed(1);last=value;
  }
  $("line").setAttribute("d",d+"H400");$("area").setAttribute("d",d+"H400V54H0Z");
  $("timeRows").replaceChildren();$("occupancy").replaceChildren();
  for(const [key,n,fill] of [["solo",c.alone,"#75dced"],["parallel",c.overlap,"#b39aff"],["idle",c.idle,"#f1b76d"]]){
    const item=el("div","pair time"),name=el("span");
    name.append(tone(el("i","swatch"),fill),t(key));item.append(name,el("b",null,ms(n)));
    $("timeRows").append(item);
    if(n>0){
      const segment=tone(el("span"),fill);segment.style.flex=String(n);$("occupancy").append(segment);
    }
  }
  const flags=[];
  if(c.skipped)flags.push(c.skipped+(zh?" 条已跳过":" skipped"));
  if(c.unknownStatus)flags.push(c.unknownStatus+(zh?" 条状态未知":" unknown status"));
  if(c.partial)flags.push(c.partial+(zh?" 条计时不全":" partial timings"));
  if(c.inconsistent)flags.push(c.inconsistent+(zh?" 条计时不一致":" inconsistent timings"));
  $("quality").textContent=[flags.join(" · ")||t("quality"),(zh?"有效等待记录 ":"Wait samples ")+c.measuredWaits+"/"+c.requests].join(" · ");
}

function setWindow(){
  const g=result.longestGap,span=result.counts.span||1;
  if(zoom && g) {
    const pad=Math.min(span/4,Math.max(10,g.duration));
    windowRange=[Math.max(0,g.at-pad),Math.min(span,g.at+g.duration+pad)];
  } else windowRange=[0,span];
  const [lo,hi]=windowRange;
  const ticks=Array.from({length:5},(_,k)=>Math.round(lo+(hi-lo)*k/4));
  $("axis").replaceChildren(...ticks.map(n=>el("span",null,hi>=10000?seconds(n):n+(n===hi?" ms":""))));
  $("gap").textContent=g?t("gap")+" · "+ms(g.duration)+" ("+fmt(g.at)+"–"+ms(g.at+g.duration)+")":t("continuous");
  $("zoomGap").hidden=!g;
  $("zoomGap").textContent=t(zoom?"unzoom":"zoom");
}
function updateFilters(){
  const parent=$("filters");parent.replaceChildren();
  for(const key of ["all","issues","solo","unknown"]){
    const b=button(t(key),null,()=>{
      mode=key;
      for(const child of parent.children)child.setAttribute("aria-pressed",String(child===b));
      refreshRows(true);
    });
    b.setAttribute("aria-pressed",String(key===mode));parent.append(b);
  }
}
function refreshRows(reset=false){
  setWindow();
  const [lo,hi]=windowRange;
  rows=result.rows.filter(r=>{
    if(zoom && (r.at>hi || r.at+r.duration<lo))return false;
    if(category!=="all"&&category!==r.kind)return false;
    if(mode==="solo")return r.solo>0;
    if(mode==="issues")return r.family>=4;
    if(mode==="unknown")return r.quality!=="ok" || !r.family;
    return true;
  });
  const rank=row=>order==="longest"?row.duration:order==="soloSort"?row.solo:
    order==="waitSort"?(row.waitKnown?row.parts[4]:-1):-row.at;
  rows.sort((a,b)=>rank(b)-rank(a)||a.at-b.at||a.no-b.no);
  if(reset)selection=0;
  if(selection>=rows.length)selection=0;
  drawPage();
}
function paintTrack(row){
  const g=result.longestGap,[lo,hi]=windowRange;
  const pc=n=>100*n/(hi-lo)+"%";
  const track=el("span","water");
  if(g) {
    const band=el("span","band");band.style.left=pc(g.at-lo);band.style.width=pc(g.duration);track.append(band);
  }
  const start=Math.max(row.at,lo),end=Math.min(row.at+row.duration,hi);
  const strip=el("span","strip"+(end<=start?" zero":""));
  strip.style.left="min(calc(100% - 2px), "+pc(start-lo)+")";strip.style.width=pc(end-start);
  let edge=row.at;
  row.parts.forEach((n,i)=>{
    const visible=Math.min(edge+n,hi)-Math.max(edge,lo);
    edge+=n;
    if(visible<=0)return;
    const bar=tone(el("i"),color[i]);
    bar.style.flex=String(visible);
    bar.title=phaseText[i][+zh]+" · "+ms(n);
    strip.append(bar);
  });
  track.append(strip);
  return track;
}
function drawPage(){
  const start=Math.floor(selection/pageSize)*pageSize;
  $("found").textContent=fmt(rows.length)+" / "+fmt(result.counts.requests);
  $("pager").hidden=rows.length<=pageSize;
  $("prevPage").disabled=start===0;$("nextPage").disabled=start+pageSize>=rows.length;
  $("range").textContent=(start+1)+"–"+Math.min(start+pageSize,rows.length)+" / "+rows.length;
  const frag=document.createDocumentFragment();
  for(let j=start;j<Math.min(rows.length,start+pageSize);j++) {
    const row=rows[j];
    const item=button("","line",()=>choose(j,false));
    const resource=el("span","resource",Report.kind(row,zh));
    if(row.family>=4)resource.append(el("span","error",Report.status(row)));
    if(row.quality!=="ok")resource.append(el("span","error","*"));
    item.append(el("span","number",String(row.no)),resource,el("span","origin",Report.site(row)),
      paintTrack(row),el("span","ms",duration(row.duration)));
    // The native name follows the visible columns, including at narrow
    // widths. Supply extra timing details separately for assistive technology.
    const details=[Report.site(row),Report.status(row),t("start")+" "+ms(row.at),
      t("duration")+" "+ms(row.duration),t("solo")+" "+ms(row.solo)].join(" · ");
    item.setAttribute("aria-description",details);
    item.title="#"+row.no+" · "+Report.kind(row,zh)+" · "+details;
    frag.append(item);
  }
  if(!rows.length) {
    const empty=el("div","empty");
    empty.append(el("p",null,t("noMatch")),button(t("reset"),null,()=>{
      mode=category="all";zoom=false;selection=0;render();
    }));
    frag.append(empty);
  }
  $("rows").replaceChildren(frag);$("rows").scrollTop=0;
  choose(selection,false);
}
function choose(i,scroll=true) {
  if(i<0 || (rows.length && i>=rows.length))return;
  const previous=Math.floor(selection/pageSize);
  selection=i;
  if(Math.floor(i/pageSize)!==previous){drawPage();return;}
  $("prev").disabled=i<=0;$("next").disabled=i+1>=rows.length;
  $("rows").querySelector("[aria-current]")?.removeAttribute("aria-current");
  const detail=$("detail");detail.replaceChildren();
  if(!rows.length){$("selection").textContent=t("view");return;}
  const node=$("rows").children[i];node.setAttribute("aria-current","true");
  if(scroll){
    const list=$("rows");
    const top=node.getBoundingClientRect().top-list.getBoundingClientRect().top;
    if(top<0||top+node.offsetHeight>list.clientHeight)list.scrollTop+=top-list.clientHeight/2;
  }
  const r=rows[i];
  $("selection").textContent="#"+r.no+" · "+Report.kind(r,zh);
  const meta=el("div","flex meta");
  meta.append(el("span","code"+(r.family===2?" success":r.family>=4?" fail":""),Report.status(r)),
    Report.site(r)+" · "+fmt(r.at)+"–"+ms(r.at+r.duration));
  detail.append(meta);
  const donut=el("div","donut"),center=el("div");
  const stops=[];
  let start=0;
  for(const [k,n] of r.parts.entries()){
    if(!n)continue;
    const end=start+100*n/r.duration;
    stops.push(color[k]+" "+start+"% "+end+"%");start=end;
  }
  donut.style.background=stops.length?"conic-gradient("+stops.join(",")+")":"#35455a";
  center.append(el("strong",null,duration(r.duration)),el("small",null,t("duration")));donut.append(center);detail.append(donut);
  for(const [k,value] of r.parts.entries()) {
    if(!value && k!==4)continue;
    const line=el("div","pair phase"),name=el("span");
    name.append(tone(el("i","swatch"),color[k]),phaseText[k][+zh]);
    line.append(name,el("b",null,k===4&&!r.waitKnown?"—":ms(value)));
    detail.append(line);
  }
  if(r.quality!=="ok")detail.append(el("p","meta",t(r.quality)));
  const note=el("p","hint");
  note.append(el("b",null,ms(r.solo)+" · "+t("solo")),t(!r.duration?"zero":r.solo?"alone":"noActive"));
  if(r.solo && r.soloWait!==null)note.append(el("span","soloBreak",t("waitAlone")+" · "+ms(r.soloWait)));
  detail.append(note);
}
const elapsedFields=[
  ["idle","idleTime","#f1b76d"],["soloWait","waitAlone","#71d9eb"],
  ["soloOther","soloOther","#85dbaf"],["soloUncertain","soloUncertain","#b3c1d5"],
  ["overlap","overlap","#b39aff"]
];
function signed(value){
  return value===null?"—":(value>0?"+":"")+fmt(value);
}
function changeTable(id,title,metrics){
  const table=el("table","changeTable"),head=table.createTHead().insertRow(),body=table.createTBody();
  const caption=el("caption","srOnly",t(title));table.prepend(caption);
  for(const key of [title,"base","current","change"]){
    const th=el("th",null,t(key));th.scope="col";head.append(th);
  }
  for(const [field,name,fill,group=comparison] of metrics){
    const row=body.insertRow(),label=el("th");label.scope="row";row.append(label);
    if(fill)label.append(tone(el("i","swatch"),fill));
    if(group.kind && group.current.requests){
      const inspect=button(name,"plain",()=>{
        mode="all";zoom=false;category=group.kind;order="waitSort";
        $("kind").value=category;$("sort").value=order;
        updateFilters();refreshRows(true);
        $("kind").focus({preventScroll:true});$("waterfall").scrollIntoView({block:"start"});
      });
      inspect.dataset.kind=group.kind;
      aria(inspect,name+" · "+t("inspectKind"));label.append(inspect);
    }else label.append(name);
    for(const side of ["baseline","current","delta"]){
      const td=row.insertCell(),value=group[side][field];
      td.textContent=side==="delta"?signed(value):value===null?"—":fmt(value);
      if(side==="delta" && value)td.classList.add(value>0?"rising":"falling");
      if(group.kind&&side!=="delta"){
        const {measuredWaits,requests}=group[side];
        td.append(el("small",null,fmt(measuredWaits)+" / "+fmt(requests)));
      }
    }
  }
  const wrap=$(id);
  wrap.className="changeTableWrap";wrap.setAttribute("role","region");
  wrap.setAttribute("aria-label",t(title));wrap.tabIndex=0;
  wrap.replaceChildren(table);
}
function renderComparison(){
  const active=!!comparison;
  $("compare").hidden=!result;
  $("compare").disabled=$("swap").disabled=reading;
  $("compareLabel").textContent=t(active?"exitCompare":sample?"compare":"addBase");
  $("comparison").hidden=$("currentTag").hidden=!active;
  for(const id of ["delta","elapsed","elapsedBars","captureStats","typeStats","caution"])$(id).replaceChildren();
  if(!active)return;
  const {baseline:a,current:b,delta:d,resources,status}=comparison;
  $("delta").textContent=signed(d.span)+" ms";
  const scale=Math.max(1,a.span,b.span);
  for(const [label,data] of [["base",a],["current",b]]){
    const row=el("div","elapsedRow"),bar=el("div","elapsedBar");
    for(const [field,name,fill] of elapsedFields){
      if(!data[field])continue;
      const block=tone(el("i"),fill);
      block.style.width=(100*data[field]/scale)+"%";block.title=t(name)+" · "+ms(data[field]);
      bar.append(block);
    }
    row.append(el("span",null,t(label)),bar,el("b",null,ms(data.span)));$("elapsedBars").append(row);
  }
  changeTable("elapsed","elapsed",[
    ["span",t("span")],...elapsedFields.map(([k,name,color])=>[k,t(name),color])
  ]);
  changeTable("captureStats","metric",[
    ["requests",t("requests")],["peak",t("peak")],["p95Wait",t("wait95")+" (ms)"],
    ["measuredWaits",t("measured")],["4xx","HTTP 4xx",null,status],["5xx","HTTP 5xx",null,status],
    ["unknownStatus",t("noStatus")],["partial",t("missing")],["inconsistent",t("conflict")],["skipped",t("skipped")]
  ]);
  changeTable("typeStats","resourceP95",resources.filter(r=>r.baseline.requests||r.current.requests)
    .map(r=>["p95Wait",Report.kind(r,zh),null,r]));
  if([a,b].some(c=>c.skipped||c.unknownStatus||c.partial||c.inconsistent))$("caution").append(el("p",null,t("coverage")));
  if(resources.some(r=>r.delta.requests))$("caution").append(el("p",null,t("mix")));
}

function render(){
  translate();renderComparison();renderSources();
  $("tag").hidden=!sample;$("results").hidden=!result;$("landing").hidden=!!result;
  $("share").disabled=reading||!result;$("clear").disabled=!reading&&!result;
  if(result){overview();updateFilters();refreshRows();if(rows.length)choose(selection,true);}
  else {
    for(const id of ["rows","selection","detail","timeRows","occupancy","span","count","peak","wait95","errors","axis","sampleEnd","quality","found","gap","range"])$(id).replaceChildren();
    $("line").removeAttribute("d");$("area").removeAttribute("d");
    $("span").removeAttribute("title");$("wait95").removeAttribute("title");
    $("errors").classList.remove("warn");$("filters").replaceChildren();
    $("pager").hidden=true;
  }
}
function use(data,example=false,prior=null) {
  const analyzed=data?h.analyze(data):null;
  const changes=prior?h.compare(prior,analyzed.data):null;
  if(analyzed && sources.has(data))sources.set(analyzed.data,sources.get(data));
  result=analyzed;sample=example;baseline=prior;comparison=changes;reading=false;
  $("breakdown").open=false;
  mode=category="all";order="start";zoom=false;
  rows=[];windowRange=[0,1];selection=0;
  if(result) {
    let top=0;
    for(const [i,r] of result.rows.entries())if(r.solo>top){top=r.solo;selection=i;}
    if(selection>=pageSize)selection=0;
  }
  notify();render();

}

function save(name,body,type) {
  const href=URL.createObjectURL(new Blob([body],{type:type+";charset=utf-8"}));
  const node=el("a");node.href=href;node.download=name;
  document.body.append(node);node.click();node.remove();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
function dialog(title){
  $("modalTitle").textContent=title;$("content").replaceChildren();$("modal").showModal();
  return $("content");
}
function share(){
  const main=dialog(t("export"));
  main.append(el("p",null,t("shareNote")));
  function choice(key,extension,generate,type){
    const b=button("","choice",()=>{
      save("silhouette"+extension,generate(result.data),type);$("modal").close();
    });
    b.append(el("b",null,t(key)),el("small",null,t(key+"Hint")));main.append(b);
  }
  if(baseline){
    main.append(el("h3",null,t("changes")));
    choice("deltaMD","-comparison.md",d=>Report.changes(baseline,d,zh),"text/markdown");
    choice("deltaJSON","-comparison.json",d=>JSON.stringify(h.compare(baseline,d),null,2)+"\n","application/json");
    main.append(el("h3",null,t("onlyCurrent")));
  }
  choice("md",".md",d=>Report.markdown(d,zh),"text/markdown");
  choice("html",".html",d=>Report.html(d,zh),"text/html");
  choice("json",".json",d=>JSON.stringify(h.portable(d))+"\n","application/json");
  choice("totals","-counts.json",d=>JSON.stringify(h.totals(d),null,2)+"\n","application/json");
}
function trackLabel({kind,container,track},count){
  const name=kind==="network"?t("trackInfo"):kind==="har"?"HAR":"";
  const place=container==="zip"?"ZIP":container==="gzip"?"gzip":"";
  const number=count>1?t("trackName")+" "+track+" / "+count:"";
  return [name,place,number].filter(Boolean).join(" · ");
}
function renderSources(){
  const names=[];
  let multiple=false;
  for(const [key,data] of [["base",baseline],["current",result?.data]]){
    const info=sources.get(data);
    if(!info)continue;
    const label=trackLabel(info,info.count);
    if(label)names.push((baseline?t(key)+" · ":"")+label);
    multiple=multiple||info.count>1;
  }
  $("sources").hidden=!names.length;
  if(multiple)names.push(t("pickAgain"));
  $("sources").textContent=names.join("   /   ");
}
function pickTrack(tracks,side,both){
  const main=dialog(t("pickTrack")+(both?"":" · "+t(side)));
  main.append(el("p",null,t("trackHelp")));
  return new Promise((resolve,reject)=>{
    let choice=null;
    $("modal").addEventListener("close",()=>{
      if(choice)resolve(choice);
      else reject(new h.CaptureError("canceled"));
    },{once:true});
    const fits=tracks.filter(x=>x.size<=h.MAX_BYTES);
    if(both && fits.length>1){
      const box=el("section","trackBox");
      box.append(el("h3",null,t("pickBoth")),el("p",null,t("selectSide")));
      const fields=["base","current"].map((key,i)=>{
        const label=el("label",null,t(key));
        const select=el("select");
        select.id="zip-"+key;
        select.replaceChildren(...fits.map(entry=>new Option(
          "#"+entry.track+" · "+(entry.kind==="network"?t("trackInfo"):"HAR")+" · "+fmt(entry.size)+" B",String(entry.track))));
        select.selectedIndex=i;
        label.append(select);box.append(label);
        return select;
      });
      const confirm=button(t("compare"),"primary",()=>{
        choice=fields.map(field=>tracks[Number(field.value)-1]);
        $("modal").close();
      });
      confirm.id="compareTracks";
      for(const select of fields)select.onchange=()=>{confirm.disabled=fields[0].value===fields[1].value;};
      box.append(confirm);main.append(box,el("h3",null,t("chooseOne")));
    }
    for(const entry of tracks){
      const option=button("","choice",()=>{choice=[entry];$("modal").close();});
      option.disabled=entry.size>h.MAX_BYTES;
      const bytes=fmt(entry.size)+(zh?" 字节":" bytes");
      option.append(el("b",null,trackLabel(entry,tracks.length)),
        el("small",null,bytes+(option.disabled?" · "+t("trackLarge"):"")));
      main.append(option);
    }
    $("modal").scrollTop=0;
    (main.querySelector("select,button:enabled")||$("close")).focus({preventScroll:true});
  });
}
async function load(files,asBaseline=false){
  if(!files.length || $("modal").open || (asBaseline&&(!result||sample)))return;
  const id=++loadId;
  if(files.length>(asBaseline?1:2)){reading=false;render();notify(t("one"));return;}
  reading=true;
  $("share").disabled=$("compare").disabled=$("swap").disabled=true;
  $("clear").disabled=false;notify(t("reading"));
  try{
    const active=()=>loadId===id;
    // Read sequentially. Discard raw input as each side is projected and
    // keep the previous view intact until both files have validated.
    const values=[];
    for(const [i,file] of files.entries()){
      const tracks=await CaptureInput.index(CaptureInput.fromBlob(file),{extension:file.name,active});
      if(!active())return;
      const side=asBaseline || (files.length===2 && i===0)?"base":"current";
      const chosen=tracks.length===1?tracks:await pickTrack(tracks,side,!asBaseline&&files.length===1);
      for(const entry of chosen){
        const data=await entry.load();
        if(!active())return;
        const {kind,container,track}=entry;
        sources.set(data,{kind,container,track,count:tracks.length});
        values.push(data);
      }
    }
    if(asBaseline)use(result.data,false,values[0]);
    else use(values[values.length-1],false,values.length===2?values[0]:null);
  }catch(e){
    if(loadId!==id)return;
    reading=false;
    const reason=e instanceof h.CaptureError?e.local(zh):new h.CaptureError("io").local(zh);
    notify(reason+(result?" "+t("kept"):""));
    $("compare").disabled=$("swap").disabled=false;$("share").disabled=$("clear").disabled=!result;
  }
}
$("guide").onclick=()=>{
  const main=dialog(t("guide"));
  for(const [key,i] of ["first","second","third","fourth"].entries())main.append(el("h3",null,t(i)),el("p",null,t("step"+(key+1))));
  const fixture=()=>Uint8Array.from(atob($("sampleTracks").textContent),c=>c.charCodeAt(0));
  const example=button(t("zipExample"),"primary",()=>{
    const file=new File([fixture()],"two-runs.zip",{type:"application/zip"});
    $("modal").addEventListener("close",()=>load([file]),{once:true});
    $("modal").close();
  });
  example.id="exampleTracks";
  const download=button(t("getZip"),null,()=>save("two-runs.zip",fixture(),"application/zip"));
  download.id="getTracks";
  const links=el("div","trackButtons");
  links.append(example,download,button(t("loadSample"),null,()=>{$("modal").close();$("demo").click();}));
  main.append(el("p",null,t("compressed")),el("p",null,t("types")),links);
};
$("close").onclick=()=>$("modal").close();
$("modal").onclose=()=>{if(!$("modal").open)$("content").replaceChildren();};
$("lang").onclick=()=>{zh=!zh;render();if(reading)notify(t("reading"));};
$("compare").onclick=()=>{
  if(baseline)use(sample?demoReport:result.data,sample);
  else if(sample)use(demoReport,true,earlierDemo);
  else $("baseFile").click();
};
$("baseFile").onchange=e=>{load([...e.target.files],true);e.target.value="";};
$("swap").onclick=()=>{
  const keepOpen=$("breakdown").open;
  use(baseline,sample,result.data);
  $("breakdown").open=keepOpen;
};
$("load").onclick=()=>$("file").click();
$("file").onchange=e=>{load([...e.target.files]);e.target.value="";};
$("clear").onclick=()=>{loadId++;use(null);};
$("demo").onclick=()=>{loadId++;use(demoReport,true);};
$("share").onclick=share;
$("offline").onclick=()=>save("har-silhouette.html",pageText,"text/html");
$("kind").onchange=e=>{category=e.target.value;refreshRows(true);};
$("sort").onchange=e=>{order=e.target.value;refreshRows(true);};
$("zoomGap").onclick=()=>{zoom=!zoom;refreshRows(true);};
$("prev").onclick=()=>choose(selection-1);
$("next").onclick=()=>choose(selection+1);
$("prevPage").onclick=()=>choose((Math.floor(selection/pageSize)-1)*pageSize);
$("nextPage").onclick=()=>choose((Math.floor(selection/pageSize)+1)*pageSize);
document.addEventListener("keydown",e=>{
  if(!rows.length||$("modal").open||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.isComposing||
     ["INPUT","SELECT","TEXTAREA"].includes(e.target.tagName))return;
  if(e.key==="j"||e.key==="k"){e.preventDefault();choose(selection+(e.key==="j"?1:-1));}
});
document.addEventListener("dragover",e=>{
  if(e.dataTransfer.types.includes("Files")){e.preventDefault();document.body.classList.add("dragging");}
});
document.addEventListener("dragleave",e=>{if(!e.relatedTarget)document.body.classList.remove("dragging");});
document.addEventListener("drop",e=>{
  document.body.classList.remove("dragging");
  if(e.dataTransfer.files.length){e.preventDefault();load([...e.dataTransfer.files]);}
});
use(demoReport,true);
