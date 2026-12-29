/* RowTrail • MIT. Shared by the offline application and Node CLI. */
"use strict";
const RowTrail = (() => {
  const limits = Object.freeze({bytes: 12*1024*1024, rows: 100000, columns: 256, cells: 1000000});
  const separators = Object.freeze({comma:",", tab:"\t", semicolon:";", pipe:"|"});
  const messages = {
    large:["Use up to 12 MiB, 100,000 data rows, 256 columns and a million cells per file.",
           "每份文件最多 12 MiB、10 万行数据、256 列及 100 万个单元格。"],
    encoding:["Choose a UTF-8 text file.","请选择 UTF-8 文本文件。"],
    empty:["Add a header row.","请添加表头。"],
    quote:["Unexpected or unclosed quote at record","引号格式有误，记录"],
    width:["Different number of fields at record","字段数与表头不符，记录"],
    header:["Use nonempty, unique headers. Check column","表头须非空且不重复，请检查列"],
    longHeader:["Header exceeds 256 characters at column","列名超过 256 个字符，列"],
    ambiguous:["Multiple separators fit. Choose a delimiter.","多个分隔符都适用，请手动选择。"],
    delimiter:["Unknown separator.","不支持该分隔符。"],
    key:["Select at least one shared column as the key.","请从共有列中至少选择一列作为主键。"],
    recipe:["Invalid recipe. Check the version, key and ignored fields.","规则文件无效，请核对版本、主键和忽略列。"],
    missing:["Each key and ignored column must occur in both tables.","两张表中都必须存在指定的主键和忽略列。"],
    invalidCase:["Invalid structural case. Choose a RowTrail case JSON file.","复现样例无效，请选择 RowTrail 导出的复现 JSON 文件。"],
    caseSize:["Use a smaller sample. Cases allow 250,000 cells across both tables, including headers.","请使用较小的样本。复现样例两张表合计最多 25 万个单元格，包含表头。"],
    tooMany:["Report is too large. Use the counts export or compare a smaller slice.","报告过大，请导出计数或缩小输入范围。"]
  };
  class DataError extends Error {
    constructor(code, at) {
      super(messages[code][0]+(at ? " "+at : ""));
      this.code=code;
      this.at=at;
    }
    local(zh) { return messages[this.code][Number(zh)]+(this.at?" "+this.at:""); }
  }

  // CRLF/CR become LF, including quoted cells. Record numbers include the header.
  function parseSeparated(text, delimiter) {
    const sep=separators[delimiter];
    if (!Object.hasOwn(separators,delimiter)) throw new DataError("delimiter");
    const table=[];
    let row=[], quoted=false, closed=false, start=0, cells=0, fragments=[];
    function endField(i) {
      if (row.length>=limits.columns || ++cells>limits.cells) throw new DataError("large");
      if (!closed) fragments.push(text.slice(start,i));
      row.push(fragments.join(""));
      closed=false; fragments=[]; start=i+1;
    }
    function endRow() {
      if (table.length>limits.rows) throw new DataError("large");
      if (table.length && row.length!==table[0].length) throw new DataError("width",table.length+1);
      table.push(row);
      row=[];
    }
    for(let i=0;i<text.length;i++) {
      const ch=text[i];
      if (quoted) {
        if (ch!=='"') continue;
        fragments.push(text.slice(start,i));
        if (text[i+1]==='"') { fragments.push('"'); start=++i+1; }
        else { quoted=false; closed=true; }
      } else if (ch===sep || ch==="\n") {
        endField(i);
        if (ch==="\n") endRow();
      } else if (ch==='"' && i===start && !closed) {
        quoted=true; start=i+1;
      } else if (closed || ch==='"') throw new DataError("quote",table.length+1);
    }
    if (quoted) throw new DataError("quote",table.length+1);
    if (!text.endsWith("\n")) { endField(text.length); endRow(); }
    const [header,...rows]=table;
    return makeTable(header,rows,delimiter);
  }

  function makeTable(header,rows,delimiter) {
    const index=new Map();
    for(const [i,name] of header.entries()) {
      if (!name.trim() || index.has(name)) throw new DataError("header",i+1);
      if (name.length>256) throw new DataError("longHeader",i+1);
      index.set(name,i);
    }
    return {header,index,rows,delimiter};
  }

  function parse(source, delimiter="auto") {
    if (typeof source!=="string" || source.includes("\0")) throw new DataError("encoding");
    if (source.length>limits.bytes) throw new DataError("large");
    const text=source.replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n");
    if (!text.trim()) throw new DataError("empty");
    if (delimiter!=="auto") return parseSeparated(text,delimiter);
    // Detect on the header only, then validate the entire table with that
    // delimiter. Do not turn a corrupt multi-column file into a one-column file.
    const found=new Set();
    let quoted=false;
    for(let i=0;i<text.length;i++) {
      const ch=text[i];
      if(ch==='"') {
        if(quoted && text[i+1]==='"') i++;
        else quoted=!quoted;
      } else if(!quoted) {
        if(ch==="\n") break;
        if(ch==="," || ch===";" || ch==="|" || ch==="\t") found.add(ch);
      }
    }
    if(found.size>1) throw new DataError("ambiguous");
    const chosen=Object.keys(separators).find(key=>found.has(separators[key])) || "comma";
    return parseSeparated(text,chosen);
  }
  function decode(bytes) {
    if (bytes.byteLength>limits.bytes) throw new DataError("large");
    try { return new TextDecoder("utf-8",{fatal:true}).decode(bytes); }
    catch { throw new DataError("encoding"); }
  }
  const shared=(a,b)=>a.header.filter(name=>b.index.has(name));
  function recipe(keys,ignore=[],trim=false) {
    if (!Array.isArray(keys) || !keys.length) throw new DataError("key");
    if (!Array.isArray(ignore) || typeof trim!=="boolean") throw new DataError("recipe");
    const columns=[...keys,...ignore];
    if (columns.some(v=>typeof v!=="string" || !v.trim() || v.length>256) ||
        columns.length>limits.columns || columns.length!==new Set(columns).size)
      throw new DataError("recipe");
    return {format:"rowtrail-rules/1",keys:[...keys],ignore:[...ignore],trim};
  }
  function readRecipe(raw) {
    if (!raw || raw.format!=="rowtrail-rules/1" ||
        Object.keys(raw).some(k=>!["format","keys","ignore","trim"].includes(k)))
      throw new DataError("recipe");
    return recipe(raw.keys,raw.ignore,raw.trim);
  }
  function indexRows(table,keys) {
    const indexes=keys.map(k=>table.index.get(k));
    const groups=new Map();
    for(let i=0;i<table.rows.length;i++) {
      const parts=indexes.map(k=>table.rows[i][k]);
      // JSON tuple encoding distinguishes delimiter characters inside a key.
      const id=JSON.stringify(parts);
      let group=groups.get(id);
      if(!group) {
        group={key:parts,blank:parts.some(v=>!v.trim()),positions:[]};
        groups.set(id,group);
      }
      group.positions.push(i+2);
    }
    return groups;
  }

  // Suggestions are bounded and approximate. Only compare() makes decisions,
  // and it always indexes both complete tables.
  function suggest(a,b) {
    const idLike=name=>/^(id|key|sku|uuid|code|编号|编码|工号|序号|主键)$|(?:[ _-](?:id|key|code)|编号|编码)$/i.test(name.trim());
    const cols=shared(a,b).sort((x,y)=>Number(idLike(y))-Number(idLike(x))).slice(0,24);
    if (!cols.length) return [];
    const sample=t=>({index:t.index,rows:t.rows.slice(0,1200)});
    const left=sample(a),right=sample(b);
    const ranked=[];
    function assess(keys) {
      const x=indexRows(left,keys), y=indexRows(right,keys);
      let usable=0, overlap=0;
      for(const [key,group] of x) {
        if (group.blank || group.positions.length!==1) continue;
        usable++;
        if (y.get(key)?.positions.length===1) overlap++;
      }
      for(const group of y.values()) if(!group.blank && group.positions.length===1) usable++;
      const sum=left.rows.length+right.rows.length;
      const score=(usable+overlap*3)/Math.max(1,sum) + (keys.some(idLike)?0.12:0) - keys.length*0.04;
      return {keys,score,overlap,usable,sampled:sum<a.rows.length+b.rows.length};
    }
    for(const col of cols) ranked.push(assess([col]));
    ranked.sort((x,y)=>y.score-x.score);
    const best=ranked.slice(0,6);
    if (best[0].usable<left.rows.length+right.rows.length) {
      for(let i=0;i<best.length;i++) for(let j=i+1;j<best.length;j++)
        ranked.push(assess([...best[i].keys,...best[j].keys]));
    }
    return ranked.sort((x,y)=>y.score-x.score).slice(0,3);
  }

  function compare(a,b,options) {
    const rules=readRecipe(options);
    const both=shared(a,b);
    const excluded=new Set([...rules.keys,...rules.ignore]);
    for(const key of excluded) if(!a.index.has(key)||!b.index.has(key)) throw new DataError("missing");
    const fields=both.filter(k=>!excluded.has(k));
    const added=b.header.filter(k=>!a.index.has(k));
    const removed=a.header.filter(k=>!b.index.has(k));
    const left=indexRows(a,rules.keys),right=indexRows(b,rules.keys);
    const rows=[], byColumn=fields.map(()=>0);
    const counts={before:a.rows.length,after:b.rows.length,same:0,changed:0,added:0,removed:0,
      unresolved:0,blockedBefore:0,blockedAfter:0,cells:0,columnsAdded:added.length,columnsRemoved:removed.length};
    const norm=rules.trim?v=>v.trim():v=>v;
    const fieldsA=fields.map(k=>a.index.get(k)),fieldsB=fields.map(k=>b.index.get(k));
    for(const id of new Set([...right.keys(),...left.keys()])) {
      const l=left.get(id),r=right.get(id),group=r||l;
      const before=l?.positions||[], after=r?.positions||[];
      let status, reason;
      const edits=[];
      if(group.blank || before.length>1 || after.length>1) {
        status="unresolved"; reason=group.blank?"blank":"duplicate";
        counts.blockedBefore+=before.length; counts.blockedAfter+=after.length;
      } else if (!l) status="added";
      else if (!r) status="removed";
      else {
        const rowA=a.rows[before[0]-2],rowB=b.rows[after[0]-2];
        for(let j=0;j<fields.length;j++) {
          const x=rowA[fieldsA[j]],y=rowB[fieldsB[j]];
          if(norm(x)!==norm(y)) {
            edits.push({field:j,before:x,after:y}); byColumn[j]++; counts.cells++;
          }
        }
        status=edits.length?"changed":"same";
      }
      counts[status]++;
      rows.push({key:group.key,before,after,status,reason,edits});
    }
    return {rules,columns:{fields,added,removed,byColumn},counts,rows};
  }
  // A structural case retains row assignments, component equality and edit
  // positions. It never copies an input string. Ignored or unchanged cell
  // contents do not influence the case, even at the level of value frequency.
  const caseCells=250000;
  function shape(before,after,result) {
    const {rules,columns,rows}=result;
    const names=new Map();
    const ids=cols=>cols.map(k=>{
      if(!names.has(k)) names.set(k,names.size+1);
      return names.get(k);
    });
    const beforeIDs=ids(before.header),afterIDs=ids(after.header);
    const fieldIDs=ids(columns.fields);
    const dicts=rules.keys.map(()=>new Map());
    const groups=rows.map(r=>{
      const keys=r.key.map((value,i)=>{
        const dict=dicts[i];
        if(!dict.has(value)) dict.set(value,(dict.size+1)*(value.trim()?1:-1));
        return dict.get(value);
      });
      return [keys,r.before,r.after,r.edits.map(edit=>fieldIDs[edit.field])];
    });
    return {format:"rowtrail-case/1",before:beforeIDs,after:afterIDs,keys:ids(rules.keys),
      ignore:ids(rules.ignore),trim:rules.trim,groups};
  }
  function caseName(n){return "c"+n;}
  function caseValue(n) {
    if(n>0)return "k"+n;
    // Distinct whitespace-only key parts must remain distinct and blank.
    // Encode their local ordinals as spaces and tabs, without using the input.
    return (-n).toString(2).slice(1).replaceAll("0"," ").replaceAll("1","\t");
  }
  function checkCase(ok){if(!ok)throw new DataError("invalidCase");}
  function integer(n,max){return Number.isSafeInteger(n)&&n>0&&n<=max;}
  function distinct(cols) {
    return Array.isArray(cols) && cols.length<=limits.columns &&
      cols.every(k=>integer(k,2*limits.columns)) && cols.length===new Set(cols).size;
  }
  function checkSize(before,after,left,right){
    if(before.length*(left+1)+after.length*(right+1)>caseCells)throw new DataError("caseSize");
  }
  function readCase(text) {
    checkCase(typeof text==="string");
    if(text.length>limits.bytes)throw new DataError("caseSize");
    let raw,compact;
    try{
      text=text.replace(/^\uFEFF/,"");
      raw=JSON.parse(text);
      compact=JSON.stringify(raw);
    }catch{throw new DataError("invalidCase");}
    // All valid tokens are ASCII and contain no spaces. This also rejects
    // duplicate object keys, escaped names and ambiguous number spellings.
    checkCase(compact===text.replace(/[ \t\n\r]/g,""));
    const fields=["format","before","after","keys","ignore","trim","groups"];
    checkCase(raw && raw.format==="rowtrail-case/1" && Object.keys(raw).length===fields.length &&
      fields.every(k=>Object.hasOwn(raw,k)));
    const {before,after,keys,ignore,trim,groups}=raw;
    checkCase(distinct(before) && distinct(after) && distinct(keys) && keys.length && distinct(ignore) &&
      distinct(keys.concat(ignore)) && typeof trim==="boolean" &&
      Array.isArray(groups) && groups.length<=2*limits.rows);
    const both=before.filter(c=>after.includes(c));
    checkCase(keys.concat(ignore).every(c=>both.includes(c)));
    const changes=new Set(both.filter(c=>!keys.includes(c)&&!ignore.includes(c)));
    const counts=[0,0];
    for(const group of groups){
      checkCase(Array.isArray(group)&&group.length===4);
      const [key,left,right,edits]=group;
      checkCase(Array.isArray(key)&&key.length===keys.length&&key.every(n=>typeof n==="number"&&integer(Math.abs(n),2*limits.rows)));
      for(const [i,positions] of [left,right].entries()){
        checkCase(Array.isArray(positions)&&positions.every(n=>integer(n,limits.rows+1)&&n>=2));
        counts[i]+=positions.length;
        checkCase(counts[i]<=limits.rows);
      }
      checkCase(left.length+right.length>0 && distinct(edits) && edits.every(n=>changes.has(n)));
      if(edits.length)checkCase(left.length===1 && right.length===1 && key.every(n=>n>0));
    }
    checkSize(before,after,...counts);
    function synthetic(header,side) {
      const slots=new Array(counts[side]);
      const target=keys.map(c=>header.indexOf(c));
      const colIndex=new Map(header.map((id,i)=>[id,i]));
      for(const group of groups){
        const values=group[0].map(caseValue);
        for(const record of group[side+1]){
          const i=record-2;
          checkCase(i<slots.length && slots[i]===undefined);
          const row=new Array(header.length).fill("v");
          target.forEach((col,j)=>row[col]=values[j]);
          if(side)for(const changed of group[3])row[colIndex.get(changed)]="w";
          slots[i]=row.join(",");
        }
      }
      return [header.map(caseName).join(","),...slots].join("\n")+"\n";
    }
    const csv=[synthetic(before,0),synthetic(after,1)];
    const tables=csv.map(body=>parse(body,"comma"));
    const rules=recipe(keys.map(caseName),ignore.map(caseName),trim);
    const result=compare(...tables,rules);
    // Reject inconsistent ordering, malformed groups, invalid aliases and
    // any document that fails to reproduce itself through the real engine.
    const rebuilt=shape(...tables,result);
    for(const field of fields)checkCase(JSON.stringify(rebuilt[field])===JSON.stringify(raw[field]));
    return {csv,tables,rules,result};
  }
  function prepareCase(before,after,result) {
    checkSize(before.header,after.header,before.rows.length,after.rows.length);
    const text=JSON.stringify(shape(before,after,result));
    const replay=readCase(text), copy=replay.result;
    checkCase(JSON.stringify(copy.counts)===JSON.stringify(result.counts) &&
      JSON.stringify(copy.columns.byColumn)===JSON.stringify(result.columns.byColumn) &&
      copy.rows.length===result.rows.length &&
      copy.rows.every((row,i)=>row.status===result.rows[i].status && row.reason===result.rows[i].reason));
    return {text,replay};
  }
  function writeCase(before,after,result) {
    return prepareCase(before,after,result).text;
  }

  function summary(result) {
    // No filenames, column names, keys, or cell contents.
    const c=result.counts;
    return {format:"rowtrail-counts/1",before:c.before,after:c.after,same:c.same,changed:c.changed,
      added:c.added,removed:c.removed,changedCells:c.cells,addedColumns:c.columnsAdded,
      removedColumns:c.columnsRemoved,unresolvedGroups:c.unresolved,
      unresolvedBefore:c.blockedBefore,unresolvedAfter:c.blockedAfter};
  }
  function different(result) {
    const c=result.counts;
    return !!(c.added || c.removed || c.changed || c.unresolved || c.columnsAdded || c.columnsRemoved);
  }
  function detail(result) {
    const {rules,columns,counts,rows}=result;
    return {format:"rowtrail-diff/1",rules,columns,counts,rows:rows.filter(r=>r.status!=="same")};
  }
  function markdown(result) {
    const c=result.counts;
    return ["## RowTrail comparison","",
      "| Before | After | Same | Changed | Added | Removed |",
      "| ---: | ---: | ---: | ---: | ---: | ---: |",
      "| "+[c.before,c.after,c.same,c.changed,c.added,c.removed].join(" | ")+" |","",
      c.cells+" changed cells across shared fields. "+c.columnsAdded+" columns added, "+c.columnsRemoved+" removed.",
      c.unresolved+" unresolved key groups ("+c.blockedBefore+" before, "+c.blockedAfter+" after).",
      "Matching excludes unresolved records. Structural changes are counted separately.",""].join("\n");
  }
  return Object.freeze({limits,separators,DataError,parse,makeTable,decode,shared,suggest,recipe,readRecipe,
    compare,summary,detail,different,markdown,prepareCase,writeCase,readCase});
})();
if (typeof module!=="undefined" && module.exports) module.exports=RowTrail;
