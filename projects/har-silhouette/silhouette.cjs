#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const core=require("./src/core.js");
const report=require("./src/reports.js");
const help=[
  "Usage: node silhouette.cjs CAPTURE [options]",
  "  --format counts|markdown|json|html     Defaults to aggregate counts",
  "  --zh                                  Chinese Markdown or HTML",
  "  --max-wait MS                         Fail for p95 above MS or missing waits",
  "  --max-errors N                        Fail when 4xx + 5xx responses exceed N",
  "  --strict                              Fail on skipped, partial, inconsistent",
  "                                        or unknown-status requests",
  "Read a local HAR or Silhouette JSON. Output goes to stdout.",
  "Exit 0 for success, 1 for a failed check, 2 for invalid input.",
  "Redirect to a NEW path, since the shell opens it before the program runs."
].join("\n")+"\n";

function run(argv) {
  if(argv.length===1&&argv[0]==="--help")return {text:help,exit:0};
  let path,format="counts",zh=false,strict=false,maxWait=null,maxErrors=null;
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
      case "--strict":strict=true;break;
      case "--max-wait":case "--max-errors":{
        const raw=argv[++i];
        if(!/^\d+$/.test(raw)||!Number.isSafeInteger(Number(raw)))throw Error("Use whole, non-negative limits.");
        if(arg==="--max-wait")maxWait=Number(raw);else maxErrors=Number(raw);
        break;
      }
      default: throw Error("Unknown option. Use --help.");
    }
  }
  if(!path || !["counts","markdown","json","html"].includes(format))throw Error("Check file and format. Use --help.");
  const stat=fs.statSync(path);
  if(!stat.isFile() || stat.size>core.MAX_BYTES)throw Error("Use a regular file up to 32 MiB.");
  const capture=core.decode(fs.readFileSync(path)), c=core.totals(capture);
  const result=format==="html"?report.html(capture,zh):
    format==="markdown"?report.markdown(capture,zh):
    JSON.stringify(format==="counts"?c:core.portable(capture),null,format==="counts"?2:0)+"\n";
  const fail=[];
  if(maxWait!==null && (c.p95Wait===null||c.p95Wait>maxWait||c.measuredWaits<c.requests||c.skipped))
    fail.push("p95 wait exceeds the budget or lacks full coverage");
  if(maxErrors!==null && (c.errors>maxErrors || c.unknownStatus || c.skipped))
    fail.push("HTTP errors exceed the budget or lack full coverage");
  if(strict && (c.partial||c.inconsistent||c.skipped||c.unknownStatus))fail.push("incomplete capture");
  return {text:result,exit:fail.length?1:0,fail};
}
if(require.main===module) {
  try {
    const result=run(process.argv.slice(2));
    process.stdout.write(result.text);
    if(result.fail?.length)console.error(result.fail.join("\n"));
    process.exitCode=result.exit;
  }catch(e) {
    const msg=e instanceof core.CaptureError?e.message:e.path?"Cannot read input file.":e.message;
    console.error("Silhouette · "+msg);process.exitCode=2;
  }
}
module.exports=run;
