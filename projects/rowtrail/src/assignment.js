/* Sparse minimum-loss assignment and all optimal alternatives. MIT.
 * Every input unit chooses exactly one option. Each target has capacity one.
 * Parallel options are allowed. All losses are small, nonnegative integers. */
"use strict";
const RowAssignment=(()=>{
  const MAX_VISITS=5000000;
  function check(ok){
    if(!ok)throw Error("Assignment invariant failed.");
  }

  // Small binary heap for the original problem and constrained replays.
  // Break equal-distance ties at a free slot to avoid needless displacement.
  const before=(a,b)=>a.dist!==b.dist?a.dist<b.dist:
      a.occupied!==b.occupied?!a.occupied:a.seq<b.seq;
  function push(heap,item){
    let pos=heap.length;
    while(pos>0) {
      const up=(pos-1)>>1;
      if(!before(item,heap[up]))break;
      heap[pos]=heap[up];
      pos=up;
    }
    heap[pos]=item;
  }
  function pop(heap){
    const top=heap[0],last=heap.pop();
    if(!heap.length)return top;
    let pos=0;
    while(2*pos+1<heap.length) {
      let next=2*pos+1;
      if(next+1<heap.length&&before(heap[next+1],heap[next]))next++;
      if(!before(heap[next],last))break;
      heap[pos]=heap[next];
      pos=next;
    }
    heap[pos]=last;
    return top;
  }

  // An optimal reassignment can use a tight option on an alternating
  // cycle. A spare node also represents paths between zero-price targets.
  // Iterative Kosaraju keeps a long chain out of the JS call stack.
  function alternatives(units,selected,owner,potential,price){
    const n=units.length,hub=n+owner.length;
    const edges=Array.from({length:hub+1},()=>[]);
    const back=Array.from({length:hub+1},()=>[]);
    function edge(a,b){edges[a].push(b);back[b].push(a);}
    const tight=(i,option)=>option.loss+price[option.slot]===potential[i];
    for(let i=0;i<n;i++){
      for(const option of units[i])if(tight(i,option))edge(i,n+option.slot);
      edge(n+units[i][selected[i]].slot,i);
    }
    for(let j=0;j<owner.length;j++){
      if(owner[j]<0)edge(n+j,hub);
      else if(!price[j])edge(hub,n+j);
    }
    const entered=new Uint8Array(hub+1),order=[],stack=[];
    for(let i=0;i<=hub;i++){
      if(entered[i])continue;
      stack.push(i);
      while(stack.length){
        const a=stack.pop();
        if(a<0){order.push(~a);continue;}
        if(entered[a])continue;
        entered[a]=1;
        stack.push(~a);
        for(const b of edges[a])if(!entered[b])stack.push(b);
      }
    }
    const part=new Int32Array(hub+1).fill(-1);
    while(order.length){
      const i=order.pop();
      if(part[i]>=0)continue;
      stack.push(i);
      while(stack.length){
        const a=stack.pop();
        if(part[a]>=0)continue;
        part[a]=i;
        for(const b of back[a])if(part[b]<0)stack.push(b);
      }
    }
    return units.map((opts,i)=>opts.map(o=>tight(i,o)&&part[i]===part[n+o.slot]));
  }

  // Each unit pays its loss plus the price of its target. The least it
  // can pay is its potential. Free targets have price zero. A path search
  // changes prices only enough to make one more assignment possible.
  function solve(units,width,{limit=MAX_VISITS,all=true}={}){
    const n=units.length;
    const owner=new Int32Array(width).fill(-1);
    const selected=new Int32Array(n).fill(-1);
    const potential=new Int32Array(n),price=new Int32Array(width);
    const seen=new Uint32Array(width),distance=new Int32Array(width);
    const parent=new Int32Array(width),choice=new Int32Array(width);
    let visits=0;
    for(let root=0;root<n;root++){
      const options=units[root];
      if(!options.length)return {status:"blocked",units:[root],slots:[]};
      let best=Infinity,direct=-1;
      for(const [k,o] of options.entries()){
        const cost=o.loss+price[o.slot];
        if(cost<best){best=cost;direct=-1;}
        if(cost===best&&owner[o.slot]===-1&&direct<0)direct=k;
      }
      potential[root]=best;
      if(direct>=0){
        selected[root]=direct;
        owner[options[direct].slot]=root;
        continue;
      }

      const queue=[],settled=[];
      const step=root+1;
      function expand(i,d){
        const opts=units[i];
        if((visits+=opts.length)>limit)throw Object.assign(Error("Search budget reached."),{code:"work"});
        for(let k=0;k<opts.length;k++){
          const o=opts[k],j=o.slot;
          const slack=o.loss+price[j]-potential[i];
          check(slack>=0);
          const next=d+slack;
          if(seen[j]===step&&distance[j]<=next)continue;
          seen[j]=step;
          distance[j]=next;
          parent[j]=i;
          choice[j]=k;
          push(queue,{dist:next,slot:j,occupied:owner[j]>=0,seq:visits+k});
        }
      }
      expand(root,0);
      let free=-1;
      while(queue.length){
        const {dist,slot}=pop(queue);
        if(distance[slot]!==dist)continue;
        if(owner[slot]<0){free=slot;break;}
        settled.push(slot);
        expand(owner[slot],dist);
      }
      if(free<0){
        // The reached units have fewer available targets than units.
        return {status:"blocked",units:[root,...settled.map(j=>owner[j])],slots:settled};
      }

      const d=distance[free];
      potential[root]+=d;
      for(const j of settled){
        const add=d-distance[j];
        price[j]+=add;
        potential[owner[j]]+=add;
      }
      for(let j=free;j!==-1;){
        const i=parent[j],previous=selected[i];
        owner[j]=i;
        selected[i]=choice[j];
        j=previous<0?-1:units[i][previous].slot;
      }
    }

    let loss=0,bound=0;
    for(let i=0;i<n;i++){
      const o=units[i][selected[i]];
      check(owner[o.slot]===i&&o.loss+price[o.slot]===potential[i]);
      loss+=o.loss;
      bound+=potential[i];
      for(const other of units[i])check(other.loss+price[other.slot]>=potential[i]);
    }
    for(let j=0;j<width;j++){
      check(price[j]>=0&&(!price[j]||owner[j]>=0));
      bound-=price[j];
    }
    check(loss===bound);
    return {status:"optimal",selected,loss,price,visits,
      possible:all?alternatives(units,selected,owner,potential,price):null};
  }
  return Object.freeze({solve,MAX_VISITS});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=RowAssignment;
