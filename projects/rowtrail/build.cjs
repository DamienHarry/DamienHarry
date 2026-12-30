"use strict";
const fs=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const read=name=>fs.readFileSync(join(__dirname,name),"utf8").replace(/\r\n/g,"\n").trimEnd();
function build() {
  const workbook=fs.readFileSync(join(__dirname,"examples/inventory.xlsx")).toString("base64");
  const studio=fs.readFileSync(join(__dirname,"examples/merge/studio.xlsx")).toString("base64");
  const three=prefix=>["base","left","right"].map(v=>read("examples/merge/"+prefix+v+".csv"));
  const sample={before:read("examples/before.csv"),after:read("examples/after.csv"),workbook,
    studio,merge:three(""),desks:three("desks-")};
  const xml=read("vendor/xml.js");
  if(createHash("sha256").update(xml+"\n").digest("hex")!=="2d0c5f8d6e34e054f7a9edfaaea1804b5ad3529c0d417fef173a040aaed9048e")
    throw Error("The reviewed XML bundle changed. Check THIRD_PARTY.md.");
  const sheets=[xml,read("src/archive.js"),read("src/workbook.js")].join("\n");
  if(/<\/script/i.test(sheets))throw Error("Unexpected closing tag in sheet reader.");
  const scripts=names=>names.map(name=>read("src/"+name+".js")).join("\n");
  const merge=scripts(["assignment","merge","merge-files","text-book"]);
  const app=scripts(["app","choose-sheets","merge-input","merge-dialogs","merge-view"]);
  if(/<\/script/i.test(merge+app))throw Error("Unexpected closing tag in scripts.");
  const files={CSS:read("src/style.css")+"\n"+read("src/merge.css"),CORE:read("src/core.js"),SHEETS:sheets,MERGE:merge,
    EXAMPLES:JSON.stringify(sample).replaceAll("<","\\u003c"),APP:app,LICENSE:read("LICENSE")};
  return read("src/index.html").replace(/@@([A-Z]+)@@/g,(_,key)=>{
    if(!(key in files)) throw Error("Unknown marker "+key);
    return files[key];
  })+"\n";
}
if (require.main===module) {
  const path=join(__dirname,"index.html");
  const result=build();
  if(process.argv.includes("--check")){
    if(read("index.html")+"\n"!==result) throw Error("Rebuild index.html with node build.cjs");
  } else fs.writeFileSync(path,result);
}
module.exports=build;
