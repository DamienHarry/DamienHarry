"use strict";
const fs=require("node:fs");
const {join}=require("node:path");
const {createHash}=require("node:crypto");
const read=name=>fs.readFileSync(join(__dirname,name),"utf8").replace(/\r\n/g,"\n").trimEnd();
function build() {
  const workbook=fs.readFileSync(join(__dirname,"examples/inventory.xlsx")).toString("base64");
  const sample={before:read("examples/before.csv"),after:read("examples/after.csv"),workbook};
  const xml=read("vendor/xml.js");
  if(createHash("sha256").update(xml+"\n").digest("hex")!=="2d0c5f8d6e34e054f7a9edfaaea1804b5ad3529c0d417fef173a040aaed9048e")
    throw Error("The reviewed XML bundle changed. Check THIRD_PARTY.md.");
  const sheets=[xml,read("src/archive.js"),read("src/workbook.js")].join("\n");
  if(/<\/script/i.test(sheets))throw Error("Unexpected closing tag in sheet reader.");
  const files={CSS:read("src/style.css"),CORE:read("src/core.js"),SHEETS:sheets,
    EXAMPLES:JSON.stringify(sample).replaceAll("<","\\u003c"),APP:read("src/app.js")+"\n"+read("src/choose-sheets.js"),LICENSE:read("LICENSE")};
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
