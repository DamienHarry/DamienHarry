"use strict";
const fs=require("node:fs");
const {join}=require("node:path");
const read=name=>fs.readFileSync(join(__dirname,name),"utf8").replace(/\r\n/g,"\n").trimEnd();
function build() {
  const sample={before:read("examples/before.csv"),after:read("examples/after.csv")};
  const files={CSS:read("src/style.css"),CORE:read("src/core.js"),
    EXAMPLES:JSON.stringify(sample).replaceAll("<","\\u003c"),APP:read("src/app.js"),LICENSE:read("LICENSE")};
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
