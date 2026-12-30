/* Three versions of a keyed table. A unique combination is one indivisible
 * assignment. Non-key fields stay independent unless the whole row changes
 * existence, in which case the alternative is an entire observed row. MIT. */
"use strict";
const RowMerge=(solver=>{
  const MAX_ROWS=50000, MAX_EDITS=100000, MAX_UNITS=120000;
  const reason={
    schema:["Use the same named columns in all three sheets. Column order can differ.",
            "三张表的列名需要一致，可以调整列顺序。"],
    rules:["Choose a key and, optionally, different columns that must be unique together.",
           "请选择主键。需要检查唯一组合时，请另外选择与主键不重复的列。"],
    blank:["A key contains a blank value.","主键含空值。"],
    duplicate:["A key occurs more than once.","同一主键出现多次。"],
    blankSlot:["A unique combination contains a blank value.","唯一组合中含空值。"],
    duplicateSlot:["This sheet already contains a duplicate combination.",
                   "这张表本身就有重复的唯一组合。"],
    size:["Limit the review to 50,000 distinct rows, 100,000 edits and 120,000 choices.",
          "复核上限为 5 万个不同主键、10 万项改动和 12 万组选择。"],
    locks:["Use each valid edit number at most once in the choices.",
           "请使用有效的改动编号，同一编号只能指定一次。"],
    work:["The assignment search reached its limit. Check a smaller, independent set of rows.",
          "已达到分配计算上限。请选更小且相互独立的数据集。"],
    blocked:["Some choices cannot coexist. No table has been produced.",
             "有些要求无法同时满足。未生成结果表。"],
    csv:["A header or value could start a spreadsheet formula. Use the text-only workbook or JSON.",
         "某个列名或单元格可能被表格软件当作公式。请改用纯文本工作簿或 JSON。"],
    long:["Output exceeds the supported size. Choose a smaller set or download counts.",
          "结果超出支持的大小。请缩小数据范围或只保存计数。"],
    hidden:["Unhide all rows and columns in the selected sheet before merging.",
            "请取消所选表中隐藏的行、列后再合并。"],
    formula:["Merge requires values only. Copy formulas as values into a separate table first.",
             "合并仅接受数值或文本，请先将公式结果粘贴为值，再载入副本。"],
    hash:["Saving decisions requires Web Crypto. Use HTTPS, a local file or the CLI.",
          "保存和复用决定需要 Web Crypto。请用 HTTPS、本地文件或命令行。"],
    text:["A value cannot round trip as Excel text. Use table JSON instead.",
          "某项内容无法无损地写为 Excel 文本，请使用整表 JSON。"],
    stale:["The plan, options or input values have changed. Generate a fresh review.",
           "某项输入、设置或方案已经变化。请重新生成复核记录。"]
  };
  class MergeError extends Error {
    constructor(code,side,rows){
      super(reason[code][0]);
      this.code=code;this.side=side;this.records=rows;
      this.message=this.local(false);
    }
    local(zh){
      const source=(zh?["原表","版本 A","版本 B"]:["Base","Version A","Version B"])[this.side];
      const where=source?source+(zh?" · 记录 ":" · record ")+this.records.join(zh?" 和 ":" and ")+" · ":"";
      return where+reason[this.code][Number(zh)];
    }
  }
  function requireThat(ok,code,side,records){
    if(!ok)throw new MergeError(code,side,records);
  }
  const same=(a,b)=>a===b||(Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]));
  const pick=(row,indices)=>indices.map(i=>row[i]);
  const idFor=values=>JSON.stringify(values);

  function prepare(tables,keys,unique=[]){
    requireThat(Array.isArray(tables)&&tables.length===3,"schema");
    const header=tables[0].header.slice();
    const at=new Map(header.map((v,i)=>[v,i]));
    requireThat(Array.isArray(keys)&&Array.isArray(unique)&&keys.length&&
      [...keys,...unique].every(k=>at.has(k))&&new Set([...keys,...unique]).size===keys.length+unique.length,"rules");
    const ids=keys.map(k=>at.get(k)),resource=unique.map(k=>at.get(k));
    const reserved=new Set(ids.concat(resource));
    const byKey=new Map(),items=[],slots=[],slotMap=new Map(),units=[],edits=[];
    function slot(values){
      if(values!==null&&resource.length){
        const hash=idFor(values);
        if(slotMap.has(hash))return slotMap.get(hash);
        slotMap.set(hash,slots.length);
        slots.push(values);
      }else slots.push(null); // a private target, always distinct
      return slots.length-1;
    }

    // Align columns first. The order of first appearance is the stable output
    // order for existing records and then for added keys from A followed by B.
    for(const [s,table] of tables.entries()){
      requireThat(table.header.length===header.length&&header.every(c=>table.index.has(c)),"schema");
      const used=new Map();
      const positions=header.map(k=>table.index.get(k));
      for(const [i,raw] of table.rows.entries()){
        const row=pick(raw,positions);
        const key=pick(row,ids),hash=idFor(key);
        requireThat(key.every(v=>v.trim()),"blank",s,[i+2]);
        let item=byKey.get(hash);
        if(!item){
          requireThat(items.length<MAX_ROWS,"size");
          item={index:items.length,key,values:[null,null,null],records:[null,null,null],units:[]};
          byKey.set(hash,item);items.push(item);
        }
        requireThat(!item.values[s],"duplicate",s,[item.records[s],i+2]);
        item.records[s]=i+2;item.values[s]=row;
        if(resource.length){
          const pos=pick(row,resource);
          requireThat(pos.every(v=>v.trim()),"blankSlot",s,[i+2]);
          const key=idFor(pos);
          requireThat(!used.has(key),"duplicateSlot",s,[used.get(key),i+2]);
          used.set(key,i+2);
        }
      }
    }

    // A proposal is one distinct change to one unit. Identical requests by
    // A and B are recorded once. Keeping the original always costs all of
    // this unit's proposals. Options ordered A, B, original for stable ties.
    function add(item,kind,column,values){
      const [base,a,b]=values;
      if(kind==="cell"&&a===base&&b===base)return;
      const index=units.length;
      const opts=[];
      const ownTarget=kind==="cell"||!resource.length?slot(null):-1;
      const target=value=>ownTarget>=0?ownTarget:kind==="slot"?slot(value):slot(value?pick(value,resource):null);
      for(const [side,value] of [["A",a],["B",b]]){
        if(same(base,value))continue;
        if(opts.length&&same(value,opts[0].value)){
          opts[0].by="AB";
          continue;
        }
        const proposal={id:edits.length+1,by:side,value,slot:target(value),unit:index};
        opts.push(proposal);edits.push(proposal);
      }
      const cost=opts.length;
      for(const o of opts)o.loss=cost-1;
      opts.push({id:0,by:"base",value:base,slot:target(base),unit:index,loss:cost});
      requireThat(units.length<MAX_UNITS&&edits.length<=MAX_EDITS,"size");
      units.push({index,row:item.index,kind,column,original:base,opts});
      item.units.push(index);
    }
    for(const item of items){
      if(item.values.some(row=>!row)){
        add(item,"row",null,item.values);
        continue;
      }
      if(resource.length)add(item,"slot",null,item.values.map(row=>pick(row,resource)));
      for(let j=0;j<header.length;j++)if(!reserved.has(j))
        add(item,"cell",j,item.values.map(row=>row[j]));
    }
    // Only unambiguous tentative assignments contribute to these collisions.
    // Disputed cells/rows are reported separately, never silently resolved.
    const occupied=new Map();
    let direct=0;
    for(const u of units){
      if(u.opts.length>2){direct++;continue;}
      const j=u.opts[0].slot;
      if(!slots[j])continue;
      if(!occupied.has(j))occupied.set(j,[]);
      occupied.get(j).push(u.index);
    }
    const collisions=[...occupied].filter(([,us])=>us.length>1).map(([slot,units])=>({slot,units}));
    return {header,keys:keys.slice(),unique:unique.slice(),resource,items,units,edits,slots,
      direct,collisions,shared:edits.filter(e=>e.by==="AB").length,
      sizes:tables.map(t=>t.rows.length)};
  }

  function analyze(model,{keep=[],hold=[]}={},options={}){
    const {units,edits,slots}=model;
    requireThat(Array.isArray(keep)&&Array.isArray(hold)&&
      [...keep,...hold].every(id=>Number.isInteger(id)&&id>0&&id<=edits.length)&&
      new Set([...keep,...hold]).size===keep.length+hold.length,"locks");
    const must=new Set(keep),omit=new Set(hold);
    const allowed=units.map(u=>{
      const n=u.opts.reduce((count,o)=>count+Number(must.has(o.id)),0);
      if(n>1)return [];
      return u.opts.filter(o=>n?must.has(o.id):!omit.has(o.id));
    });
    const locks={keep:[...keep].sort((a,b)=>a-b),hold:[...hold].sort((a,b)=>a-b)};
    let solution;
    try{solution=solver.solve(allowed,slots.length,{all:!options.preview});}
    catch(err){if(err.code==="work")throw new MergeError("work");throw err;}
    if(solution.status==="blocked"){
      return {status:"blocked",locks,allowed,shortage:{units:solution.units,slots:solution.slots}};
    }
    const choice=allowed.map((opts,i)=>opts[solution.selected[i]]);
    const accepted=choice.filter(o=>o.id).map(o=>o.id);
    requireThat(accepted.length+solution.loss===edits.length,"blocked");
    const plan={status:"optimal",locks,choice,accepted,allowed,held:solution.loss,solution};
    if(options.preview)return plan;
    const possible=allowed.map((opts,i)=>opts.filter((o,k)=>solution.possible[i][k]));
    const role=edits.map(e=>!possible[e.unit].includes(e)?"never":possible[e.unit].length===1?"always":"sometimes");
    return {...plan,possible,role};
  }

  function resolvedRow(m,p,item){
    requireThat(p.status==="optimal","blocked");
    const row=item.values[0]?.slice();
    for(const i of item.units){
      const u=m.units[i],o=p.choice[i];
      if(u.kind==="row")return o.value?.slice()??null;
      if(u.kind==="cell")row[u.column]=o.value;
      else m.resource.forEach((c,k)=>{row[c]=o.value[k];});
    }
    return row;
  }

  function output(m,p){
    requireThat(p.status==="optimal","blocked");
    const rows=[],used=new Set();
    for(const item of m.items){
      const value=resolvedRow(m,p,item);
      if(!value)continue;
      if(m.resource.length){
        const hash=idFor(pick(value,m.resource));
        requireThat(!used.has(hash),"blocked");
        used.add(hash);
      }
      requireThat((rows.length+2)*m.header.length<=1000000,"long");
      rows.push(value);
    }
    return {header:m.header.slice(),rows};
  }

  function counts(m,p){
    const summary={format:"rowtrail-merge-counts/1",inputs:m.sizes,keys:m.items.length,
      edits:m.edits.length,shared:m.shared,disputes:m.direct,collisions:m.collisions.length,
      constrained:m.unique.length>0,keep:p.locks.keep.length,hold:p.locks.hold.length,status:p.status};
    if(p.status==="blocked")
      return {...summary,units:p.shortage.units.length,targets:p.shortage.slots.length};
    return {...summary,accepted:p.accepted.length,held:p.held,
      always:p.role.filter(v=>v==="always").length,sometimes:p.role.filter(v=>v==="sometimes").length,
      never:p.role.filter(v=>v==="never").length};
  }

  // An anonymous numerical assignment instance and a checkable witness.
  // Omits the meaning of each slot and all original data. Topology leaks.
  function proof(m,p){
    const data={format:"rowtrail-assignment/1",width:m.slots.length,
      units:p.allowed.map(opts=>opts.map(o=>[o.slot,o.loss])),status:p.status};
    if(p.status==="blocked")return {...data,shortage:p.shortage};
    return {...data,choice:Array.from(p.solution.selected),loss:p.held,prices:Array.from(p.solution.price)};
  }

  function review(m,p){
    const summary=counts(m,p);
    const edits=m.edits.map((e,i)=>{
      const u=m.units[e.unit],item=m.items[u.row];
      return {id:e.id,key:item.key,records:item.records,kind:u.kind,
        column:u.kind==="cell"?m.header[u.column]:null,by:e.by,original:u.original,requested:e.value,
        ...(p.status==="optimal"?{accepted:p.choice[u.index].id===e.id,acrossOptima:p.role[i]}:{})};
    });
    const collisions=m.collisions.map(c=>({value:m.slots[c.slot],keys:c.units.map(i=>m.items[m.units[i].row].key)}));
    const shortage=p.status==="blocked"?{keys:p.shortage.units.map(i=>m.items[m.units[i].row].key),
      targets:p.shortage.slots.map(j=>m.slots[j])}:null;
    return {format:"rowtrail-merge/1",header:m.header,keys:m.keys,unique:m.unique,locks:p.locks,summary,
      edits,collisions,shortage};
  }

  // A what-if replaces this edit's lock only. Keep the other decisions fixed.
  // The deltas compare two actual plans, not every pair of optimal plans.
  function change(m,p,id,action,{preview=true}={}){
    requireThat(Number.isInteger(id)&&id>0&&id<=m.edits.length&&
      ["keep","hold","auto"].includes(action),"locks");
    const locks={};
    for(const key of ["keep","hold"]){
      locks[key]=p.locks[key].filter(n=>n!==id);
      if(key===action)locks[key].push(id);
    }
    return analyze(m,locks,{preview});
  }
  function difference(before,after){
    requireThat(before.status==="optimal"&&after.status==="optimal","blocked");
    const first=new Set(before.accepted),second=new Set(after.accepted);
    return {extra:after.held-before.held,gained:after.accepted.filter(id=>!first.has(id)),
      lost:before.accepted.filter(id=>!second.has(id))};
  }

  // Never prefix a silent apostrophe to real data. When a spreadsheet might
  // interpret a value as a formula, offer the typed workbook or JSON instead.
  function csv(table){
    let size=0;
    function quote(v){
      requireThat(!/^[\s\p{C}]*[=+\-@＝＋－＠]/u.test(v)&&!/^[\t\r\n]/.test(v),"csv");
      return '"'+v.replaceAll('"','""')+'"';
    }
    return [table.header,...table.rows].map(row=>{
      const line=row.map(quote).join(",")+"\r\n";
      size+=line.length;
      requireThat(size<=40*1024*1024,"long");
      return line;
    }).join("");
  }
  return Object.freeze({prepare,analyze,counts,output,resolvedRow,review,proof,change,difference,csv,MergeError,
    MAX_ROWS,MAX_EDITS,MAX_UNITS});
})(typeof module!=="undefined"&&module.exports?require("./assignment.js"):RowAssignment);
if(typeof module!=="undefined"&&module.exports)module.exports=RowMerge;
