/* Stage all three inputs before replacing the last valid review. */
"use strict";
function mergeInput(api){
  const {tr,makeButton,selectOf,openDialog,replace,display,error}=api;
  const sides=()=>[tr("Base","原表"),"A","B"];
  const accept=".csv,.tsv,.txt,.xlsx";
  const message=(side,e)=>sides()[side]+" · "+error(e);

  function open(files=[]){
    const panel=openDialog(t("mergeImport"),true);
    const wrap=el("div","m-inputPanel");
    const top=el("div","bar");
    const pick=el("input");pick.id="mergeFiles";pick.type="file";pick.accept=accept;pick.multiple=true;pick.hidden=true;
    top.append(makeButton("mergeChoose",tr("Select files","选择文件"),"",()=>pick.click()),pick,
      el("span","small",tr("CSV, TSV, XLSX · 12 MiB each","CSV、TSV、XLSX · 每份不超过 12 MiB")));
    const prompt=el("p",null,tr("Pick three files in Base, A, B order, or one workbook with three tabs. Check the order below.",
      "按原表、A、B 的顺序选择三份文件，或选择含三张工作表的工作簿。请在下方核对顺序。"));
    const grid=el("div","m-inputs"),entries=[null,null,null],panels=[];
    const note=el("p","storedHint",tr(
      "Use values only. Hidden rows or columns and formulas block a merge. Hidden tabs are skipped. Dates may be serial numbers.",
      "只读取存储值。所选表含公式或隐藏行列时拒绝合并，跳过隐藏工作表。日期可能是序列号。"));
    const options=el("div","flex");
    const separator=selectOf("mergeSeparator",t("delimiter"),[["auto",t("auto")],["comma","CSV (,)"],
      ["tab","TSV (⇥)"],["semicolon","CSV (;)"],["pipe","PSV (|)"]],"auto",()=>warn());
    const escapes=selectOf("mergeEscapes",t("codes"),[["",tr("Ask on ambiguity","有歧义时暂停")],
      ["literal",t("literal")],["decode",t("decode")]],"",()=>warn());
    const escapeLabel=el("label","flex small","_xHHHH_");
    escapeLabel.append(escapes);
    const sepLabel=el("label","flex small",t("delimiter"));sepLabel.append(separator);
    options.append(sepLabel,escapeLabel);
    const progress=el("p","small");
    progress.setAttribute("role","status");
    wrap.append(prompt,top,grid,note,options,progress);
    panel.append(wrap);
    let busy=false;
    const alive=()=>wrap.isConnected&&$("modal").open;
    function sync(){
      const hasBook=entries.some(x=>x?.book);
      note.hidden=escapeLabel.hidden=!hasBook;
      sepLabel.hidden=entries.every(x=>x?.book);
      next.disabled=busy||entries.some(x=>!x);
    }
    function lock(value){
      busy=value;
      progress.textContent=value?t("reading"):"";
      for(const control of wrap.querySelectorAll("button,select,input,textarea"))control.disabled=value;
      sync();
    }
    function render(i,editing=false){
      const box=panels[i],source=entries[i],label=sides()[i];
      const controls=el("div","flex");
      const file=el("input");file.id="mergeFile"+i;file.type="file";file.accept=accept;file.hidden=true;
      file.onchange=()=>{const list=[...file.files];file.value="";if(list.length)read(list,i);};
      const browse=makeButton("mergeBrowse"+i,t("open"),"",()=>file.click());
      const paste=makeButton("mergePaste"+i,t("paste"),"link",()=>{
        entries[i]={pasted:"",name:t("pasted")};render(i,true);sync();warn();$("mergeText"+i).focus();
      });
      aria(browse,t("open")+" · "+label);aria(paste,t("paste")+" · "+label);
      controls.append(browse,paste,file);
      const name=el("b",null,source?display(source.name,85):tr("No file","未选择"));
      box.replaceChildren(el("span","m-inputLabel",label),name,controls);
      if(source?.book){
        const tab=selectOf("mergeSheet"+i,t("tabs")+" · "+label,source.book.sheets.map(name=>[name,name]),
          source.sheet,v=>{source.sheet=v;warn();});
        box.append(tab);
      }else if(editing||source?.pasted!==undefined){
        const area=el("textarea");
        area.spellcheck=false;area.id="mergeText"+i;
        area.autocomplete="off";area.placeholder=t("pasteHelp");area.value=source.pasted;
        aria(area,t("paste")+" · "+label);
        area.oninput=()=>{source.pasted=area.value;warn();};
        box.append(area);
      }
      if(source){
        box.append(makeButton("mergeRemove"+i,t("clear"),"link",()=>{
          entries[i]=null;render(i);sync();warn();$("mergeBrowse"+i).focus();
        }));
      }
    }
    for(const i of [0,1,2]){
      const box=el("div","m-input");panels.push(box);grid.append(box);render(i);
      box.ondragover=e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault();};
      box.ondrop=e=>{
        if(!e.dataTransfer.files.length)return;
        e.preventDefault();e.stopPropagation();
        const dropped=[...e.dataTransfer.files];read(dropped,dropped.length===1?i:null);
      };
    }
    async function read(list,side=null){
      if(busy||!list.length||!alive())return;
      warn();
      if(list.length>3){warn(tr("Choose at most three tables.","最多选择三份表。"));return;}
      lock(true);
      let at=side??0;
      const incoming=side===null?[null,null,null]:entries.slice();
      try{
        for(const [j,file] of list.entries()){
          at=side??j;
          if(file.size>rt.limits.bytes)throw new rt.DataError("large");
          const bytes=new Uint8Array(await file.arrayBuffer());
          if(!alive())return;
          if(/\.xlsx$/i.test(file.name)||bytes[0]===80&&bytes[1]===75&&bytes[2]===3&&bytes[3]===4){
            const book=await SheetBook.open(bytes);
            if(!alive())return;
            if(side===null&&list.length===1&&book.sheets.length>=3){
              for(let k=0;k<3;k++)incoming[k]={name:file.name,book,sheet:book.sheets[k]};
            }else incoming[at]={name:file.name,book,sheet:book.sheets[0]};
          }else incoming[at]={name:file.name,text:rt.decode(bytes)};
        }
        for(const i of [0,1,2]){
          if(entries[i]!==incoming[i]){entries[i]=incoming[i];render(i);}
        }
      }catch(e){
        if(!alive())return;
        for(const i of [0,1,2])if(side===null||i===side){entries[i]=null;render(i);}
        warn(message(at,e));
      }finally{if(alive())lock(false);}
    }
    async function load(){
      if(busy||entries.some(x=>!x))return;
      const tables=[],names=[];
      let i=0;
      lock(true);warn();
      try{
        for(const entry of entries){
          if(entry.book){
            if(entries.some((x,j)=>j<i&&x.book===entry.book&&x.sheet===entry.sheet)){
              warn(tr("Select different tabs within the shared workbook.","同一个工作簿内请选三张不同的表。"));return;
            }
            tables.push(await MergeFiles.sheet(entry.book,entry.sheet,escapes.value||undefined));
            if(!alive())return;
            names.push(entry.name+" / "+entry.sheet);
          }else{
            const text=entry.text??entry.pasted;
            if(text.length>rt.limits.bytes||new TextEncoder().encode(text).length>rt.limits.bytes)
              throw new rt.DataError("large");
            tables.push(rt.parse(text,separator.value));names.push(entry.name);
          }
          i++;
        }
        if(tables.slice(1).some(t=>t.header.length!==tables[0].header.length||tables[0].header.some(h=>!t.index.has(h)))){
          warn(new RowMerge.MergeError("schema").local(zh));return;
        }
        const stored=entries.some(x=>x.book);
        rules({tables,names,stored},()=>{
          const panel=openDialog(t("mergeImport"),true);
          panel.append(wrap,end);lock(false);
        });
      }catch(e){if(alive())warn(message(i,e));}
      finally{if(alive())lock(false);}
    }
    const end=el("div","flex end");
    const next=makeButton("mergeNext",tr("Choose columns","选择列"),"primary",load);
    end.append(button(t("cancel"),"link",()=>$("modal").close()),next);
    panel.append(end);sync();
    pick.onchange=()=>{const list=[...pick.files];pick.value="";read(list);};
    wrap.ondrop=e=>{e.preventDefault();e.stopPropagation();read([...e.dataTransfer.files]);};
    if(files.length)read(files);
  }

  function rules(source,back){
    const {tables,names,stored,tag,m}=source;
    const panel=openDialog(t("rules"),true),wrap=el("div","m-rules");
    const fields=tables[0].header;
    const suggestion=fields.find(h=>/^(?:id|key|booking|sku|编号|主键)$/i.test(h));
    const summary=el("div","m-inSummary");
    for(const [i,name] of names.entries())summary.append(el("div",null,
      sides()[i]+" · "+display(name,60)+" · "+fmt(tables[i].rows.length)));
    wrap.append(summary,el("p",null,tr(
      "Select a stable key in all three versions. Optionally choose columns that must form one unique combination, like room + hour.",
      "选择三份表中稳定的主键。也可以再指定一组列，要求组合起来不能重复，例如房间和时段。")));
    const list=el("div","m-fieldList");
    const controls=[];
    fields.forEach((name,i)=>{
      const row=el("label","bar");
      const role=m?.keys.includes(name)?"key":m?.unique.includes(name)?"unique":
        !m&&suggestion===name?"key":"value";
      const control=selectOf("mergeRole"+i,name,[["value",tr("Ordinary value","普通值")],
        ["key",t("key")],["unique",tr("Unique together","唯一组合")]],role,()=>warn());
      controls.push(control);
      row.append(el("span",null,display(name,270)),control);list.append(row);
    });
    wrap.append(list,el("p","small"));
    wrap.lastChild.textContent=m?tr("Applying rules again resets all pins.","重新应用规则会清除全部指定选择。"):
      suggestion?tr("Check the suggested key. Each key and unique combination must be nonblank and unique in each input.",
      "请核对建议主键。主键和唯一组合在各表中都须非空且不重复。"):
      tr("Each key and each constrained combination must be nonblank and unique in its own table.",
      "每张表中的主键和唯一组合都必须非空且不重复。");
    const end=el("div","bar");
    const replay=el("input");replay.type="file";replay.accept=".json,application/json";replay.hidden=true;replay.id="mergeReplayFile";
    const reload=makeButton("mergeReplay",tr("Load decisions","复用决定"),"link",()=>replay.click());
    const go=makeButton("mergeApply",tr("Review merge","开始复核"),"primary",()=>{
      const pick=value=>fields.filter((_,i)=>controls[i].value===value);
      try{
        const model=RowMerge.prepare(tables,pick("key"),pick("unique"));
        replace({tables,names,stored,tag,m:model,p:RowMerge.analyze(model)});
      }catch(e){warn(error(e));}
    });
    const actions=el("div","flex");
    const cancel=button(back?tr("Back","返回"):t("cancel"),"",back||(()=>$("modal").close()));
    actions.append(cancel,go);end.append(reload,replay,actions);
    wrap.append(end);
    panel.append(wrap);
    replay.onchange=async()=>{
      const f=replay.files[0];replay.value="";
      if(!f)return;
      const alive=()=>wrap.isConnected&&$("modal").open;
      go.disabled=reload.disabled=cancel.disabled=true;
      warn(t("reading"));
      try{
        if(f.size>4*1024*1024)throw new RowMerge.MergeError("stale");
        const text=rt.decode(new Uint8Array(await f.arrayBuffer()));
        if(!alive())return;
        const result=await MergeFiles.replay(tables,text);
        if(alive())replace({tables,names,stored,tag,...result,replayed:true});
      }catch(e){if(alive())warn(error(e));}
      finally{if(alive())go.disabled=reload.disabled=cancel.disabled=false;}
    };
  }
  return {open,rules};
}
