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
if (typeof module !== "undefined") module.exports = {simulate, csv};
