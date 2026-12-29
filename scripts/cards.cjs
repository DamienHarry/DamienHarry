"use strict";
// Export the illustrations already embedded in the offline directory.
const fs=require("node:fs");
const {join}=require("node:path");
const root=join(__dirname,"..");
const source=fs.readFileSync(join(root,"tools.html"),"utf8").replace(/\r\n/g,"\n");
const compact=require("./compact.cjs");
const titles={
  rowtrail:"RowTrail · RB-408 moves from record 3 to 2 and falls from 189.00 to 169.00",
  "suite-delta":"SuiteDelta · 14 retained, 4 lost, 7 gained. Clean passes rise from 18 to 21.",
  maskpair:"MaskPair · Both addresses covered. The total changed from $48 to $54.",
  "har-silhouette":"HAR Silhouette · Selected requests with a 280 ms idle interval"
};
for(const [id,title] of Object.entries(titles)){
  const body=source.split('<template id="art-'+id+'">')[1]?.split("</template>")[0].trim();
  if(!body?.startsWith("<svg")||!body.endsWith("</svg>"))throw Error("Missing card for "+id);
  if(!compact[id])throw Error("Missing compact card for "+id);
  const svg=body.replace('aria-hidden="true">','width="624" height="228" role="img">\n  <title>'+title+
    '</title>\n  <style>@media(max-width:260px){.full{display:none}.brief{display:inline}}</style>\n  <g class="full">')
    .replace("</svg>",'  </g>\n  <g class="brief" display="none">\n  '+compact[id]+'\n  </g>\n</svg>')+"\n";
  const path=join(root,"assets",id+".svg");
  if(process.argv.includes("--check")){
    if(svg!==fs.readFileSync(path,"utf8").replace(/\r\n/g,"\n"))throw Error("Run node scripts/cards.cjs");
  }else {
    fs.mkdirSync(join(root,"assets"),{recursive:true});
    fs.writeFileSync(path,svg);
  }
}

// Read the checked-in demo data only, without evaluating the app's JavaScript.
const demo=fs.readFileSync(join(root,"demos/buildslip/index.html"),"utf8");
const match=/^const sample=([^\r\n]+);$/m.exec(demo);
if(!match)throw Error("Missing BuildSlip fixture");
const {files:[tests,timing,mask,rows,light,cov],limits}=JSON.parse(match[1]);
const metrics=[
  ["Lost tests",tests.lost,limits.maxLostTests],
  ["Load time",timing.delta.span,limits.maxSpanIncreaseMs," ms"],
  ["Pixels",mask.changed,limits.maxChangedPixels],
  ["Rows",rows.changed+rows.added+rows.removed,limits.maxChangedRows],
  ["Performance",Math.round(light.categories.performance.score*100),limits.minPerformance],
  ["Coverage",Number((cov.total.lines.covered*100/cov.total.lines.total).toFixed(2)),limits.minLineCoverage,"%"]
];
function metric([name,value,limit,unit=""],i){
  if(!Number.isFinite(value)||!Number.isFinite(limit))throw Error("Review the BuildSlip fixture");
  const pass=i<4?value<=limit:value>=limit;
  const color=pass?"#75e3bc":"#ffb28e";
  const shape=pass?'<path d="m3 7 3 3 6-7" stroke-width="2.5"/>':'<path d="M8 2v7m0 3v1" stroke-width="3"/>';
  const shown=(i===1&&value>0?"+":"")+value+unit;
  const mark='<g transform="translate(6 10)" stroke="'+color+'" fill="none" stroke-linecap="round">'+shape+'</g>';
  return {pass,svg:'<g transform="translate('+(10+i*126)+' 0)">'+mark+
    '<text x="27" y="22" fill="#dbeceb" font-size="13">'+name+'</text>'+
    '<text x="10" y="52" fill="'+color+'" font-size="22">'+shown+'</text>'+
    '<path d="M9 66h104" stroke="'+color+'" stroke-width="6" stroke-linecap="round"/></g>'};
}
const scores=metrics.map(metric);
const passed=scores.filter(s=>s.pass).length,over=scores.length-passed;
const title="BuildSlip · "+passed+" checks passed, "+over+" exceeded their limits";
const review=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 776 82" width="1552" height="164" role="img">',
'  <title>'+title+'</title>',
'  <style>@media(max-width:640px){.full{display:none}.brief{display:inline}}</style>',
'  <rect width="776" height="82" rx="11" fill="#102f37"/>',
'  <g font-family="system-ui, sans-serif" font-weight="650" class="full">',...scores.map(s=>"    "+s.svg),'  </g>',
'  <g class="brief" display="none" font-family="system-ui, sans-serif" font-size="32" font-weight="700">',
'    <text x="27" y="53" fill="#ffb28e">'+over+' over limit</text>',
'    <text x="750" y="53" text-anchor="end" fill="#75e3bc">'+passed+' passed</text>',
...scores.map((s,i)=>'    <rect x="'+(251+i*49)+'" y="22" width="40" height="38" rx="5" fill="'+(s.pass?"#75e3bc":"#ffb28e")+'"/>'),
'  </g>','</svg>',''].join("\n");
const output=join(root,"assets/buildslip.svg");
if(process.argv.includes("--check")){
  if(review!==fs.readFileSync(output,"utf8").replace(/\r\n/g,"\n"))throw Error("Refresh the BuildSlip card");
}else fs.writeFileSync(output,review);
