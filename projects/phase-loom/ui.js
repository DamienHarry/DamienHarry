"use strict";
const get = id => document.getElementById(id);
const ns = "http://www.w3.org/2000/svg";
const fmt = n => n==null ? "—" : Math.abs(n)<1e-15 ? "0" :
  Math.abs(n)>=1e5||Math.abs(n)<1e-3 ? n.toExponential(2) : Number(n.toPrecision(4)).toString();
function attrs(el,values){
  for(const [k,v] of Object.entries(values))el.setAttribute(k,v);
  return el;
}
function draw(svg,tag,props,label) {
  const element=attrs(document.createElementNS(ns,tag),props);
  if(label!==undefined)element.textContent=label;
  svg.append(element);
  return element;
}
function line(svg,x1,y1,x2,y2) {
  return draw(svg,"line",{x1,y1,x2,y2,stroke:"#b5c3cc"});
}
function curve(svg,points,color,dashed=false) {
  draw(svg,"polyline",{points:points.map(p=>p.join(",")).join(" "),fill:"none",stroke:color,
    "stroke-width":dashed?2.8:1.8,"stroke-dasharray":dashed?"5 4":"none"});
}
function save(name,text) {
  const url=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

let steps=48,periods=3,index=12,request=0,runs,active,updatePlot,rows;
function drawCharts(result){
  const exact=simulate("Exact",Math.max(steps,160),1);
  const plot=get("plot");plot.replaceChildren();
  const bound=Math.max(1,...result.points.map(p=>Math.max(Math.abs(p.x),Math.abs(p.v))))*1.08;
  const project=p=>[210+151*p.x/bound,182-151*p.v/bound];
  line(plot,45,182,375,182);line(plot,210,22,210,342);
  draw(plot,"text",{x:250,y:366},"position x");
  draw(plot,"text",{x:216,y:22},"velocity v");
  draw(plot,"text",{x:48,y:202},fmt(-bound));
  draw(plot,"text",{x:362,y:202,"text-anchor":"end"},fmt(bound));
  curve(plot,exact.points.map(project),"#81929e",true);
  curve(plot,result.points.map(project),"#007468");
  const exactMark=draw(plot,"circle",{r:8,fill:"white",stroke:"#203b5b","stroke-width":2});
  const pointMark=draw(plot,"circle",{r:5,fill:"#cc541d",stroke:"#fff","stroke-width":1});

  const energy=get("energy");energy.replaceChildren();
  const last=result.points.at(-1),amp=Math.max(result.maxEnergyError,1e-12);
  const energyPoint=p=>[82+317*p.t/last.t,100-70*(p.energy/0.5-1)/amp];
  line(energy,82,100,402,100);line(energy,82,24,82,177);
  draw(energy,"text",{x:77,y:30,"text-anchor":"end"},fmt(amp));
  draw(energy,"text",{x:77,y:173,"text-anchor":"end"},fmt(-amp));
  draw(energy,"text",{x:82,y:203},"0");
  draw(energy,"text",{x:402,y:203,"text-anchor":"end"},periods+(periods===1?" period":" periods"));
  curve(energy,result.points.map(energyPoint),"#007468");
  const cursor=line(energy,0,24,0,177);
  attrs(cursor,{stroke:"#b0542b","stroke-dasharray":"3 3"});
  const energyMark=draw(energy,"circle",{r:5,fill:"#cc541d",stroke:"#fff","stroke-width":1});
  return ({exact,current})=>{
    const [x,y]=project(current),[u,v]=project(exact),[ex,ey]=energyPoint(current);
    attrs(exactMark,{cx:u,cy:v});attrs(pointMark,{cx:x,cy:y});
    attrs(cursor,{x1:ex,x2:ex});attrs(energyMark,{cx:ex,cy:ey});
  };
}
function buildRows(){
  const body=get("methods");body.replaceChildren();
  rows=runs.map(run=>{
    const row=body.insertRow();
    const button=document.createElement("button");button.textContent=run.method;
    button.onclick=()=>{
      pause();
      get("method").value=run.method;
      selectRun();
    };
    row.insertCell().append(button);
    const cells=Array.from({length:3},()=>row.insertCell());
    row.insertCell().textContent=fmt(run.finalRatio);
    row.insertCell().textContent=fmt(run.peakRatio);
    return {run,row,cells,button};
  });
}
function seek(next){
  index=Math.min(steps*periods,Math.max(0,Math.round(next)));
  get("frame").value=index;
  get("position").textContent=index+" / "+steps*periods;
  get("frame").setAttribute("aria-valuetext",fmt(index/steps)+" periods");
  const here=sampleRun(active,index);
  const p=here.current;
  get("readout").textContent="t = "+fmt(p.t)+"  ·  x = "+fmt(p.x)+"  ·  v = "+fmt(p.v)+
    "  ·  E = "+fmt(p.energy)+"  ·  state error = "+fmt(here.coarseError);
  updatePlot(here);
  for(const {run,cells} of rows) {
    const sample=sampleRun(run,index);
    [sample.coarseError,sample.fineError,sample.sampleRatio].forEach((value,i)=>{
      cells[i].textContent=fmt(value);
    });
  }
}
function selectRun(){
  active=runs.find(run=>run.method===get("method").value);
  updatePlot=drawCharts(active.coarse);
  get("de").textContent=fmt(active.coarse.maxEnergyError*100)+"%";
  get("dx").textContent=fmt(active.coarse.endError);
  get("half").textContent=fmt(active.fine.endError);
  for(const {run,row,button} of rows){
    row.classList.toggle("current",run===active);
    button.setAttribute("aria-pressed",String(run===active));
  }
  const symplectic=runs[1],i=Math.round(steps/4);
  get("observation").textContent="For symplectic Euler, the ratio "+(steps%4?"near":"at")+
    " a quarter period is "+fmt(sampleRun(symplectic,i).sampleRatio)+". At the final whole period it is "+
    fmt(symplectic.finalRatio)+". One endpoint can hide the leading error. Try increasing the resolution.";
  seek(index);
}
function update(reset=false){
  pause();
  const time=index/steps;
  steps=Number(get("steps").value);periods=Number(get("periods").value);
  index=Math.round((reset ? 0.25 : time)*steps);
  get("stepsLabel").value=steps;get("periodsLabel").value=periods;
  get("frame").max=steps*periods;
  runs=comparison(steps,periods);
  buildRows();selectRun();
}
function pause(){
  cancelAnimationFrame(request);request=0;
  get("play").textContent="Play";get("play").setAttribute("aria-pressed","false");
}
get("play").onclick=()=>{
  if(request){pause();return;}
  if(index>=steps*periods)seek(0);
  const start=performance.now(),first=index;
  get("play").textContent="Pause";get("play").setAttribute("aria-pressed","true");
  function tick(now){
    const next=Math.min(steps*periods,first+Math.floor(Math.max(0,now-start)*steps/3400));
    if(next!==index)seek(next);
    if(index===steps*periods)pause();else request=requestAnimationFrame(tick);
  }
  request=requestAnimationFrame(tick);
};
document.addEventListener("visibilitychange",()=>{if(document.hidden)pause();});
get("frame").oninput=()=>{pause();seek(Number(get("frame").value));};
get("quarter").onclick=()=>{pause();seek(steps/4);};
get("end").onclick=()=>{pause();seek(steps*periods);};
get("lesson").onclick=()=>{
  get("steps").value=32;get("periods").value=3;get("method").value="Symplectic Euler";update(true);
};
get("controls").addEventListener("input",()=>update());
get("download").addEventListener("click",()=>save("phase-loom.csv",csv(active.coarse)));
get("compareCsv").onclick=()=>save("phase-loom-comparison.csv",comparisonCsv(runs));
update(true);
