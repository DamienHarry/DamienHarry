#!/usr/bin/env node
"use strict";

const fs = require("node:fs");
const rt = require("./src/core.js");
const isBook=path=>/\.xlsx$/i.test(path);
const usage = `Usage: node rowtrail.cjs BEFORE AFTER --key NAME [options]
       node rowtrail.cjs BEFORE AFTER --rules FILE [options]
       node rowtrail.cjs BEFORE AFTER --suggest
       node rowtrail.cjs --list-sheets BOOK.xlsx
       node rowtrail.cjs --replay CASE.json [--format TYPE] [--check]
       node rowtrail.cjs --merge BASE A B --key NAME [options]
       node rowtrail.cjs --merge --example --format proof

  --key NAME          Match by this column. Repeat for composite keys.
  --ignore NAME       Omit this shared value column. Repeatable.
  --trim              Ignore outer whitespace in compared values only.
  --rules FILE        Load a RowTrail rules JSON instead of the flags above.
  --delimiter TYPE    For text files only. auto (default), comma, tab, semicolon, pipe
  --list-sheets FILE  Print visible sheet names as JSON. Use privately.
  --sheet-before NAME Select the exact tab name for the first .xlsx file.
  --sheet-after NAME  Select the exact tab name for the second .xlsx file.
  --escapes MODE      For ambiguous printable _xHHHH_ codes, choose literal or decode.
  --cached            Allow saved formula results, which can be stale. Never recalculate.
  --format TYPE       counts (default), markdown, details, case
  --replay FILE       Recreate a comparison from a structural case.
                      A case retains group patterns and record positions.
                      No source text or mapping is included.
  --suggest           Print candidate column names and sampled matching counts.
  --check             Exit 1 for changes or unresolved keys. Errors exit 2.
  --merge             Use the 3-way CLI. Put this first. See --merge --help.
  --help              Show this help.

Text inputs use UTF-8. XLSX reads stored values including hidden rows and columns.
Details contain keys and edits. Counts and Markdown omit source values.`;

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
      case "--trim": case "--check": case "--suggest": case "--cached":
        opts[key.slice(2)]=true;break;
      case "--key": case "--ignore": case "--delimiter": case "--format": case "--rules": case "--sheet-before": case "--sheet-after": case "--escapes": case "--replay": {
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
  if(opts.replay && (opts.files.length || [...seen].some(k=>!["--replay","--format","--check"].includes(k))))
    throw Error("Use --replay with only --format and --check.");
  if(opts.rules && configured) throw Error("Use --rules alone to specify matching.");
  if(opts.suggest && (configured || opts.rules || opts.check || seen.has("--format")))
    throw Error("Use --suggest with only the two files and optional delimiter.");
  if(!opts.replay){
    for(const [i,key] of ["sheet-before","sheet-after"].entries())
      if(opts[key]!==undefined && !isBook(opts.files[i]))throw Error("Choose a worksheet only for an XLSX input.");
    if(opts.escapes && (!["literal","decode"].includes(opts.escapes)||!opts.files.some(isBook)))
      throw Error("Use --escapes literal or --escapes decode only with an XLSX input.");
    if(opts.cached && !opts.files.some(isBook))throw Error("Use --cached only with an XLSX input.");
    if(opts.files.every(isBook) && seen.has("--delimiter"))throw Error("The delimiter applies only to text.");
    if(!Object.hasOwn(rt.separators,opts.delimiter) && opts.delimiter!=="auto")throw Error("Unknown separator.");
  }
  return opts;
}
function bytes(path,limit=rt.limits.bytes) {
  const stat=fs.statSync(path);
  if (!stat.isFile() || stat.size>limit) throw Error("Expected a regular file within the size limit.");
  return fs.readFileSync(path);
}
function read(path,limit) { return rt.decode(bytes(path,limit)); }
function loadBook(path) {
  return require("./src/workbook.js").open(bytes(path));
}
async function fromWorkbook(o,rules) {
  const tables=[],books=new Map();
  const notes=["XLSX compares stored values. Number formats are ignored. Dates may be serial numbers."];
  for(let i=0;i<2;i++){
    const file=o.files[i];
    if(!isBook(file)){
      tables.push(rt.parse(read(file),o.delimiter));continue;
    }
    if(!books.has(file))books.set(file,await loadBook(file));
    const item=await books.get(file).read(o[i?"sheet-after":"sheet-before"],{cached:o.cached,escapes:o.escapes});
    tables.push(item.table);
    if(item.formulaCount)notes.push("Cached results used. Recalculate and save before comparing.");
    if(item.hidden)notes.push("Includes hidden rows or columns.");
  }
  if(o.escapes)notes.push("Printable escape policy: "+o.escapes+".");
  return {...finish(o,tables,rules),note:[...new Set(notes)].join(" ")};
}
function loadRules(opts) {
  if(!opts.rules) return rt.recipe(opts.keys,opts.ignore,opts.trim);
  const raw=read(opts.rules,256*1024);
  try { return rt.readRecipe(JSON.parse(raw)); }
  catch { throw Error("Invalid RowTrail rules file."); }
}
function run(argv) {
  if(argv.length===1 && argv[0]==="--help") return {text:usage,exit:0};
  if(argv[0]==="--list-sheets"){
    if(argv.length!==2 || !isBook(argv[1]))throw Error("Use --list-sheets with one XLSX file.");
    return loadBook(argv[1]).then(b=>({text:JSON.stringify(b.sheets),exit:0}));
  }
  const o=parseArgs(argv);
  if(o.replay){
    const {tables,result}=rt.readCase(read(o.replay));
    return finish(o,tables,null,result);
  }
  const rules=o.suggest?null:loadRules(o);
  if(o.files.some(isBook))return fromWorkbook(o,rules);
  return finish(o,o.files.map(f=>rt.parse(read(f),o.delimiter)),rules);
}
function finish(o,tables,rules,replayed) {
  if(o.suggest)return {text:JSON.stringify(rt.suggest(...tables),null,2),exit:0};
  const result=replayed || rt.compare(...tables,rules);
  const text=o.format==="case" ? rt.writeCase(...tables,result) :
    o.format==="markdown" ? rt.markdown(result).trimEnd() :
    o.format==="details" ? JSON.stringify(rt.detail(result)) : JSON.stringify(rt.summary(result),null,2);
  return {text,exit:o.check && rt.different(result)?1:0};
}
if (require.main===module && process.argv[2]==="--merge") {
  require("./merge.cjs").start(process.argv.slice(3),true);
} else if (require.main===module) {
  Promise.resolve().then(()=>run(process.argv.slice(2))).then(result=>{
    if(result.note)console.error("RowTrail · "+result.note);
    process.stdout.write(result.text+"\n");
    process.exitCode=result.exit;
  }).catch(error=>{
    const message=error.path ? "Unable to read input file ("+error.code+")." : error.message;
    console.error("RowTrail · "+message);
    process.exitCode=2;
  });
}
module.exports={parseArgs,run};
