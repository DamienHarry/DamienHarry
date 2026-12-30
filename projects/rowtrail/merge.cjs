#!/usr/bin/env node
"use strict";

const fs=require("node:fs");
const rt=require("./src/core.js");
const merge=require("./src/merge.js");
const io=require("./src/merge-files.js");
const isBook=path=>/\.xlsx$/i.test(path);
const tablesOut=new Set(["csv","xlsx","table"]);
const usage=`Usage: node merge.cjs BASE A B --key NAME [--unique NAME] [options]
       node merge.cjs BASE A B --replay decisions.json [options]
       node rowtrail.cjs --merge --example [--keep 5] --format proof

  --example         Use three sample schedules. No input or output paths.
                    Try --keep, --hold, --probe, --check and counts, proof or review.

  --key NAME        Row identity. Repeat for a composite key.
  --unique NAME     Columns that must be unique together. Repeat for a tuple.
  --keep ID         Require an edit from the review, e.g. --keep 5. Repeatable.
  --hold ID         Exclude an edit. Repeatable.
  --probe ID        Try the opposite choice without changing the current plan.
                    Prints counts and edit numbers. Do not use with --format.
  --replay FILE     Recheck saved decisions instead of specifying rules/locks.
  --format TYPE     counts (default), review, proof, plan, table, csv, xlsx
  --accept          Required to output table, csv or xlsx if any edits are held.
  --check           Return 1 for a blocked merge or any held edits. Errors exit 2.
  --delimiter TYPE  Text only. auto (default), comma, tab, semicolon, pipe
  --sheet-base NAME Exact visible worksheet name for BASE.xlsx
  --sheet-a NAME    Exact visible worksheet name for A.xlsx
  --sheet-b NAME    Exact visible worksheet name for B.xlsx
  --escapes MODE    Resolve ambiguous _xHHHH_ text with literal or decode.
  --output FILE     Write once to a new file, never overwrite. Use for binary XLSX.
  --help            Show this help.

Each input is UTF-8 text or one values-only worksheet. The selected worksheet
must not contain formulas or hidden rows or columns. XLSX output is text only.
Review and table outputs include original data. Plans include column names
and digests. Proofs include graph structure. Review all files before sharing.`;

class Usage extends Error {}
function ensure(ok,message){if(!ok)throw new Usage(message);}
function parse(argv){
  const opts={files:[],keys:[],unique:[],keep:[],hold:[],format:"counts",delimiter:"auto"};
  const seen=new Set();
  for(let i=0;i<argv.length;i++){
    const arg=argv[i];
    if(arg==="--"){opts.files.push(...argv.slice(i+1));break;}
    if(!arg.startsWith("--")){opts.files.push(arg);continue;}
    const key=arg.slice(2);
    const repeat=["key","unique","keep","hold"].includes(key);
    ensure(repeat||!seen.has(key),"Repeated option.");
    seen.add(key);
    if(["accept","check","example"].includes(key)){opts[key]=true;continue;}
    ensure(repeat||["probe","replay","format","delimiter","sheet-base","sheet-a","sheet-b","escapes","output"].includes(key),
      "Unknown option. Use --help.");
    let value=argv[++i];
    ensure(value&&!value.startsWith("--"),"Expected an option value.");
    if(["keep","hold","probe"].includes(key)){
      ensure(/^[1-9]\d{0,5}$/.test(value),"Use a positive edit number.");
      value=+value;
    }
    if(repeat)opts[key==="key"?"keys":key].push(value);
    else opts[key]=value;
  }
  if(opts.example){
    ensure(!opts.files.length&&[...seen].every(k=>["example","keep","hold","probe","check","format"].includes(k))&&
      ["counts","proof","review"].includes(opts.format),"Use --example only with sample options. See --help.");
    ensure(!opts.probe||!seen.has("format"),"Use --probe without --format.");
    opts.keys=["booking"];
    opts.unique=["studio","hour"];
    return opts;
  }
  ensure(opts.files.length===3,"Expected three input files. Use --help.");
  ensure(opts.replay?!opts.keys.length&&!opts.unique.length&&!opts.keep.length&&!opts.hold.length:opts.keys.length,
    "Use either --key with any rules and choices, or --replay.");
  ensure(tablesOut.has(opts.format)||["counts","review","proof","plan"].includes(opts.format),"Unknown output format.");
  ensure(!opts.accept||tablesOut.has(opts.format),"Use --accept only with a table export.");
  ensure(!opts.probe||!seen.has("format"),"Use --probe without --format.");
  ensure(!seen.has("delimiter")||!opts.files.every(isBook),"A delimiter applies only to text inputs.");
  ensure(opts.delimiter==="auto"||Object.hasOwn(rt.separators,opts.delimiter),"Unknown separator.");
  ensure(!opts.escapes||opts.files.some(isBook)&&["decode","literal"].includes(opts.escapes),
    "Use literal or decode only with an XLSX input.");
  for(const [i,key] of ["sheet-base","sheet-a","sheet-b"].entries()){
    ensure(!opts[key]||isBook(opts.files[i]),"Choose a worksheet only for XLSX inputs.");
  }
  ensure(opts.format!=="xlsx"||opts.output,"Use --output NEW.xlsx for binary output.");
  return opts;
}

