"use strict";
const fs=require("node:fs");
const {join}=require("node:path");
// A small fictional page load. All hosts use the reserved .example suffix.
const plan=[
  // offset, origin, resource name, status, MIME, queue, DNS, connect, send, wait, receive
  [0,1,"/",200,"text/html",10,30,80,10,230,70],
  [260,2,"/fonts.css",200,"text/css",10,30,100,10,100,70],
  [310,1,"/main.css",200,"text/css",50,0,0,10,140,70],
  [375,1,"/client.js",200,"text/javascript",10,0,0,15,260,280],
  [395,1,"/hero.webp",200,"image/webp",25,0,0,10,180,565],
  [460,2,"/book.woff2",200,"font/woff2",55,0,0,15,175,185],
  [535,1,"/menu.json",200,"application/json",10,0,0,15,160,30],
  [625,3,"/badge.svg",404,"image/svg+xml",5,35,70,10,185,15],
  [690,2,"/icons.svg",200,"image/svg+xml",25,0,0,10,135,80],
  [885,1,"/card.jpg",200,"image/jpeg",20,0,0,10,225,120],
  [1540,1,"/recommendations",200,"application/json",10,0,0,20,710,100],
  [2150,3,"/portrait.webp",200,"image/webp",30,0,0,10,110,390],
  [2220,3,"/poster.webp",200,"image/webp",15,0,0,15,190,340],
  [2430,1,"/activity",204,"application/json",10,0,0,10,240,0],
  [2510,2,"/captions.vtt",200,"text/vtt",20,0,0,10,180,120]
];
const entries=plan.map(([at,host,path,status,mimeType,blocked,dns,connect,send,wait,receive])=>({
  startedDateTime:new Date(Date.UTC(2026,4,16,15,0,0,at)).toISOString(),
  time:blocked+dns+connect+send+wait+receive,
  request:{method:"GET",url:"https://site-"+host+".example"+path,httpVersion:"HTTP/2",
    headers:[],cookies:[],queryString:[],headersSize:-1,bodySize:0},
  response:{status,statusText:"",httpVersion:"HTTP/2",headers:[],cookies:[],content:{size:0,mimeType},
    redirectURL:"",headersSize:-1,bodySize:-1},
  cache:{},timings:{blocked,dns,connect,send,wait,receive,ssl:connect?connect/2:-1}
}));
const sample=JSON.stringify({log:{version:"1.2",creator:{name:"Silhouette example",version:"1"},entries}},null,2)+"\n";
// In the earlier capture the inter-burst gap is 200 ms shorter and
// the single active data request waits 230 ms less for a response.
// The earlier capture is distributed as a timing-only report.
if(require.main===module){
  fs.writeFileSync(join(__dirname,"demo.har"),sample);
  const earlier=JSON.parse(sample);
  for(const [i,entry] of earlier.log.entries.entries()){
    if(i<10)continue;
    const shift=i===10?200:430;
    entry.startedDateTime=new Date(Date.parse(entry.startedDateTime)-shift).toISOString();
    if(i===10){entry.time-=230;entry.timings.wait-=230;}
  }
  const baseline=require("../src/core.js").fromHAR(earlier);
  fs.writeFileSync(join(__dirname,"baseline.json"),JSON.stringify(baseline,null,2)+"\n");
}
module.exports=sample;
