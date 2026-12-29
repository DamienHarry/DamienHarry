#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const core=require("./src/core.js");
const input=require("./src/inputs.js");
const {gunzipSync,inflateRawSync}=require("node:zlib");
const report=require("./src/reports.js");
const help=[
  "Usage: node silhouette.cjs CAPTURE [options]",
  "  --format counts|markdown|json|html     Defaults to aggregate counts",
  "  --baseline FILE                       Compare against an earlier HAR or",
  "                                        portable JSON. Use counts or markdown.",
  "  --list-tracks                         List selectable ZIP members as anonymous JSON",
  "  --track N                             Read capture N from the current ZIP",
  "  --baseline-track N                    Read capture N from the baseline ZIP",
  "  --max-wait-increase MS                Limit growth in p95 wait vs baseline",
  "  --max-span-increase MS                Limit growth in full span vs baseline",
  "  --zh                                  Chinese Markdown or HTML",
  "  --max-wait MS                         Fail for p95 above MS or missing waits",
  "  --max-errors N                        Fail when 4xx + 5xx responses exceed N",
  "  --strict                              Fail on skipped, partial, inconsistent",
  "                                        or unknown statuses in either capture",
  "Absolute limits apply to the current capture. Increases require --baseline.",
  "Read a HAR, portable JSON, Playwright .network, trace ZIP or gzip file.",
  "Track numbers start at 1. Output goes to stdout.",
  "Exit 0 for success, 1 for a failed check, 2 for invalid input.",
  "Redirect to a NEW path, since the shell opens it before the program runs."
].join("\n")+"\n";

function inflate(bytes,format,size){
  const decompress=format==="gzip"?gunzipSync:inflateRawSync;
  const {buffer,engine}=decompress(bytes,{maxOutputLength:Math.max(1,size),info:true});
  if(engine.bytesWritten!==bytes.length)throw new core.CaptureError("archive");
  return buffer;
}
async function read(path,track,list=false) {
  const stat=fs.statSync(path);
  if(!stat.isFile())throw Error("Use a regular file.");
  const fd=fs.openSync(path,"r");
  try{
    const source={
      size:fs.fstatSync(fd).size,
      read(at,length){
        const data=Buffer.alloc(length);
        let used=0;
        while(used<length){
          const n=fs.readSync(fd,data,used,length-used,at+used);
          if(!n)throw new core.CaptureError("io");
          used+=n;
        }
        return data;
      }
    };
    const tracks=await input.index(source,{extension:path,inflate});
    if(list)return tracks.map(({kind,track,container,size})=>({track,kind,container,bytes:size,withinLimit:size<=input.MAX.bytes}));
    if(track===null&&tracks.length!==1)throw Error("Multiple captures. Use --list-tracks and choose --track or --baseline-track.");
    if(track!==null&&(!tracks[track-1]||tracks[track-1].container!=="zip"))
      throw Error("Choose a ZIP track listed by --list-tracks.");
    return await tracks[(track??1)-1].load();
  }finally{fs.closeSync(fd);}
}
async function run(argv) {
  if(argv.length===1&&argv[0]==="--help")return {text:help,exit:0};
  let path,format="counts",zh=false,strict=false,maxWait=null,maxErrors=null;
  let baselinePath=null,waitIncrease=null,spanIncrease=null,track=null,baselineTrack=null,list=false;
  const seen=new Set();
  for(let i=0;i<argv.length;i++) {
    const arg=argv[i];
    if(!arg.startsWith("--")){
      if(path) throw Error("Expected one capture.");
      path=arg;continue;
    }
    if(seen.has(arg))throw Error("Repeated option.");
    seen.add(arg);
    switch(arg) {
      case "--format": format=argv[++i];break;
      case "--zh":zh=true;break;
      case "--list-tracks":list=true;break;
      case "--track":case "--baseline-track":{
        const raw=argv[++i];
        if(!/^[1-9]\d*$/.test(raw)||Number(raw)>input.MAX.tracks)
          throw Error("Use a positive track number from --list-tracks.");
        if(arg==="--track")track=Number(raw);else baselineTrack=Number(raw);
        break;
      }
      case "--strict":strict=true;break;
      case "--baseline":
        baselinePath=argv[++i];
        if(!baselinePath || baselinePath.startsWith("--"))throw Error("Expected a baseline path.");
        break;
      case "--max-wait":case "--max-errors":
      case "--max-wait-increase":case "--max-span-increase":{
        const raw=argv[++i];
        if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw Error("Use whole, non-negative limits.");
        if(arg==="--max-wait")maxWait=Number(raw);
        else if(arg==="--max-errors")maxErrors=Number(raw);
        else if(arg==="--max-wait-increase")waitIncrease=Number(raw);
        else spanIncrease=Number(raw);
        break;
      }
      default: throw Error("Unknown option. Use --help.");
    }
  }
  if(!path || !["counts","markdown","json","html"].includes(format))throw Error("Check file and format. Use --help.");
  if((waitIncrease!==null||spanIncrease!==null)&&!baselinePath)
    throw Error("Increase budgets require --baseline.");
  if(baselinePath && !["counts","markdown"].includes(format))
    throw Error("Use counts or markdown with --baseline.");
  if(list){
    if(seen.size!==1)throw Error("Use --list-tracks alone with a single file.");
    return {text:JSON.stringify(await read(path,null,true),null,2)+"\n",exit:0};
  }
  if(baselineTrack!==null&&!baselinePath)throw Error("--baseline-track requires --baseline.");
  const capture=await read(path,track), baseline=baselinePath?await read(baselinePath,baselineTrack):null;
  const comparison=baseline?core.compare(baseline,capture):null;
  const c=comparison?comparison.current:core.totals(capture);
  const result=comparison?(format==="markdown"?report.changes(baseline,capture,zh):
    JSON.stringify(comparison,null,2)+"\n"):
    format==="html"?report.html(capture,zh):
    format==="markdown"?report.markdown(capture,zh):
    JSON.stringify(format==="counts"?c:core.portable(capture),null,format==="counts"?2:0)+"\n";
  const fail=[];
  if(maxWait!==null && (c.p95Wait===null||c.p95Wait>maxWait||c.measuredWaits<c.requests||c.skipped))
    fail.push("p95 wait exceeds the budget or lacks full coverage");
  if(maxErrors!==null && (c.errors>maxErrors || c.unknownStatus || c.skipped))
    fail.push("HTTP errors exceed the budget or lack full coverage");
  const inputs=comparison?[comparison.baseline,c]:[c];
  if(waitIncrease!==null && (inputs.some(x=>x.skipped||x.measuredWaits!==x.requests)||
      comparison.delta.p95Wait===null||comparison.delta.p95Wait>waitIncrease))
    fail.push("p95 wait increase exceeds the budget or lacks full coverage");
  if(spanIncrease!==null && (inputs.some(x=>x.skipped)||comparison.delta.span>spanIncrease))
    fail.push("span increase exceeds the budget or has skipped entries");
  if(strict && inputs.some(x=>x.partial||x.inconsistent||x.skipped||x.unknownStatus))fail.push("incomplete capture");
  return {text:result,exit:fail.length?1:0,fail};
}
if(require.main===module) {
  run(process.argv.slice(2)).then(result=>{
    process.stdout.write(result.text);
    if(result.fail?.length)console.error(result.fail.join("\n"));
    process.exitCode=result.exit;
  }).catch(e=>{
    const msg=e instanceof core.CaptureError?e.message:e.path||e.code?"Cannot read input file.":e.message;
    console.error("Silhouette · "+msg);process.exitCode=2;
  });
}
module.exports=run;
