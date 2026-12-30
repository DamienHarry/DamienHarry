"use strict";
// Use the same booking fixtures in a source checkout and the downloadable CLI.
const fs=require("node:fs");
const {join}=require("node:path");
module.exports=["base","left","right"].map(name=>
  fs.readFileSync(join(__dirname,"../examples/merge",name+".csv"),"utf8").replace(/\r\n/g,"\n"));
