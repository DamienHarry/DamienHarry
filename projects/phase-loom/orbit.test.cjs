const test = require("node:test"), assert = require("node:assert/strict");
const {simulate, csv} = require("./orbit.js");
test("all methods share the initial state and final time", () => {
  for (const method of ["Euler", "Symplectic Euler", "Velocity Verlet", "Exact"]) {
    const r = simulate(method,32,2);
    assert.deepEqual(r.points[0],{t:0,x:1,v:0,energy:.5});
    assert.equal(r.points.length,65);
    assert.ok(Math.abs(r.points[64].t - 4*Math.PI) < 1e-12);
  }
});
test("Verlet phase error falls by approximately four under step halving",()=>{
  const ratio=simulate("Velocity Verlet",32,2).endError/simulate("Velocity Verlet",64,2).endError;
  assert.ok(ratio>3.8 && ratio<4.2);
});
test("energy comparison reproduces drift from explicit Euler",()=>{
  assert.ok(simulate("Euler",32,3).maxEnergyError>1);
  assert.ok(simulate("Velocity Verlet",32,3).maxEnergyError<.02);
});
test("CSV exports every state and rejects invalid run dimensions",()=>{
  assert.equal(csv(simulate("Exact",8,1)).trim().split("\n").length,10);
  assert.throws(()=>simulate("Velocity Verlet",0,1));
});
