"use strict";
function simulate(method, stepsPerPeriod, periods) {
  if (!["Euler", "Symplectic Euler", "Velocity Verlet", "Exact"].includes(method)) {
    throw new Error("Unknown integrator");
  }
  if (!Number.isInteger(stepsPerPeriod) || stepsPerPeriod < 8 || stepsPerPeriod > 512 ||
      !Number.isInteger(periods) || periods < 1 || periods > 10) {
    throw new Error("Use 8–512 steps per period and 1–10 periods");
  }
  const h = 2 * Math.PI / stepsPerPeriod;
  let x = 1, v = 0;
  let maxEnergyError = 0;
  const points = [];
  for (let i = 0; i <= periods * stepsPerPeriod; i++) {
    const t = i * h;
    const energy = (x * x + v * v) / 2;
    points.push({t, x, v, energy});
    maxEnergyError = Math.max(maxEnergyError, Math.abs(energy / 0.5 - 1));
    if (i === periods * stepsPerPeriod) break;
    if (method === "Euler") {
      [x, v] = [x + h * v, v - h * x];
    } else if (method === "Symplectic Euler") {
      v -= h * x;
      x += h * v;
    } else if (method === "Velocity Verlet") {
      const halfVelocity = v - 0.5 * h * x;
      x += h * halfVelocity;
      v = halfVelocity - 0.5 * h * x;
    } else {
      x = Math.cos((i + 1) * h);
      v = -Math.sin((i + 1) * h);
    }
  }
  const t = points[points.length - 1].t;
  return {points, maxEnergyError, endError: Math.hypot(x - Math.cos(t), v + Math.sin(t))};
}
function csv(result) {
  return ["t,x,v,energy", ...result.points.map(p => [p.t, p.x, p.v, p.energy].join(","))].join("\n") + "\n";
}

const METHODS = ["Euler", "Symplectic Euler", "Velocity Verlet"];
const distance = ({x,v,t}) => Math.hypot(x - Math.cos(t), v + Math.sin(t));
const ratio = (coarse,fine) => fine > 0 ? coarse/fine : null;

// Pair index i with 2i at exactly the same elapsed time. Peaks are computed on
// each native grid to reproduce the independent FieldAtlas oscillator lesson.
function comparison(steps,periods) {
  if (!Number.isInteger(steps) || steps < 8 || steps > 256)
    throw Error("Choose 8–256 steps for a paired run.");
  return METHODS.map(method => {
    const coarse=simulate(method,steps,periods), fine=simulate(method,2*steps,periods);
    const coarseError=coarse.points.map(distance), fineError=fine.points.map(distance);
    return {method,coarse,fine,coarseError,fineError,
      finalRatio:ratio(coarse.endError,fine.endError),
      peakRatio:ratio(Math.max(...coarseError),Math.max(...fineError))};
  });
}
function sampleRun(run,index) {
  if(!Number.isInteger(index)||index<0||index>=run.coarse.points.length)throw Error("Sample outside trajectory.");
  const current=run.coarse.points[index];
  const {t}=current;
  return {current, exact:{x:Math.cos(t),v:-Math.sin(t),t,energy:0.5},
    coarseError:run.coarseError[index],fineError:run.fineError[2*index],
    sampleRatio:ratio(run.coarseError[index],run.fineError[2*index])};
}
function comparisonCsv(runs) {
  const out=["method,step,t,coarse_error,half_step_error,ratio,relative_energy_error"];
  for(const run of runs)run.coarse.points.forEach((p,i)=>{
    const here=sampleRun(run,i);
    out.push([run.method,i,p.t,here.coarseError,here.fineError,here.sampleRatio??"",p.energy/0.5-1].join(","));
  });
  return out.join("\n")+"\n";
}
if (typeof module !== "undefined") module.exports = {simulate,csv,comparison,sampleRun,comparisonCsv};
