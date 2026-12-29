#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const rt = require("./src/core.js");
const usage = `Usage: node rowtrail.cjs BEFORE AFTER --key NAME [options]
       node rowtrail.cjs BEFORE AFTER --rules FILE [options]
       node rowtrail.cjs BEFORE AFTER --suggest
       node rowtrail.cjs --replay CASE.json [--format TYPE] [--check]

  --key NAME          Match by this column. Repeat for composite keys.
  --ignore NAME       Omit this shared value column. Repeatable.
  --trim              Ignore outer whitespace in compared values only.
  --rules FILE        Load a RowTrail rules JSON instead of the flags above.
  --delimiter TYPE    auto (default), comma, tab, semicolon, pipe
  --format TYPE       counts (default), markdown, details, case
  --replay FILE       Recreate a comparison from a structural case.
                      A case retains group patterns and record positions.
                      No source text or mapping is included.
  --suggest           Print candidate column names and sampled matching counts.
  --check             Exit 1 for changes or unresolved keys. Errors exit 2.
  --help              Show this help.

Input is UTF-8. Details contain keys and edits. Counts and Markdown omit data.`;

function parseArgs(argv) {
  const opts = {files:[],keys:[],ignore:[],trim:false,check:false,suggest:false,
                delimiter:"auto",format:"counts",rules:null,replay:null};
  const seen=new Set();
  for(let i=0;i<argv.length;i++) {
    const key=argv[i];
    if (key==="--") { opts.files.push(...argv.slice(i+1)); break; }
    if (!key.startsWith("--")) { opts.files.push(key);continue; }
    if (seen.has(key) && key!=="--key" && key!=="--ignore") throw Error("Repeated option.");
    seen.add(key);
    switch(key) {
      case "--trim": case "--check": case "--suggest":
        opts[key.slice(2)]=true;break;
      case "--key": case "--ignore": case "--delimiter": case "--format": case "--rules": case "--replay": {
        const val=argv[++i];
        if(!val || val.startsWith("--")) throw Error("Expected an option value.");
        if(key==="--key") opts.keys.push(val);
        else if(key==="--ignore") opts.ignore.push(val);
        else opts[key.slice(2)]=val;
        break;
      }
      default: throw Error("Unknown option. Use --help.");
    }
  }
  if (!opts.replay && opts.files.length!==2) throw Error("Expected two files. Use --help.");
  if(!["counts","markdown","details","case"].includes(opts.format)) throw Error("Unknown output format.");
  const configured=opts.keys.length || opts.ignore.length || opts.trim;
  if(opts.replay && (opts.files.length || configured || opts.rules || opts.suggest || seen.has("--delimiter")))
    throw Error("Use --replay with only --format and --check.");
  if(opts.rules && configured) throw Error("Use --rules alone to specify matching.");
  if(opts.suggest && (configured || opts.rules || opts.check || seen.has("--format")))
    throw Error("Use --suggest with only the two files and optional delimiter.");
  return opts;
}
function read(path,limit=rt.limits.bytes) {
  const stat=fs.statSync(path);
  if (!stat.isFile() || stat.size>limit) throw Error("Expected a regular file within the size limit.");
  return rt.decode(fs.readFileSync(path));
}
function loadRules(opts) {
  if(!opts.rules) return rt.recipe(opts.keys,opts.ignore,opts.trim);
  const raw=read(opts.rules,256*1024);
  try { return rt.readRecipe(JSON.parse(raw)); }
  catch { throw Error("Invalid RowTrail rules file."); }
}
function run(argv) {
  if(argv.length===1 && argv[0]==="--help") return {text:usage,exit:0};
  const o=parseArgs(argv);
  let tables,result;
  if(o.replay){
    ({tables,result}=rt.readCase(read(o.replay)));
  }else{
    const rules=o.suggest ? null : loadRules(o);
    tables=o.files.map(f=>rt.parse(read(f),o.delimiter));
    if(o.suggest)return {text:JSON.stringify(rt.suggest(...tables),null,2),exit:0};
    result=rt.compare(...tables,rules);
  }
  const text=o.format==="case" ? rt.writeCase(...tables,result) :
    o.format==="markdown" ? rt.markdown(result).trimEnd() :
    o.format==="details" ? JSON.stringify(rt.detail(result)) : JSON.stringify(rt.summary(result),null,2);
  return {text,exit:o.check && rt.different(result)?1:0};
}
if (require.main===module) {
  try {
    const result=run(process.argv.slice(2));
    process.stdout.write(result.text+"\n");
    process.exitCode=result.exit;
  } catch(error) {
    const message=error.path ? "Unable to read input file ("+error.code+")." : error.message;
    console.error("RowTrail · "+message);
    process.exitCode=2;
  }
}
module.exports={parseArgs,run};
