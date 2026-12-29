"use strict";
// Export the illustrations already embedded in the offline directory.
const fs=require("node:fs");
const {join}=require("node:path");
const root=join(__dirname,"..");
const source=fs.readFileSync(join(root,"tools.html"),"utf8").replace(/\r\n/g,"\n");
const titles={
  rowtrail:"RowTrail · RB-408 moves from record 3 to 2 and falls from 189.00 to 169.00",
  "suite-delta":"SuiteDelta · 14 retained, 4 lost, 7 gained. Clean passes rise from 18 to 21.",
  maskpair:"MaskPair · Both addresses covered. The total changed from $48 to $54.",
  "har-silhouette":"HAR Silhouette · Selected requests with a 280 ms idle interval"
};
for(const [id,title] of Object.entries(titles)){
  const body=source.split('<template id="art-'+id+'">')[1]?.split("</template>")[0].trim();
  if(!body?.startsWith("<svg")||!body.endsWith("</svg>"))throw Error("Missing card for "+id);
  const svg=body.replace('aria-hidden="true">','width="624" height="228" role="img">\n  <title>'+title+"</title>")+"\n";
  const path=join(root,"assets",id+".svg");
  if(process.argv.includes("--check")){
    if(svg!==fs.readFileSync(path,"utf8").replace(/\r\n/g,"\n"))throw Error("Run node scripts/cards.cjs");
  }else {
    fs.mkdirSync(join(root,"assets"),{recursive:true});
    fs.writeFileSync(path,svg);
  }
}
