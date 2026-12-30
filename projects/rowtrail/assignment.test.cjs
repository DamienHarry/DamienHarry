"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {solve}=require("./src/assignment.js");

function exhaustive(units){
  let best=Infinity,wins=0,possible;
  const chosen=[],busy=new Set();
  function visit(i,total){
    if(total>best)return;
    if(i===units.length){
      if(total<best){
        best=total;
        possible=units.map(opts=>opts.map(()=>false));
        wins=0;
      }
      wins++;
      chosen.forEach((j,u)=>{possible[u][j]=true;});
      return;
    }
    for(const [k,o] of units[i].entries()){
      if(busy.has(o.slot))continue;
      chosen.push(k);busy.add(o.slot);
      visit(i+1,total+o.loss);
      chosen.pop();busy.delete(o.slot);
    }
  }
  visit(0,0);
  return {best,wins,possible};
}

function verify(units,width,result,truth){
  if(!truth.wins){
    assert.equal(result.status,"blocked");
    const neighbors=new Set(result.units.flatMap(i=>units[i].map(o=>o.slot)));
    assert.equal(new Set(result.units).size,result.units.length);
    assert.ok(result.units.length>neighbors.size);
    assert.deepEqual(neighbors,new Set(result.slots));
    return;
  }
  assert.equal(result.status,"optimal");
  const chosen=Array.from(result.selected,(index,i)=>units[i][index]);
  assert.equal(new Set(chosen.map(o=>o.slot)).size,units.length);
  assert.equal(chosen.reduce((n,o)=>n+o.loss,0),truth.best);
  assert.equal(result.loss,truth.best);
  assert.deepEqual(result.possible,truth.possible);
  const prices=Array.from(result.price);
  assert.equal(prices.length,width);
  assert.ok(prices.every(n=>Number.isSafeInteger(n)&&n>=0));
  const lower=units.reduce((n,opts)=>n+Math.min(...opts.map(o=>o.loss+prices[o.slot])),0)-
    prices.reduce((a,b)=>a+b,0);
  assert.equal(lower,truth.best);
}

test("compare every optimal edge, the minimum loss and shortage witnesses with enumeration",()=>{
  let seed=845591;
  const draw=n=>Math.floor(((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)*n);
  const stats={trials:0,blocked:0,ties:0,forced:0,eligible:0,excluded:0,winners:0};
  const trials=Number(process.env.ROWTRAIL_MATCH_CASES||1500);
  for(let k=0;k<trials;k++){
    const width=1+draw(10);
    const n=draw(8);
    const units=Array.from({length:n},()=>Array.from({length:1+draw(4)},()=>({slot:draw(width),loss:draw(4)})));
    if(k%31===0&&n)units[draw(n)]=[];
    const truth=exhaustive(units);
    const result=solve(units,width);
    verify(units,width,result,truth);
    stats.trials++;
    if(!truth.wins)stats.blocked++;
    else {
      stats.winners+=truth.wins;
      if(truth.wins>1)stats.ties++;
      for(const flags of truth.possible){
        const options=flags.filter(Boolean).length;
        stats.excluded+=flags.length-options;
        if(options===1)stats.forced++;
        else stats.eligible+=options;
      }
    }
  }
  if(process.env.ROWTRAIL_MATCH_CASES)console.log(JSON.stringify(stats));
});

test("a free target can be used by a different optimum when some assigned prices are positive",()=>{
  const units=[[{slot:0,loss:0},{slot:1,loss:1}],[{slot:0,loss:0},{slot:2,loss:1}]];
  const r=solve(units,3);
  verify(units,3,r,exhaustive(units));
  assert.deepEqual(r.possible,[[true,true],[true,true]]);
  assert.equal(r.price[0],1);
  assert.throws(()=>solve(units,3,{limit:1}),{code:"work"});
});

test("a long release chain never relies on recursion",()=>{
  const chain=Array.from({length:30000},(_,i)=>[{slot:i,loss:0},{slot:i+1,loss:1}]);
  chain.push([{slot:0,loss:0}]);
  const r=solve(chain,chain.length);
  assert.equal(r.loss,30000);
  assert.equal(r.price[0],30000);
  assert.ok(r.possible.slice(0,-1).every(([a,b])=>!a&&b));
  const last=chain.length-2;
  chain[last].pop();
  const blocked=solve(chain,chain.length);
  assert.equal(blocked.status,"blocked");
  assert.equal(blocked.slots.length,30000);
  assert.equal(blocked.units.length,30001);
});
