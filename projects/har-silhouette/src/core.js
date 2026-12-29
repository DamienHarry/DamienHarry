/* HAR Silhouette. The portable format is built from a fixed set of fields. */
"use strict";
const Silhouette=(()=>{
  const FORMAT="har-silhouette/1";
  const MAX_BYTES=32*1024*1024, MAX_REQUESTS=10000, MAX_SPAN=86400000;
  const PHASES=["blocked","dns","connect","send","wait","receive","other"];
  const KINDS=["document","script","style","image","font","data","media","other"];
  const issues={
    size:["Each selected capture must fit in 32 MiB after decompression.","每份选定记录解压后需在 32 MiB 以内。"],
    archive:["Cannot read this archive. Choose an unencrypted ZIP or a single gzip stream, or extract a capture first.","压缩文件无法读取，请选用未加密的 ZIP 或单条 gzip 数据流，也可先解压一份记录。"],
    noTracks:["No nonempty HAR or Playwright .network file at the top level of this ZIP.","ZIP 根目录未找到非空的 HAR 或 Playwright .network 文件。"],
    directory:["This ZIP directory exceeds the local limits. Extract the capture you need.","ZIP 目录超出读取限制，请先解压需要的记录。"],
    trace:["Expected one Playwright resource snapshot per line in the .network file.","请选择每行包含一条 Playwright 网络快照的 .network 文件。"],
    canceled:["Import canceled.","已取消导入。"],
    compression:["This browser cannot decompress this file. Extract it locally and open the capture.","当前浏览器不支持此压缩格式，请先在本地解压，再打开记录。"],
    utf8:["Choose a UTF-8 file.","请选择 UTF-8 文件。"],
    json:["Invalid JSON. Use a HAR or a Silhouette JSON report.","JSON 格式无效，请选择 HAR 文件或 Silhouette 报告。"],
    shape:["Expected a HAR log with an entries array.","HAR 文件需要包含 log.entries 数组。"],
    none:["No entries have a valid start time and duration.","找不到同时具有有效开始时间和持续时间的请求。"],
    many:["A capture may include up to 10,000 entries.","每份记录最多包含一万个请求。"],
    span:["Use a capture spanning no more than 24 hours.","请选择总跨度不超过 24 小时的记录。"],
    report:["This report has invalid or unexpected fields.","报告含无效或额外字段。"],
    io:["Could not read this file.","无法读取该文件。"]
  };
  class CaptureError extends Error {
    constructor(code){super(issues[code][0]);this.code=code;}
    local(zh){return issues[this.code][+zh];}
  }
  const finite=value=>typeof value==="number" && Number.isFinite(value) && value>=0;
  const integer=(value,max)=>Number.isSafeInteger(value) && value>=0 && value<=max;
  const sum=values=>values.reduce((n,x)=>n+x,0);
  const object=v=>!!v && typeof v==="object" && !Array.isArray(v);

  // Only full calendar timestamps carrying a UTC designator or an offset qualify.
  function startTime(value) {
    if(typeof value!=="string" || value.length>45)return NaN;
    const match=/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/i.exec(value);
    if(!match)return NaN;
    const day=new Date(match[1]+"T00:00:00Z");
    if(!Number.isFinite(+day)||day.toISOString().slice(0,10)!==match[1])return NaN;
    return Date.parse(value);
  }
  function kindOf(entry) {
    const type=entry._resourceType;
    switch(type) {
      case "document": case "script": case "image": case "font": case "media": return type;
      case "stylesheet": return "style";
      case "fetch": case "xhr": return "data";
    }
    const raw=entry.response?.content?.mimeType;
    const mime=typeof raw==="string"?raw.split(";",1)[0].trim().toLowerCase():"";
    if(mime.startsWith("image/"))return "image";
    if(mime.startsWith("font/")||mime.includes("woff"))return "font";
    if(mime.startsWith("audio/")||mime.startsWith("video/"))return "media";
    if(mime==="text/html"||mime==="application/xhtml+xml")return "document";
    if(mime==="text/css")return "style";
    if(mime.includes("javascript")||mime.includes("ecmascript"))return "script";
    if(mime==="application/json"||mime.endsWith("+json")||mime.endsWith("/xml"))return "data";
    return "other";
  }
  function siteOf(raw,sites){
    if(typeof raw!=="string")return 0;
    try{
      const url=new URL(raw);
      if(url.protocol!=="https:" && url.protocol!=="http:")return 0;
      if(!sites.has(url.origin))sites.set(url.origin,sites.size+1);
      return sites.get(url.origin);
    }catch{return 0;}
  }
  // SSL is already part of connect in HAR 1.2. Round cumulative boundaries
  // instead of separately rounding each phase and shifting the endpoint.
  function phases(timings,total) {
    const src=object(timings)?timings:{};
    const values=PHASES.slice(0,6).map(key=>finite(src[key])?src[key]:0);
    const measured=sum(values);
    const duration=Math.round(total);
    if(measured>total+Math.max(1,total*0.01)) {
      return {parts:[0,0,0,0,0,0,duration],waitKnown:false,quality:"inconsistent"};
    }
    const parts=[];
    let elapsed=0,used=0;
    for(const value of values){
      elapsed+=value;
      const edge=Math.min(duration,Math.round(elapsed));
      parts.push(edge-used);used=edge;
    }
    parts.push(duration-used);
    const partial=["send","wait","receive"].some(k=>!finite(src[k])) || duration>used;
    return {parts,waitKnown:finite(src.wait),quality:partial?"partial":"ok"};
  }
  function fromHAR(data) {
    const entries=data?.log?.entries;
    if(!Array.isArray(entries))throw new CaptureError("shape");
    if(entries.length>MAX_REQUESTS)throw new CaptureError("many");
    const sites=new Map(), requests=[];
    for(const [i,entry] of entries.entries()) {
      const at=startTime(entry?.startedDateTime);
      if(!Number.isFinite(at) || !finite(entry?.time))continue;
      if(entry.time>MAX_SPAN)throw new CaptureError("span");
      const status=entry.response?.status;
      const family=integer(status,599)&&status>=100?Math.floor(status/100):0;
      requests.push({no:i+1,at,duration:Math.round(entry.time),
        site:siteOf(entry.request?.url,sites),kind:kindOf(entry),family,
        ...phases(entry.timings,entry.time)});
    }
    if(!requests.length)throw new CaptureError("none");
    requests.sort((a,b)=>a.at-b.at || a.no-b.no);
    const epoch=requests[0].at;
    for(const req of requests) {
      req.at-=epoch;
      if(req.at+req.duration>MAX_SPAN)throw new CaptureError("span");
    }
    return {format:FORMAT,skipped:entries.length-requests.length,requests};
  }
  const fields=["no","at","duration","site","kind","family","parts","waitKnown","quality"];
  const exact=(obj,allowed)=>object(obj)&&Object.keys(obj).length===allowed.length&&allowed.every(k=>Object.hasOwn(obj,k));
  function portable(data) {
    const invalid=()=>{throw new CaptureError("report");};
    if(!exact(data,["format","skipped","requests"]) || data.format!==FORMAT ||
       !integer(data.skipped,MAX_REQUESTS) || !Array.isArray(data.requests) || !data.requests.length ||
       data.requests.length+data.skipped>MAX_REQUESTS)invalid();
    const n=data.requests.length,seen=new Set(),sites=new Set();
    const requests=data.requests.map(row=>{
      if(!exact(row,fields) || !integer(row.no,n+data.skipped) || !row.no || seen.has(row.no) ||
         !integer(row.site,n) || !integer(row.family,5) || !KINDS.includes(row.kind) ||
         !integer(row.at,MAX_SPAN) || !integer(row.duration,MAX_SPAN-row.at) ||
         !Array.isArray(row.parts) || row.parts.length!==PHASES.length ||
         !row.parts.every(p=>integer(p,row.duration)) || sum(row.parts)!==row.duration ||
         !["ok","partial","inconsistent"].includes(row.quality) || typeof row.waitKnown!=="boolean" ||
         (!row.waitKnown && row.parts[4]!==0) ||
         (row.quality==="ok" && (!row.waitKnown || row.parts[6]!==0)) ||
         (row.quality==="inconsistent" && (row.parts[6]!==row.duration || row.waitKnown)))invalid();
      seen.add(row.no);if(row.site)sites.add(row.site);
      return {no:row.no,at:row.at,duration:row.duration,site:row.site,kind:row.kind,
        family:row.family,parts:[...row.parts],waitKnown:row.waitKnown,quality:row.quality};
    });
    requests.sort((a,b)=>a.at-b.at || a.no-b.no);
    if(requests[0].at!==0 || [...sites].some(site=>site>sites.size))invalid();
    return {format:FORMAT,skipped:data.skipped,requests};
  }
  function parse(text){
    if(typeof text!=="string"||text.length>MAX_BYTES)throw new CaptureError("size");
    let data;
    try { data=JSON.parse(text.replace(/^\uFEFF/,"")); }
    catch { throw new CaptureError("json"); }
    if(object(data) && Object.hasOwn(data,"format"))return portable(data);
    return fromHAR(data);
  }
  function decode(bytes){
    if(bytes.byteLength>MAX_BYTES)throw new CaptureError("size");
    let text;
    try {text=new TextDecoder("utf-8",{fatal:true}).decode(bytes);}
    catch {throw new CaptureError("utf8");}
    return parse(text);
  }

  // Half-open intervals. Attribute wall time once, even when many requests
  // overlap. Solo measures observed concurrency, not critical-path savings.
  function analyze(input) {
    const data=portable(input), reqs=data.requests;
    const span=Math.max(...reqs.map(r=>r.at+r.duration));
    const events=new Map();
    function event(t) {
      if(!events.has(t))events.set(t,{start:[],end:[]});
      return events.get(t);
    }
    event(0);event(span);
    for(const r of reqs) {
      if(!r.duration)continue;
      event(r.at).start.push(r.no);event(r.at+r.duration).end.push(r.no);
    }
    const active=new Set(),solo=new Map(),segments=[];
    const byNo=new Map(reqs.map(r=>[r.no,r])),waitingAlone=new Map();
    let prev=0,peak=0,idle=0,alone=0,overlap=0,longestGap=null;
    for(const t of [...events.keys()].sort((a,b)=>a-b)) {
      const width=t-prev;
      if(width>0) {
        const count=active.size;
        segments.push({at:prev,duration:width,count});
        if(!count) {
          idle+=width;
          if(!longestGap||width>longestGap.duration)longestGap={at:prev,duration:width};
        } else if(count===1) {
          alone+=width;
          const no=active.keys().next().value;
          solo.set(no,(solo.get(no)||0)+width);
          // Only place a wait within a fully attributed timeline. A partial
          // row may have a measured wait but an unreliable start offset.
          const r=byNo.get(no);
          if(r.quality==="ok"){
            const [queue,dns,connect,send,wait]=r.parts;
            const start=r.at+queue+dns+connect+send;
            const intersection=Math.max(0,Math.min(t,start+wait)-Math.max(prev,start));
            waitingAlone.set(no,(waitingAlone.get(no)||0)+intersection);
          }
        } else overlap+=width;
        peak=Math.max(peak,count);
      }
      const point=events.get(t);
      for(const no of point.end)active.delete(no);
      for(const no of point.start)active.add(no);
      prev=t;
    }
    const waits=waitTimes(reqs);
    const counts={requests:reqs.length,skipped:data.skipped,span,peak,idle,alone,overlap,
      errors:reqs.filter(r=>r.family>=4).length,unknownStatus:reqs.filter(r=>!r.family).length,
      partial:reqs.filter(r=>r.quality==="partial").length,
      inconsistent:reqs.filter(r=>r.quality==="inconsistent").length,
      measuredWaits:waits.length,p95Wait:percentile95(waits)};
    return {data,counts,segments,longestGap,rows:reqs.map(r=>({...r,solo:solo.get(r.no)||0,
      soloWait:r.quality==="ok"?(waitingAlone.get(r.no)||0):null}))};
  }
  function waitTimes(rows){return rows.filter(r=>r.waitKnown).map(r=>r.parts[4]).sort((a,b)=>a-b);}
  function percentile95(sorted){return sorted.length?sorted[Math.ceil(sorted.length*0.95)-1]:null;}

  // A comparison is an aggregate projection of two independently validated
  // captures. Neither origin numbers nor request IDs are stable across loads.
  function projection(input) {
    const {counts,rows}=analyze(input);
    const soloWait=sum(rows.map(r=>r.soloWait??0));
    const soloUncertain=sum(rows.filter(r=>r.soloWait===null).map(r=>r.solo));
    const soloOther=counts.alone-soloWait-soloUncertain;
    const totals={...counts,soloWait,soloOther,soloUncertain};
    const kinds=KINDS.map(kind=>{
      const subset=rows.filter(r=>r.kind===kind),waits=waitTimes(subset);
      return {requests:subset.length,measuredWaits:waits.length,p95Wait:percentile95(waits),
        errors:subset.filter(r=>r.family>=4).length};
    });
    const status={unknown:0,"1xx":0,"2xx":0,"3xx":0,"4xx":0,"5xx":0};
    for(const r of rows)status[r.family?r.family+"xx":"unknown"]++;
    return {totals,kinds,status};
  }
  function pair(baseline,current){
    const delta={};
    for(const key of Object.keys(current)){
      delta[key]=baseline[key]===null||current[key]===null?null:current[key]-baseline[key];
    }
    return {baseline,current,delta};
  }
  function compare(baseline,current) {
    const a=projection(baseline),b=projection(current);
    return {format:"har-silhouette-compare/1",unit:"ms",...pair(a.totals,b.totals),
      status:pair(a.status,b.status),resources:KINDS.map((kind,i)=>({kind,...pair(a.kinds[i],b.kinds[i])}))};
  }
  function totals(input) {
    const {counts:c}=analyze(input);
    return {format:"har-silhouette-counts/1",unit:"ms",...c};
  }
  return Object.freeze({FORMAT,MAX_BYTES,MAX_REQUESTS,MAX_SPAN,PHASES:Object.freeze(PHASES),
    KINDS:Object.freeze(KINDS),CaptureError,parse,decode,fromHAR,portable,analyze,totals,compare});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=Silhouette;
