/* Shared import, export and replay. MIT. */
"use strict";
const MergeFiles=((merge,rt)=>{
  const server=typeof module!=="undefined"&&module.exports;
  const {MergeError}=merge;
  const PLAN="rowtrail-decisions/1";
  const encoder=new TextEncoder();

  // Refuse cached values for a merge even when the comparison tool is
  // configured to read them. Never silently write previously hidden data.
  async function sheet(book,name,escapes){
    let result;
    try{result=await book.read(name,{escapes});}
    catch(e){
      if(e.code==="formula")throw new MergeError("formula");
      throw e;
    }
    if(result.hidden)throw new MergeError("hidden");
    return result.table;
  }

  // Long keys may be repeated for many edits. Check the expanded size before
  // serializing a review, including quote escapes, to keep memory bounded.
  function stringify(data,limit=48*1024*1024){
    let budget=limit;
    function debit(value){
      if(typeof value==="string")budget-=JSON.stringify(value).length+1;
      else if(value===null||typeof value!=="object")budget-=String(value).length+1;
      else {
        budget-=2;
        if(Array.isArray(value))for(const item of value)debit(item);
        else for(const [k,v] of Object.entries(value)){
          debit(k);debit(v);
        }
      }
      if(budget<0)throw new MergeError("long");
    }
    debit(data);
    const text=JSON.stringify(data);
    if(encoder.encode(text).length>limit)throw new MergeError("long");
    return text;
  }

  async function digest(data){
    const cryptoAPI=server?require("node:crypto").webcrypto:globalThis.crypto;
    if(!cryptoAPI?.subtle)throw new MergeError("hash");
    const bytes=encoder.encode(stringify(data));
    const raw=await cryptoAPI.subtle.digest("SHA-256",bytes);
    return Array.from(new Uint8Array(raw),n=>n.toString(16).padStart(2,"0")).join("");
  }
  // Pin input order as well as decoded data. The same records can be carried
  // in two containers, but even a record reorder invalidates edit numbers.
  // Digest is an integrity guard, not authentication or proof of authorship.
  async function decisions(tables,m,p){
    if(p.status!=="optimal")throw new MergeError("blocked");
    const inputs=[];
    for(const t of tables)inputs.push(await digest([t.header,t.rows]));
    const record={format:PLAN,inputs,keys:m.keys,unique:m.unique,
      keep:p.locks.keep,hold:p.locks.hold,accepted:p.accepted};
    const checksum=await digest(record);
    return {...record,checksum};
  }
  function parsePlan(text){
    try{
      if(text.length>4*1024*1024)throw Error();
      const plan=JSON.parse(text);
      const names=["format","inputs","keys","unique","keep","hold","accepted","checksum"];
      if(!plan||plan.format!==PLAN||Object.keys(plan).length!==names.length||
         names.some(k=>!Object.hasOwn(plan,k))||
         !/^[0-9a-f]{64}$/.test(typeof plan.checksum==="string"?plan.checksum:"")||
         ![plan.keys,plan.unique].every(v=>Array.isArray(v)&&v.length<=rt.limits.columns&&
           v.every(k=>typeof k==="string"&&k.length<=256))||
         !Array.isArray(plan.inputs)||plan.inputs.length!==3||
         !plan.inputs.every(k=>typeof k==="string"&&/^[0-9a-f]{64}$/.test(k))||
         ![plan.keep,plan.hold,plan.accepted].every(v=>Array.isArray(v)&&v.length<=merge.MAX_EDITS&&
           v.every(n=>Number.isInteger(n)&&n>0&&n<=merge.MAX_EDITS)))throw Error();
      return plan;
    }catch{throw new MergeError("stale");}
  }
  async function replay(tables,text){
    const plan=parsePlan(text);
    try {
      const m=merge.prepare(tables,plan.keys,plan.unique);
      const p=merge.analyze(m,plan);
      const actual=await decisions(tables,m,p);
      if(Object.entries(actual).some(([k,v])=>JSON.stringify(v)!==JSON.stringify(plan[k])))
        throw new MergeError("stale");
      return {m,p};
    }catch(e){
      if(e.code==="hash"||e.code==="work"||e.code==="long")throw e;
      throw new MergeError("stale");
    }
  }
  return Object.freeze({sheet,stringify,decisions,replay});
})(typeof module!=="undefined"&&module.exports?require("./merge.js"):RowMerge,
   typeof module!=="undefined"&&module.exports?require("./core.js"):RowTrail);
if(typeof module!=="undefined"&&module.exports)module.exports=MergeFiles;