function read(file,limit=rt.limits.bytes){
  const stat=fs.statSync(file);
  ensure(stat.isFile()&&stat.size<=limit,"Expected a regular file within the size limit.");
  return fs.readFileSync(file);
}
async function load(opts){
  const tables=[],books=new Map();
  for(const [i,path] of opts.files.entries()){
    try{
      if(!isBook(path))tables.push(rt.parse(rt.decode(read(path)),opts.delimiter));
      else{
        if(!books.has(path))books.set(path,await require("./src/workbook.js").open(read(path)));
        const name=opts[["sheet-base","sheet-a","sheet-b"][i]];
        tables.push(await io.sheet(books.get(path),name,opts.escapes));
      }
    }catch(e){
      throw new Usage(["Base","Version A","Version B"][i]+" · "+message(e));
    }
  }
  return tables;
}
async function render(opts,tables,m,p){
  if(opts.probe){
    ensure(p.status==="optimal","Resolve conflicting choices before probing an edit.");
    const action=p.accepted.includes(opts.probe)?"hold":"keep";
    const next=merge.change(m,p,opts.probe,action,{preview:false});
    return {format:"rowtrail-probe/1",id:opts.probe,action,before:merge.counts(m,p),after:merge.counts(m,next),
      delta:next.status==="optimal"?merge.difference(p,next):null};
  }
  if(tablesOut.has(opts.format)){
    if(p.status!=="optimal")throw new merge.MergeError("blocked");
    ensure(opts.accept||p.held===0,"Some edits are held. Review them before using --accept.");
    const table=merge.output(m,p);
    if(opts.format==="xlsx")return require("./src/text-book.js").write(table);
    if(opts.format==="csv")return merge.csv(table);
    return table;
  }
  if(opts.format==="plan")return io.decisions(tables,m,p);
  return merge[opts.format](m,p);
}
async function main(argv,combined){
  if(argv.length===1&&argv[0]==="--help"){
    console.log(combined?usage.replaceAll("node merge.cjs","node rowtrail.cjs --merge"):usage);
    return;
  }
  const opts=parse(argv);
  const tables=opts.example?require("./src/booking.cjs").map(text=>rt.parse(text,"comma")):await load(opts);
  let m,p;
  if(opts.replay){
    ({m,p}=await io.replay(tables,rt.decode(read(opts.replay,4*1024*1024))));
  }else{
    m=merge.prepare(tables,opts.keys,opts.unique);
    p=merge.analyze(m,opts);
  }
  const result=await render(opts,tables,m,p);
  const data=typeof result==="string"||result instanceof Uint8Array?result:io.stringify(result)+"\n";
  if(opts.output){
    try{fs.writeFileSync(opts.output,data,{flag:"wx",mode:0o600});}
    catch{throw new Usage("Cannot write output. Choose a new file in a writable directory.");}
  }else process.stdout.write(data);
  if(opts.check&&(p.status==="blocked"||p.held))process.exitCode=1;
}
function message(e){
  return e instanceof Usage||e instanceof rt.DataError||e instanceof merge.MergeError||
    e instanceof require("./src/workbook.js").BookError?e.message:"Unable to read or process the files.";
}
function start(argv,combined=false){
  return main(argv,combined).catch(e=>{
    console.error("RowTrail · "+message(e));
    process.exitCode=2;
  });
}
if(require.main===module)start(process.argv.slice(2));
module.exports={start};
