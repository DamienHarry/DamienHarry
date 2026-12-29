/* Read rectangular data from transitional SpreadsheetML, without evaluating formulas. MIT. */
"use strict";
const SheetBook = (() => {
  const server=typeof module!=="undefined" && module.exports;
  const Parser=server?require("../vendor/xml.js"):SheetXML;
  const zip=server?require("./archive.js"):SheetArchive;
  const rt=server?require("./core.js"):RowTrail;
  const MB=1024*1024;
  const ns="http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel="http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg="http://schemas.openxmlformats.org/package/2006/";
  const help={
    book:["Use an unencrypted .xlsx workbook with ordinary visible worksheets.","请选择未加密、带有普通可见工作表的 .xlsx 文件。"],
    format:["Unsupported, damaged or oversized XLSX data. Try a UTF-8 CSV export.","工作簿内容不受支持、已损坏或过大。请尝试导出 UTF-8 CSV。"],
    select:["Choose a visible worksheet by its exact name.","请选择可见的工作表，名称须完全一致。"],
    date:["This workbook uses the 1904 date system. Export dates as text before comparison.","本工作簿使用 1904 日期系统，请将日期按文本导出后再对比。"],
    layout:["Use one rectangular table starting at A1. Avoid merged cells and extra values beyond the headers.","请使用从 A1 开始的单张矩形表格，取消合并单元格，清除表头之外的多余数据。"],
    formula:["Formulas found. Recalculate and save the workbook, then explicitly allow cached results, or paste values.","表中有公式。请重新计算并保存，再明确允许读取缓存结果，或直接粘贴数值。"],
    cache:["A formula has no stored result. Recalculate and save it, or paste values.","存在未缓存结果的公式，请重新计算并保存，或直接粘贴数值。"],
    escape:["Ambiguous _xHHHH_ text. Choose literal or decode for printable escapes.","发现含义不明确的 _xHHHH_ 文本。请选择保留字面值或解码为字符。"],
    cell:["An Excel error or unsupported cell is present. Check the sheet or paste a values-only range.","存在 Excel 错误或不支持的单元格。请核对工作表，或仅粘贴所需区域的值。"],
    size:["This sheet exceeds the import limits. Export a smaller selection as CSV.","工作表超出导入限制。请选择较小的区域导出为 CSV。"]
  };
  class BookError extends Error {
    constructor(code) {super(help[code][0]);this.code=code;}
    local(zh) {return help[this.code][Number(zh)];}
  }
  function need(ok,code="format") { if(!ok)throw new BookError(code); }
  async function guarded(read) {
    try { return await read(); }
    catch(e) {
      if(e instanceof BookError || e instanceof rt.DataError)throw e;
      throw new BookError("format");
    }
  }
  const get=(tag,key)=>tag.attributes[key]?.value;
  const parseFlag=value=>{
    need(value==null || /^(?:0|1|false|true)$/.test(value));
    return value==="1" || value==="true";
  };
  const whole=s=>{
    need(typeof s==="string" && /^\d{1,9}$/.test(s));
    return Number(s);
  };

  // The input is bounded before parsing. Unsupported encodings, DTDs and
  // processing instructions are refused. The application has no XML resolver.
  function walk(text,root,space,handlers) {
    const parser=new Parser({xmlns:true,position:false});
    const levels=[];
    let count=0;
    parser.on("doctype",()=>need(false));
    parser.on("processinginstruction",()=>need(false));
    parser.on("xmldecl",d=>need(!d.encoding || /^utf-?8$/i.test(d.encoding)));
    parser.on("opentag",tag=>{
      need(levels.length<48 && ++count<=1250000 && Object.keys(tag.attributes).length<=128,"size");
      if(!levels.length)need(tag.uri===space && tag.local===root);
      const local=tag.uri===space?tag.local:"?";
      const path=levels.length?levels[levels.length-1]+"/"+local:local;
      levels.push(path);
      if(handlers.start)handlers.start(path,tag);
    });
    parser.on("closetag",()=>{
      const path=levels.pop();
      if(handlers.end)handlers.end(path);
    });
    if(handlers.text){
      const read=t=>handlers.text(levels.at(-1),t);
      parser.on("text",read);
      parser.on("cdata",read);
    }
    parser.write(text).close();
  }

  function relationships(xml,folder) {
    const map=new Map();
    walk(xml,"Relationships",pkg+"relationships",{start(path,t){
      if(path!=="Relationships/Relationship")return;
      const id=get(t,"Id"),type=get(t,"Type"),target=get(t,"Target");
      need(id && !map.has(id) && type && target);
      const local=!get(t,"TargetMode")||get(t,"TargetMode")==="Internal";
      // Only simple package-internal member names are eligible for reading.
      const member=local && /^\/?[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*\.xml$/.test(target) &&
        !target.split("/").some(s=>s===".."||s===".") ?
        (target[0]==="/"?target.slice(1):folder+target):null;
      map.set(id,{type,member});
    }});
    return map;
  }

  // Excel encodes some characters as _xHHHH_. Decode exactly once so that
  // _x005F_x0041_ remains the literal text _x0041_.
  function value(s,policy){
    need(s.length<=262144,"size");
    const v=s.replace(/_x([0-9a-fA-F]{4})_/g,(token,hex,i)=>{
      const n=parseInt(hex,16);
      if(n===0x5f && /^x[0-9a-fA-F]{4}_$/.test(s.slice(i+7,i+13)))return "_";
      // Some writers store a printable identifier like _x1234_ verbatim.
      // There is no way to distinguish that from the encoded character here.
      if(n>=32){
        need(policy==="literal" || policy==="decode","escape");
        if(policy==="literal")return token;
      }
      return String.fromCharCode(n);
    }).replace(/\r\n?/g,"\n");
    need(!v.includes("\0") && !/[\uD800-\uDFFF]/u.test(v),"cell");
    return v;
  }
  function strings(xml) {
    const list=[];
    let text="";
    walk(xml,"sst",ns,{
      start(path){if(path==="sst/si")text="";},
      text(path,s){if(path==="sst/si/t"||path==="sst/si/r/t")text+=s;},
      end(path){
        if(path==="sst/si"){
          need(list.length<300000,"size");
          list.push(text);
        }
      }
    });
    return list;
  }

  function decode(cell,dict,options) {
    const {type,raw,inline,hasValue,hasInline,formula}=cell;
    if(formula){
      need(options.cached===true,"formula");
      need(hasValue && (raw!==""||type==="str"),"cache");
    }
    if(type==="e")throw new BookError("cell");
    if(type==="inlineStr"){
      need(!hasValue && !formula,"cell");
      return value(inline,options.escapes);
    }
    need(!hasInline,"cell");
    if(type==="str")return value(raw,options.escapes);
    if(type==="s"){
      const index=whole(raw);
      need(index<dict.length,"cell");
      return value(dict[index],options.escapes);
    }
    if(type==="b"){
      need(raw==="0"||raw==="1"||raw==="true"||raw==="false","cell");
      return parseFlag(raw)?"TRUE":"FALSE";
    }
    if(type==="d")return value(raw,options.escapes);
    need(type==="n" && (!raw || /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)),"cell");
    return raw;
  }

  function grid(xml,dict,options) {
    const data="worksheet/sheetData",r=data+"/row",c=r+"/c";
    const rows=[];
    let header,cell,row,rowNo=0,column=0,used=0,formulaCount=0,hidden=false,found=false;
    const limits=rt.limits;
    walk(xml,"worksheet",ns,{
      start(path,t) {
        if(path===data){need(!found,"layout");found=true;}
        if(path==="worksheet/mergeCells/mergeCell")need(false,"layout");
        if(path==="worksheet/cols/col" && parseFlag(get(t,"hidden")))hidden=true;
        if(path.startsWith(data+"/") && path!==r && !path.startsWith(r+"/"))need(false,"layout");
        if(path.startsWith(r+"/") && path!==c && !path.startsWith(c+"/"))need(false,"layout");
        if(path.startsWith(c+"/") && ![c+"/v",c+"/f",c+"/is"].includes(path) && !path.startsWith(c+"/is/"))need(false,"cell");
        if(path===r){
          const n=whole(get(t,"r")??String(rowNo+1));
          need(n>rowNo && (rowNo!==0 || n===1),"layout");
          need(n<=limits.rows+1 && (!header || n*header.length<=limits.cells),"size");
          rowNo=n;
          row=[];
          column=0;
          if(parseFlag(get(t,"hidden")))hidden=true;
        } else if(path===c) {
          const ref=get(t,"r");
          if(ref!==undefined){
            const m=/^([A-Z]{1,3})([1-9]\d{0,6})$/.exec(ref);
            need(m && +m[2]===rowNo,"layout");
            let n=0;
            for(const ch of m[1])n=n*26+ch.charCodeAt(0)-64;
            need(n>column,"layout");
            column=n;
          } else column++;
          need(column<=limits.columns,"size");
          cell={type:get(t,"t")??"n",raw:"",inline:"",formula:false,hasInline:false,hasValue:false};
        } else if(path===c+"/f"){
          need(!cell.formula,"cell");
          cell.formula=true;formulaCount++;
        } else if(path===c+"/v"){
          need(!cell.hasValue,"cell");cell.hasValue=true;
        } else if(path===c+"/is"){
          need(!cell.hasInline,"cell");cell.hasInline=true;
        }
        if(path.startsWith(data+"/") && path.includes("/?"))need(false,"cell");
      },
      text(path,s){
        if(path===c+"/v")cell.raw+=s;
        if(path===c+"/is/t"||path===c+"/is/r/t")cell.inline+=s;
      },
      end(path){
        if(path===c){
          const text=decode(cell,dict,options);
          used+=text.length;
          need(used<=limits.bytes,"size");
          if(text!=="")row[column-1]=text;
          cell=null;
        }
        if(path!==r)return;
        if(rowNo===1){
          need(row.length>0,"layout");
          header=Array.from(row,v=>v??"");
        } else if(row.length) {
          need(row.length<=header.length,"layout");
          // Keep the source row numbers, including gaps between populated rows.
          while(rows.length<rowNo-2)rows.push(Array(header.length).fill(""));
          rows.push(Array.from({length:header.length},(_,i)=>row[i]??""));
        }
      }
    });
    need(found && header,"layout");
    const table=rt.makeTable(header,rows,"xlsx");
    return {table,formulaCount,hidden};
  }

  function open(bytes){
    return guarded(async()=>{
      const archive=zip.open(bytes);
      const main="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml";
      let ordinary=false;
      walk(await archive.xml("[Content_Types].xml",MB),"Types",pkg+"content-types",{start(path,t){
        if(path==="Types/Override" && get(t,"PartName")==="/xl/workbook.xml"){
          need(!ordinary && get(t,"ContentType")===main,"book");
          ordinary=true;
        }
      }});
      need(ordinary && !archive.has("xl/vbaProject.bin"),"book");
      const root=relationships(await archive.xml("_rels/.rels",MB),"");
      const documents=[...root.values()].filter(e=>e.type===rel+"/officeDocument");
      need(documents.length===1 && documents[0].member==="xl/workbook.xml","book");
      const links=relationships(await archive.xml("xl/_rels/workbook.xml.rels",MB),"xl/");
      const paths=new Map(),names=new Set();
      let hiddenSheets=0;
      walk(await archive.xml("xl/workbook.xml",2*MB),"workbook",ns,{start(path,t){
        if(path==="workbook/workbookPr")need(!parseFlag(get(t,"date1904")),"date");
        if(path!=="workbook/sheets/sheet")return;
        const name=value(get(t,"name")||"","decode");
        need(name && name.length<=128 && !names.has(name.toLowerCase()),"book");
        names.add(name.toLowerCase());
        const state=get(t,"state")??"visible";
        need(["visible","hidden","veryHidden"].includes(state),"book");
        if(state!=="visible"){hiddenSheets++;return;}
        const id=Object.values(t.attributes).find(a=>a.uri===rel && a.local==="id")?.value;
        const entry=links.get(id);
        need(entry,"book");
        if(entry.type===rel+"/chartsheet")return;
        need(entry.type===rel+"/worksheet" && entry.member && entry.member.startsWith("xl/worksheets/") &&
          archive.has(entry.member),"book");
        paths.set(name,entry.member);
      }});
      need(paths.size && new Set(paths.values()).size===paths.size,"book");
      const stringFiles=[...links.values()].filter(e=>e.type===rel+"/sharedStrings");
      need(stringFiles.length<=1 && (!stringFiles.length || stringFiles[0].member?.startsWith("xl/")),"book");
      let dict;
      const sheets=Object.freeze([...paths.keys()]);
      function read(name,options={}){
        return guarded(async()=>{
          if(name===undefined && sheets.length===1)name=sheets[0];
          need(paths.has(name),"select");
          if(!dict)dict=stringFiles.length?
            archive.xml(stringFiles[0].member,12*MB).then(strings):Promise.resolve([]);
          const values=await dict;
          const result=grid(await archive.xml(paths.get(name),24*MB),values,options);
          return {...result,sheet:name};
        });
      }
      return Object.freeze({sheets,hiddenSheets,read});
    });
  }
  return Object.freeze({open,BookError});
})();
if(typeof module!=="undefined" && module.exports)module.exports=SheetBook;
