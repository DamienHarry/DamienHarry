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

const {comparison,sampleRun,comparisonCsv}=require("./orbit.js");
test("32-step lesson reproduces the independent FieldAtlas reference ratios",()=>{
  const expected=[[2.061,3.420,3.420],[2.034,4.047,2.256],[4.010,3.998,4.004]];
  for(const [i,run] of comparison(32,3).entries()){
    const actual=[sampleRun(run,8).sampleRatio,run.finalRatio,run.peakRatio];
    actual.forEach((r,j)=>assert.ok(Math.abs(r-expected[i][j])<.00051));
  }
});
test("odd, even and maximum paired resolutions always compare equal elapsed times",()=>{
  for(const n of [8,15,47,110,255,256])for(const run of comparison(n,10)){
    for(let i=0;i<=10*n;i++){
      const {current,exact,coarseError,fineError}=sampleRun(run,i);
      assert.equal(run.fine.points[2*i].t,current.t);
      assert.ok(Number.isFinite(coarseError)&&Number.isFinite(fineError));
      assert.ok(Math.abs(Math.hypot(exact.x,exact.v)-1)<1e-13);
    }
    assert.equal(sampleRun(run,0).sampleRatio,null);
    assert.equal(sampleRun(run,10*n).sampleRatio,run.finalRatio);
    assert.throws(()=>sampleRun(run,10*n+1),/outside/);
  }
  assert.throws(()=>comparison(257,1));
});
test("comparison export covers every shared instant and leaves undefined ratios empty",()=>{
  const out=comparisonCsv(comparison(32,3)).trim().split("\n");
  assert.equal(out.length,1+3*97);
  assert.equal(out[1],"Euler,0,0,0,0,,0");
  assert.equal(out[1+97].split(",")[0],"Symplectic Euler");
  assert.ok(out.every(row=>row.split(",").length===7));
  assert.doesNotMatch(out.join("\n"),/NaN|undefined|Infinity/);
});
test("explicit Euler follows its independent closed-form energy growth law",()=>{
  for(const n of [8,24,65,101]){
    const result=simulate("Euler",n,4);
    const multiplier=1+(2*Math.PI/n)**2;
    result.points.forEach((p,i)=>assert.ok(Math.abs(p.energy/(.5*multiplier**i)-1)<1e-12));
  }
});
