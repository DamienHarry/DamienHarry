"use strict";
// An independent oracle. Enumerate whole output tables directly from the
// raw versions. Never consult the assignment, its targets or its costs.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const rt=require("./src/core.js");
const merge=require("./src/merge.js");

let seed=20010317;
const random=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>8)%n;
function shuffle(arr){
  for(let i=arr.length-1;i>0;i--){
    const k=random(i+1);
    [arr[k],arr[i]]=[arr[i],arr[k]];
  }
  return arr;
}
const columns=["id","room","hour","name"];
function makeTable(version){
  const order=shuffle([0,1,2,3]);
  const reorder=row=>order.map(i=>row[i]);
  return rt.makeTable(reorder(columns),shuffle([...version.values()]).map(reorder),"comma");
}
const distinct=values=>[...new Map(values.map(v=>[JSON.stringify(v),v])).values()];
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function independent(versions,restrict,roll){
  const names=new Set(versions.flatMap(v=>[...v.keys()]));
  const proposals=[];
  const alternatives=[];
  for(const id of names){
    const values=versions.map(v=>v.get(id)??null);
    const options=[];
    function choices(kind,extract){
      const valuesByField=values.map(extract);
      const choices=distinct(valuesByField).map((value,i)=>{
        const change=i?{id,kind,value}:null;
        if(change)proposals.push(change);
        return {value,changes:change?[change]:[]};
      });
      return choices;
    }
    if(values.includes(null)){
      options.push(...choices("row",row=>row));
    }else{
      const targets=choices("slot",row=>row.slice(1,3));
      const labels=choices("cell",row=>row[3]);
      for(const target of targets)for(const label of labels){
        options.push({value:[id,...target.value,label.value],changes:target.changes.concat(label.changes)});
      }
    }
    alternatives.push(options);
  }
  const locks={keep:[],hold:[]};
  for(const [i,change] of proposals.entries()){
    const lock=restrict?roll(8):2;
    if(lock<2)locks[lock?"keep":"hold"].push(i+1);
    change.code=i+1;
  }
  const busy=new Set(),held=new Set(locks.hold),selected=[],output=[];
  let optimum=-1,solutions=[],complete=0;
  function visit(i){
    if(i===alternatives.length){
      if(!locks.keep.every(k=>selected.includes(k)))return;
      complete++;
      if(selected.length<optimum)return;
      if(selected.length>optimum){
        solutions=[];
        optimum=selected.length;
      }
      solutions.push({edits:selected.slice(),rows:output.slice()});
      return;
    }
    for(const {value,changes} of alternatives[i]){
      if(changes.some(c=>held.has(c.code)))continue;
      const slot=value&&JSON.stringify(value.slice(1,3));
      if(slot&&busy.has(slot))continue;
      if(value){
        output.push(value);
        busy.add(slot);
      }
      for(const c of changes)selected.push(c.code);
      visit(i+1);
      selected.length-=changes.length;
      if(value){
        output.pop();
        busy.delete(slot);
      }
    }
  }
  visit(0);
  return {proposals,locks,solutions,complete,optimum};
}

test("enumerate whole three-way merges from reordered raw tables, including locks and missing records",()=>{
  const trials=Number(process.env.ROWTRAIL_TABLE_CASES||500);
  const stats={trials,blocked:0,tied:0,feasible:0,winners:0,proposals:0,pins:0};
  for(let i=0;i<trials;i++){
    const count=2+random(4);
    const versions=Array.from({length:3},()=>{
      const table=new Map(),slots=shuffle([0,1,2,3,4,5]);
      for(let k=0;k<count;k++){
        if(random(5)===0)continue;
        const id="k"+k,index=slots.pop();
        table.set(id,[id,"room"+Math.floor(index/2),String(index%2),"v"+random(3)]);
      }
      return table;
    });
    const tables=versions.map(makeTable);
    const ordered=tables.map((t,i)=>new Map(t.rows.map(r=>{
      const name=r[t.index.get("id")];
      return [name,versions[i].get(name)];
    })));
    const expected=independent(ordered,i%3,random);
    const {proposals,locks,solutions,complete,optimum}=expected;
    stats.feasible+=complete;stats.winners+=solutions.length;
    stats.proposals+=proposals.length;stats.pins+=locks.keep.length+locks.hold.length;
    const model=merge.prepare(tables,["id"],["room","hour"]);
    const p=merge.analyze(model,locks);
    const report=merge.review(model,p);
    assert.equal(report.edits.length,proposals.length);
    const normalize=row=>row&&columns.map(c=>row[model.header.indexOf(c)]);
    for(const [j,change] of proposals.entries()){
      const edit=report.edits[j];
      assert.equal(edit.key[0],change.id);
      assert.equal(edit.kind,change.kind);
      assert.deepEqual(edit.kind==="row"?normalize(edit.requested):edit.requested,change.value);
    }
    if(optimum<0){
      assert.equal(p.status,"blocked");
      stats.blocked++;
      continue;
    }
    assert.equal(p.status,"optimal");
    assert.equal(p.held,proposals.length-optimum);
    const out=merge.output(model,p).rows.map(normalize);
    const match=solutions.find(q=>equal(q.edits,p.accepted));
    assert.ok(match);
    assert.deepEqual(out,match.rows);
    const roles=proposals.map(v=>{
      const n=solutions.filter(s=>s.edits.includes(v.code)).length;
      return n===0?"never":n===solutions.length?"always":"sometimes";
    });
    assert.deepEqual(p.role,roles);
    if(solutions.length>1)stats.tied++;
  }
  if(process.env.ROWTRAIL_TABLE_CASES)console.log(JSON.stringify(stats));
});
