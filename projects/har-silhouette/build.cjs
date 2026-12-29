"use strict";
const fs=require("node:fs"), {join}=require("node:path");
const read=file=>fs.readFileSync(join(__dirname,file),"utf8").replace(/\r\n/g,"\n").trimEnd();
function build() {
  const sample=require("./src/core.js").parse(read("examples/demo.har"));
  const baseline=require("./src/core.js").parse(read("examples/baseline.json"));
  const parts={BASELINE:JSON.stringify(baseline).replaceAll("<","\\u003c"),CSS:read("src/style.css"),CORE:read("src/core.js"),INPUTS:read("src/inputs.js"),REPORTS:read("src/reports.js"),
    TRACKS:fs.readFileSync(join(__dirname,"examples/two-runs.zip")).toString("base64"),
    APP:read("src/app.js"),SAMPLE:JSON.stringify(sample).replaceAll("<","\\u003c"),LICENSE:read("LICENSE")};
  return read("src/index.html").replace(/@@([A-Z]+)@@/g,(_,name)=>{
    if(!Object.hasOwn(parts,name))throw Error("Missing "+name);
    return parts[name];
  })+"\n";
}
if(require.main===module){
  const html=build();
  if(process.argv.includes("--check")){
    if(read("index.html")+"\n"!==html)throw Error("Run node build.cjs to refresh the standalone page.");
  } else fs.writeFileSync(join(__dirname,"index.html"),html);
}
module.exports=build;
