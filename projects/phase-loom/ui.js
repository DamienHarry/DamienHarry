"use strict";
const get = id => document.getElementById(id);
const ns = "http://www.w3.org/2000/svg";
function draw(svg, tag, props, label) {
  const element = document.createElementNS(ns, tag);
  for (const [key, value] of Object.entries(props)) element.setAttribute(key, value);
  if (label !== undefined) element.textContent = label;
  svg.append(element);
  return element;
}
const fmt = value => Math.abs(value) < 1e-15 ? "0" : Number(value.toPrecision(4)).toString();
function line(svg, x1, y1, x2, y2) {
  draw(svg,"line",{x1,y1,x2,y2,stroke:"#b5c3cc"});
}
function curve(svg, points, color, dashed = false) {
  draw(svg,"polyline",{points:points.map(p=>p.join(",")).join(" "),fill:"none",stroke:color,
    "stroke-width":dashed?2.8:1.8,"stroke-dasharray":dashed?"5 4":"none"});
}
function render() {
  const steps = Number(get("steps").value), periods = Number(get("periods").value);
  get("stepsLabel").value = steps;
  get("periodsLabel").value = periods;
  const method = get("method").value, result = simulate(method, steps, periods);
  const exact = simulate("Exact", Math.max(steps, 160), 1);
  const plot = get("plot"); plot.replaceChildren();
  const bound = Math.max(1, ...result.points.map(p=>Math.max(Math.abs(p.x),Math.abs(p.v)))) * 1.08;
  const project = p => [210 + 151*p.x/bound, 182 - 151*p.v/bound];
  line(plot,45,182,375,182); line(plot,210,22,210,342);
  draw(plot,"text",{x:250,y:366}, "position x");
  draw(plot,"text",{x:216,y:22}, "velocity v");
  draw(plot,"text",{x:48,y:202}, fmt(-bound));
  draw(plot,"text",{x:362,y:202,"text-anchor":"end"}, fmt(bound));
  curve(plot,exact.points.map(project),"#81929e",true);
  curve(plot,result.points.map(project),"#007468");
  const energy = get("energy"); energy.replaceChildren();
  const last = result.points[result.points.length - 1];
  const amp = Math.max(result.maxEnergyError, 1e-12);
  line(energy,65,100,405,100); line(energy,65,24,65,177);
  draw(energy,"text",{x:60,y:30,"text-anchor":"end"},fmt(amp));
  draw(energy,"text",{x:60,y:173,"text-anchor":"end"},fmt(-amp));
  draw(energy,"text",{x:65,y:203},"0");
  draw(energy,"text",{x:402,y:203,"text-anchor":"end"},periods + (periods===1?" period":" periods"));
  curve(energy,result.points.map(p=>[65+334*p.t/last.t,100-70*(p.energy/0.5-1)/amp]),"#007468");
  get("de").textContent = fmt(result.maxEnergyError*100) + "%";
  get("dx").textContent = fmt(result.endError);
  get("half").textContent = fmt(simulate(method,2*steps,periods).endError);
}
get("controls").addEventListener("input",render);
get("download").addEventListener("click",()=>{
  const result=simulate(get("method").value,Number(get("steps").value),Number(get("periods").value));
  const url=URL.createObjectURL(new Blob([csv(result)],{type:"text/csv"}));
  const a=document.createElement("a"); a.href=url; a.download="phase-loom.csv"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
render();
