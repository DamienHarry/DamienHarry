/* Inspection and explicit export. All cell values use textContent. */
"use strict";
function mergeDialogs(api){
  const {tr,display,short,label,field,key,state,edit,unit,item,action,selected,held,lockText,error,
    openDialog,makeButton,selectOf,loadSample,change,tagName}=api;
  const merge=RowMerge;
  const excel="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  function examples(){
    const panel=openDialog(t("examples"));
    const descriptions={
      merge:tr("Zero cell disputes, one double booking. Compare two moves for Pine at 14:00.",
               "同一格没有分歧，合并后却重复预约。比较两场争用 Pine 14 点的方案。"),
      tie:tr("Shorten one release chain. Either booking can get 14:00 at the same cost.",
             "缩短一条调时链。两场中任选一场占用 14 点，暂缓数都相同。"),
      desks:tr("Compare a deletion with an edit, two new records with the same ID and an agreed change.",
               "核对删除与修改的分歧、同一编号的两条新增记录，以及双方相同的改动。")
    };
    for(const [tag,text] of Object.entries(descriptions)){
      const b=choice(tagName(tag),text,()=>loadSample(tag));
      b.id="mergeSample-"+tag;panel.append(b);
    }
    panel.append(makeButton("mergeSampleBook",tr("Download studio.xlsx","下载 studio.xlsx"),"link",()=>{
      const data=Uint8Array.from(atob(fixtures.studio),v=>v.charCodeAt(0));save("studio.xlsx",data,excel);
    }));
  }
  function guide(){
    const panel=openDialog(t("help"));
    const steps=[
      [tr("1. Bring the same columns","1. 使用相同的列"),
       tr("Load an original and two revisions. Column and row order may differ. Select a stable row key, then an optional combination such as room + hour that cannot repeat. Matching uses exact text.",
       "载入一份原表和两个版本，允许调换行、列顺序。选择稳定的主键，还可设置不能重复的组合，例如房间和时段。按原文精确匹配。")],
      [tr("2. Check both kinds of conflict","2. 区分两类冲突"),
       tr("Different requests for one field are a dispute. A duplicate can appear even without a dispute. A move covers the whole unique combination. An insertion, deletion or edit against a deletion uses an entire observed row.",
       "同一字段上出现不同请求属于直接分歧。即使没有直接分歧，合并后仍可能出现重复。唯一组合视为整体，新增、删除、删除与修改相遇时以整行为单位。")],
      [tr("3. Try the other choice","3. 先试算，再指定"),
       tr("The plan minimizes distinct edits put on hold. Shared requests count once. Choose What if? to see the cost of reversing a decision. A pin overrides the default. All other pins stay. Clear pins to recover the original optimum.",
       "让暂缓的不同改动尽量少，双方相同的请求只算一次。点击「试算」看反过来选的代价。指定一项时其余指定保持不变，解除全部指定后恢复初始最优方案。")],
      [tr("4. Review before exporting","4. 导出前复核"),
       tr("Counts omit values. Numerical proofs disclose the assignment structure. Decisions store field names and input digests. Never post these publicly without review. Limits are 12 MiB per input, 50,000 distinct keys and 100,000 edits.",
       "计数不含原文。数值证明仍会暴露分配关系，决定文件包含列名和输入摘要。公开分享前请检查。每份输入限 12 MiB，合计最多 5 万个不同主键、10 万项改动。")]
    ];
    for(const [title,text] of steps)panel.append(el("h3",null,title),el("p",null,text));
  }
  function scrollTable(table,name){
    const box=el("div","m-table");
    box.tabIndex=0;box.setAttribute("role","region");box.setAttribute("aria-label",name);
    box.append(table);
    return box;
  }
  function headers(table,labels){
    const row=table.createTHead().insertRow();
    for(const v of labels){
      const th=el("th",null,v);th.scope="col";row.append(th);
    }
    return table.createTBody();
  }
  function detail(id){
    const {m,p}=state(),u=unit(id),o=edit(id),it=item(id),ok=p.status==="optimal";
    const panel=openDialog("#"+id+" · "+key(id)+" · "+short(field(u),100),true);
    const version=label(o.by);
    const current=selected(id);
    const request=el("div","m-request",version+" · "+display(u.original,200)+" → "+display(o.value,200));
    panel.append(request);
    if(ok){
      const flip=current?"hold":"keep";
      const box=el("div","m-what");
      box.id="mergeDelta";
      const hint=tr("This replaces only the pin on #"+id+". Other pins stay.",
        "只改变第 "+id+" 项的指定状态，其他指定保持不变。");
      try{
        const alternative=merge.change(m,p,id,flip);
        const heading=current?tr("If you hold this edit","如果暂缓这项改动"):tr("If you keep this edit","如果保留这项改动");
        box.append(el("h3",null,heading));
        if(alternative.status==="optimal"){
          const delta=merge.difference(p,alternative);
          const cost=delta.extra===0?tr("Same minimum","最少暂缓数不变"):
            (delta.extra>0?"+":"")+delta.extra;
          box.append(el("strong",null,held(p.held)+" → "+held(alternative.held)+"  ("+cost+")"));
          const show=(name,ids)=>{
            const text=ids.slice(0,16).map(i=>"#"+i+" "+key(i)).join(" · ")+(ids.length>16?" …":"");
            box.append(el("div",null,name+" "+fmt(ids.length)+(text?"  /  "+text:"")));
          };
          show(tr("Newly accepted","转为采纳"),delta.gained);
          show(tr("Newly held","转为暂缓"),delta.lost);
          box.append(el("p",null,tr("These two plans are one possible comparison. ","这是两份具体方案的差异。")+hint));
        }else{
          box.append(el("strong",null,tr("Incompatible with the current pins.","与当前指定互不相容。")),
            shortage(m,alternative),el("p",null,hint));
        }
      }catch(e){box.append(el("p",null,error(e)));}
      panel.append(box);
    }
    const grid=el("table","m-detailGrid");
    const name=tr("Original records","原始记录");
    const rowLabels=[tr("Base","原表"),"A","B"].map((v,i)=>v+" · "+(it.records[i]??"—"));
    const result=ok?merge.resolvedRow(m,p,it):null;
    const body=headers(grid,[t("field"),...rowLabels,...(ok?[tr("Merged","合并结果")]:[])]);
    const columns=ok?[...it.values,result]:it.values;
    for(const [j,k] of m.header.entries()){
      const row=body.insertRow();
      const th=el("th",null,k);th.scope="row";row.append(th);
      if(u.kind==="row"||u.kind==="cell"&&u.column===j||u.kind==="slot"&&m.resource.includes(j))row.className="m-highlight";
      for(const v of columns)row.append(cellValue(v?.[j]));
    }
    panel.append(el("p","small",tr("Numbers include the header. A dash means this row is absent.",
      "记录号从表头计起。横线表示没有这条记录。")),scrollTable(grid,name));
    const controls=el("div","flex end");
    for(const a of ["auto","hold","keep"]){
      const lock=makeButton("mergeUse-"+a,lockText(a),a==="keep"?"primary":"",
        ()=>change(id,a,"mergeChoice"+id));
      lock.disabled=action(id)===a;controls.append(lock);
    }
    panel.append(controls);
  }
  function shortage(m,p){
    const a=p.shortage.units.length,b=p.shortage.slots.length;
    const keys=p.shortage.units.slice(0,16).map(i=>display(m.items[m.units[i].row].key)).join(" · ");
    const slots=p.shortage.slots.slice(0,16).map(i=>display(m.slots[i])).join(" / ");
    const message=b?tr("These "+fmt(a)+" decisions have only "+fmt(b)+" distinct targets.",
      "这 "+fmt(a)+" 组选择只能使用 "+fmt(b)+" 个不同的位置。"):
      tr("This decision is forced to take two incompatible options.","同一组选择被要求同时采纳两个互不相容的选项。");
    const group=el("div","m-why");
    group.append(el("p",null,message),el("div",null,keys+(a>16?" …":"")));
    if(slots)group.append(el("div",null,slots+(b>16?" …":"")));
    return group;
  }
  function blocked(){
    const {m,p}=state(),panel=openDialog(tr("Why these pins conflict","为什么指定条件有冲突"));
    panel.append(shortage(m,p),el("p",null,tr("Release a pin and check again.",
      "可以解除指定后重新检查。")));
    const included=new Set(p.shortage.units);
    const candidates=[...p.locks.keep,...p.locks.hold].filter(id=>included.has(edit(id).unit));
    for(const id of candidates.slice(0,25)){
      const b=choice(tr("Unpin #","解除指定 #")+id+" · "+key(id),lockText(action(id))+" · "+display(edit(id).value),
        ()=>change(id,"auto","mergeSummary"));
      b.id="mergeRelease"+id;panel.append(b);
    }
    if(candidates.length>25)panel.append(el("p",null,tr("Showing the first 25 pins.","仅列出前 25 个指定项。")));
  }
  function browse(title,options){
    const panel=openDialog(title,true);
    const top=el("div","bar m-tableTop"),content=el("div","m-tableData");
    const search=el("input");search.id="mergeFind";search.type="search";search.autocomplete="off";
    search.spellcheck=false;search.placeholder=tr("Find in cells","搜索单元格");aria(search,search.placeholder);
    const label=el("label","search");label.append(icon("search"),search);
    const picker=selectOf("mergeSourcePick",tr("Table","表格"),options.map(({title},i)=>[String(i),title]),"0",refresh);
    if(options.length>1)top.append(picker);
    top.append(label);panel.append(top,content);
    let at=0,matching=[];
    function refresh(){
      at=0;
      const term=search.value.trim().toLowerCase();
      const rows=options[+picker.value].table.rows;
      matching=term?rows.filter(r=>r.some(x=>x.toLowerCase().includes(term))):rows;
      draw();
    }
    function draw(){
      const entry=options[+picker.value];
      const table=el("table","m-tableGrid");
      table.style.minWidth=entry.table.header.length*118+"px";
      const body=headers(table,entry.table.header);
      for(const row of matching.slice(at,at+25)){
        const tr=body.insertRow();
        for(const v of row)tr.append(cellValue(v));
      }
      const bar=el("div","bar");
      bar.append(el("span","small",tr("Showing ","当前 ")+(matching.length?fmt(at+1)+"–"+
        fmt(Math.min(matching.length,at+25)):"0")+" / "+fmt(matching.length)));
      if(matching.length>25){
        const buttons=el("div","flex");
        const prev=button(t("prevPage"),"",()=>{at-=25;draw();});
        const next=button(t("nextPage"),"",()=>{at+=25;draw();});
        prev.disabled=!at;next.disabled=at+25>=matching.length;
        buttons.append(prev,next);bar.append(buttons);
      }
      content.replaceChildren(el("p","small",entry.name),scrollTable(table,entry.title),bar);
    }
    search.oninput=refresh;refresh();
  }
  function preview(){
    const {m,p}=state(),title=tr("Merged table","合并结果");
    try{browse(title,[{title,name:held(p.held),table:merge.output(m,p)}]);}
    catch(e){openDialog(title);warn(error(e));}
  }
  function sources(){
    const {tables,names}=state();
    browse(tr("Input tables","输入表格"),tables.map((table,i)=>({table,name:names[i],title:[tr("Base","原表"),"A","B"][i]})));
  }
  function exports(){
    const snapshot=state(),{m,p,tables}=snapshot;
    const panel=openDialog(t("export"));
    const section=el("div","m-export");
    panel.append(section);
    const alive=()=>section.isConnected&&$("modal").open&&state()===snapshot&&snapshot.p===p;
    const enable=[];
    function offer(id,name,desc,filename,make,type="application/json",data=false){
      const control=choice(name,desc,async()=>{
        warn();control.disabled=true;
        try{
          const result=await make();
          if(!alive())return;
          const text=type==="application/json"?MergeFiles.stringify(result)+"\n":result;
          save("rowtrail-"+filename,text,type);
          $("modal").close();
        }catch(e){if(alive()){warn(error(e));control.disabled=false;}}
      });
      control.id="mergeOut-"+id;
      if(data)enable.push(control);
      section.append(control);
    }
    if(p.status==="optimal"){
      section.append(el("p",null,tr("The full table includes every row in the selected plan. Filters do not affect exports.",
        "导出采用当前方案中的全部行，不受搜索和筛选影响。")));
      if(p.held){
        const accept=el("input");accept.type="checkbox";accept.id="mergeAccept";
        const confirm=el("label","sheetCheck m-accept");
        confirm.append(accept,el("span",null,tr("I’ve reviewed the "+fmt(p.held)+" held edits and accept this plan.",
          "已核对暂缓的 "+fmt(p.held)+" 项改动，并接受当前方案。")));
        section.append(confirm);
        accept.onchange=()=>enable.forEach(b=>{b.disabled=!accept.checked;});
      }
      const table=()=>merge.output(m,p);
      offer("xlsx",tr("Excel · text only","Excel · 纯文本"),tr(
        "A new .xlsx with all values as text. No formulas, links or original formatting. Up to 12 MiB.",
        "新建 .xlsx，所有值按文本保存，不含公式、链接或原有格式。上限 12 MiB。"),
        "merged.xlsx",()=>TextBook.write(table()),excel,true);
      offer("csv","CSV · UTF-8",tr("Refuses formula-like prefixes. Spreadsheet apps can still convert dates and IDs.",
        "拒绝类似公式的前缀。表格软件仍可能自动转换日期和编号。"),"merged.csv",()=>merge.csv(table()),"text/csv",true);
      offer("table",tr("Table JSON","整表 JSON"),tr("Every column and merged row, including private values.",
        "全部列及合并后的行，包含原文。"),"merged.json",table,"application/json",true);
      if(p.held)enable.forEach(b=>{b.disabled=true;});
      offer("plan",tr("Replayable decisions","可复用的决定"),tr(
        "Use with the same inputs. Includes column names, input digests, pins and accepted edit numbers.",
        "与相同输入一起使用。含列名、输入摘要、指定和采纳的改动编号。"),
        "decisions.plan.json",()=>MergeFiles.decisions(tables,m,p));
    }else section.append(el("p",null,tr("Conflicting pins. Only diagnostic exports are available.",
      "指定条件有冲突。仅可保存诊断信息。")));
    offer("review",tr("Detailed review","改动明细"),tr(
      "Includes keys, records and proposed values. Review before sharing.","包含主键、记录号、申请值，分享前请检查。"),
      "merge.review.json",()=>merge.review(m,p));
    offer("counts",t("counts"),t("countsHelp"),"merge-counts.json",()=>merge.counts(m,p));
    offer("proof",tr("Numerical proof","数值证明"),tr(
      "Independently check the minimum or shortage. No names or values, but the assignment graph remains visible.",
      "可独立验证最少暂缓数或无解原因。无名称和原文，仍可见分配关系。"),
      "assignment.proof.json",()=>merge.proof(m,p));
  }
  return {examples,guide,detail,blocked,sources,preview,exports};
}
