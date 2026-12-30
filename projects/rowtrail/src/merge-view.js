/* Three-way review. Data stays in memory. The only URL state is the mode,
 * language and built-in example. No uploaded value ever becomes markup. */
"use strict";
(()=>{
  const merge=RowMerge;
  const tr=(en,cn)=>zh?cn:en;
  const title=document.title;
  const view=$("mergeView"),board=$("mergeBoard");
  const query=$("mergeQuery"),filter=$("mergeFilter");
  const pageSize=20;
  let active=false,started=false,s=null,page=0;
  const short=(text,n=64)=>text.length>n?text.slice(0,n-1)+"…":text;
  function display(v,n=64){
    if(v===null)return tr("Absent","无此记录");
    if(v==="")return tr("(empty)","（空值）");
    if(Array.isArray(v))return short(v.slice(0,5).map(x=>display(x,n)).join(" · ")+(v.length>5?" …":""),n);
    const txt=short(v,n);
    return short(v.trim()!==v||/[\n\t·]/.test(txt)?JSON.stringify(txt):txt,n);
  }
  const field=u=>u.kind==="row"?tr("Whole row","整行"):u.kind==="cell"?
    s.m.header[u.column]:s.m.unique.join(" + ");
  const state=()=>s;
  const edit=id=>s.m.edits[id-1];
  const unit=id=>s.m.units[edit(id).unit];
  const item=id=>s.m.items[unit(id).row];
  const key=id=>display(item(id).key,36);
  const action=id=>s.p.locks.keep.includes(id)?"keep":s.p.locks.hold.includes(id)?"hold":"auto";
  const selected=id=>s.p.status==="optimal"&&s.p.choice[edit(id).unit].id===id;
  const tagName=tag=>({merge:tr("Studio bookings","工作室预约"),tie:tr("Equal choices","并列方案"),
    desks:tr("Help desks","服务台排班")})[tag];
  const label=side=>side==="AB"?tr("Both","双方"):side;
  const held=n=>tr(fmt(n)+" held","暂缓 "+fmt(n)+" 项");
  const lockText=(value)=>({auto:tr("Auto","自动"),keep:tr("Keep","保留"),hold:tr("Hold","暂缓")})[value];
  const error=e=>e instanceof merge.MergeError?e.local(zh):errorText(e);
  function alertText(message=""){
    $("mergeAlert").hidden=!message;
    $("mergeAlert").textContent=message;
  }
  function openDialog(name,large=false){
    const box=dialog(name);
    $("modal").classList.toggle("m-wide",large);
    $("modal").scrollTop=0;
    return box;
  }
  function makeButton(id,text,style,run){
    const control=button(text,style,run);
    control.id=id;
    return control;
  }
  function selectOf(id,text,entries,current,change){
    const node=el("select");node.id=id;aria(node,text);
    for(const [value,label] of entries)node.add(new Option(label,value));
    node.value=current;
    node.onchange=()=>change(node.value);
    return node;
  }
  const api={tr,display,short,label,field,key,state,edit,unit,item,action,selected,held,lockText,error,
    openDialog,makeButton,selectOf,replace,loadSample,change,tagName};
  const input=mergeInput(api);
  const dialogs=mergeDialogs(api);

  function loadSample(tag="merge"){
    const csv=(tag==="desks"?fixtures.desks:fixtures.merge).slice();
    if(tag==="tie")csv[1]=csv[1].replace("Print,B5,Pine,09:00","Print,B5,Pine,13:00");
    const tables=csv.map(content=>rt.parse(content,"comma"));
    const m=tag==="desks"?merge.prepare(tables,["id"],["desk"]):
      merge.prepare(tables,["booking"],["studio","hour"]);
    const names=tag==="desks"?["desks-base.csv","desks-left.csv","desks-right.csv"]:
      ["base.csv",tag==="tie"?"shorter.csv":"left.csv","right.csv"];
    replace({tables,m,p:merge.analyze(m),names,tag});
  }

  function indexIssues(m){
    const issues=m.collisions.map(c=>({target:c.slot,ids:c.units.map(i=>m.units[i].opts[0].id)}));
    const followers={A:new Map(),B:new Map()};
    for(const u of m.units){
      if(u.opts.length===3)issues.push({target:null,ids:u.opts.slice(0,2).map(o=>o.id)});
      for(const o of u.opts){
        if(!o.id||m.slots[o.slot]===null)continue;
        for(const side of o.by)followers[side].set(o.slot,o.id);
      }
    }
    return {issues,followers};
  }
  function replace(next){
    started=true;page=0;query.value="";filter.value="all";
    if(next){
      const {m,p}=next;
      const initial=p.locks.keep.length||p.locks.hold.length?merge.analyze(m,{}, {preview:true}).held:p.held;
      s={...next,...indexIssues(m),initial,undo:[],where:0};
    }else s=null;
    if($("modal").open)$("modal").close();
    alertText();render();remember();
  }
  function remember(){
    if(!active&&!started)return;
    const hash="#"+(active?s?.tag||"merge":"compare")+(zh?"-zh":"");
    if(location.hash!==hash)try{history.replaceState(null,"",hash);}catch{/* file URL */}
  }
  function change(id,value,focusId){
    try{
      const next=merge.change(s.m,s.p,id,value,{preview:false});
      apply(next,focusId);
    }catch(e){
      if($("modal").open)warn(error(e));
      else{alertText(error(e));list();}
    }
  }
  function apply(next,focusId,save=true){
    const before=s.p;
    if(save){
      s.undo.push(before.locks);
      if(s.undo.length>50)s.undo.shift();
    }
    s.p=next;s.replayed=false;
    if($("modal").open)$("modal").close();
    alertText();render();
    const target=$(focusId)||$("mergeUndo")||$("mergeSummary");
    if(target&&!target.disabled)target.focus({preventScroll:true});
    if(next.status==="blocked"&&board.getBoundingClientRect().bottom<100)board.scrollIntoView({block:"start"});
  }
  function unlock(undo=false){
    try{
      const locks=undo?s.undo.at(-1):{};
      const next=merge.analyze(s.m,locks);
      if(undo)s.undo.pop();
      apply(next,undo?"mergeUndo":"mergeReset",!undo);
    }catch(e){alertText(error(e));}
  }

  function render(){
    if(!active)return;
    const empty=!s;
    $("mergeTag").hidden=!(s?.tag||s?.replayed);
    $("mergeTag").textContent=s?.replayed?tr("Replay verified","已验证复用方案"):s?.tag?
      tr("Sample · ","示例 · ")+tagName(s.tag):"";
    $("mergeExport").disabled=empty;
    $("mergeResults").hidden=empty;
    $("mergeBlank").hidden=!empty;
    if(empty){
      for(const id of ["mergeMeta","mergeBoard","mergeRows","mergeNote","mergePager"])$(id).replaceChildren();
      const box=$("mergeBlank");box.className="empty";
      box.replaceChildren(el("h2",null,tr("Start with the original and two revisions","选择一份原表和两个修订版")),
        el("p",null,tr("Drop three tables in Base, A, B order or a workbook with three tabs.",
          "按原表、A、B 的顺序拖入三份表，或拖入含三张工作表的 Excel 文件。")));
      return;
    }
    const {m,p}=s;
    const meta=$("mergeMeta"),sources=el("div","flex m-meta"),rules=el("div","flex m-meta");
    const text=[tr("Base","原表"),"A","B"].map((v,i)=>v+" "+fmt(m.sizes[i])).join("  /  ");
    const file=button(text,"link m-files",dialogs.sources);
    file.prepend(icon("file"));file.id="mergeSources";aria(file,tr("Inspect sources","查看来源")+" · "+text);
    sources.append(file);
    rules.append(el("span",null,tr("Key","主键")),el("b",null,display(m.keys,60)));
    if(m.unique.length)rules.append(el("span",null,tr("Unique","唯一组合")),el("b",null,display(m.unique,60)));
    else rules.append(el("span",null,tr("No uniqueness rule","未设置唯一组合")));
    const config=makeButton("mergeRules",t("rules"),"link",()=>input.rules(s));
    config.prepend(icon("toggle"));rules.append(config);
    meta.replaceChildren(sources,rules);
    renderBoard();
    const prev=filter.value||"all";
    filter.replaceChildren();
    const options=[["all",tr("All edits","全部改动")],["held",tr("Held","已暂缓")],
      ["accepted",tr("Accepted","已采纳")],["ties",tr("Interchangeable","可替换")],
      ["pins",tr("Pinned","已指定")],["direct",tr("Disputed","有分歧")],["shared",tr("Agreed","双方相同")]];
    for(const [k,name] of options){
      if(p.status!=="optimal"&&["held","accepted","ties"].includes(k))continue;
      filter.add(new Option(name,k));
    }
    filter.value=[...filter.options].some(o=>o.value===prev)?prev:"all";
    aria(filter,tr("Filter edits","筛选改动"));
    query.placeholder=tr("Key, field or #edit","主键、列名或 #编号");
    aria(query,query.placeholder);
    list();
    $("mergeNote").replaceChildren(el("span",null,tr(
      "Every distinct edit counts once. A unique combination moves as a whole.",
      "每项不同改动计一次，唯一组合中的多列一起变动。")),
      makeButton("mergeClear",tr("Clear merge data","清空合并数据"),"link",()=>replace(null)));
  }

  // Same-side moves that depend on the preceding release. The actual
  // accepted/held marks come from the full plan, including any other pins.
  function chain(start){
    const side=edit(start).by[0],ids=[start];
    let more=false;
    for(;;){
      const u=unit(ids.at(-1)),before=u.opts.at(-1).slot;
      if(s.m.slots[before]===null||edit(ids.at(-1)).slot===before)break;
      const id=s.followers[side].get(before);
      if(!id||ids.includes(id))break;
      if(ids.length===4){more=true;break;}
      ids.push(id);
    }
    return {ids,more};
  }
  function targetText(id,omit){
    const u=unit(id),o=edit(id),old=u.opts.at(-1);
    function value(o){
      if(u.kind==="slot"){
        const slot=s.m.slots[o.slot];
        if(slot)return display(slot.filter((_,i)=>!omit.has(i)),28);
      }
      return display(o.value,28);
    }
    return value(old)+" → "+value(o);
  }
  function constantFields(id,ids){
    const u=unit(id);
    if(u.kind==="cell"||u.kind==="row")return new Set();
    const targets=ids.flatMap(i=>[edit(i),unit(i).opts.at(-1)]).map(o=>s.m.slots[o.slot]).filter(Boolean);
    const same=new Set();
    if(targets.length>1)for(let k=0;k<targets[0].length;k++)
      if(targets.every(t=>t[k]===targets[0][k]))same.add(k);
    return same.size===s.m.unique.length?new Set():same;
  }
  function renderPath(box,id,dispute){
    const {m,p}=s;
    const o=edit(id),which=action(id),locked=which==="keep";
    const path=chain(id);
    const omit=dispute?new Set():constantFields(id,path.ids);
    const group=el("div","m-path"+(locked?" m-pinned":""));
    const side=el("div","m-side m-"+o.by,label(o.by));
    const flow=el("div","m-flow");
    for(const [k,n] of path.ids.entries()){
      if(k)flow.append(icon("right"));
      const kept=selected(n),muted=p.status==="optimal"&&!kept;
      const tile=button("","m-move"+(muted?" m-muted":""),()=>dialogs.detail(n));
      tile.dataset.edit=n;
      const head=el("b",null,key(n));
      head.append(el("small",null,p.status!=="optimal"?"#"+n:kept?tr("Kept","采纳"):tr("Held","暂缓")));
      tile.append(head,el("span",null,targetText(n,omit)));
      flow.append(tile);
    }
    if(path.more)flow.append(el("span",null,"…"));
    const controls=el("div","m-pathAction");
    let cost="";
    if(locked)cost=tr("Pinned","已指定");
    else if(p.status==="optimal"&&selected(id))cost=held(p.held);
    else if(m.units.length<=5000){
      try{
        const alt=merge.change(m,p,id,"keep");
        cost=alt.status==="optimal"?held(alt.held):tr("Blocked","无法满足");
      }catch{/* An explicit click will explain a search limit. */}
    }
    if(!locked&&/^[0-9暂]/.test(cost))cost=tr("If kept · ","选后")+cost;
    const text=locked?tr("Unpin","取消指定"):tr("Keep ","保留 ")+(dispute?label(o.by):short(key(id),16));
    const pin=makeButton("mergePin"+id,text,locked?"m-lock":"",()=>change(id,locked?"auto":"keep","mergePin"+id));
    pin.setAttribute("aria-pressed",String(locked));
    controls.append(el("b","m-cost",cost),pin);
    group.append(side,flow,controls);box.append(group);
  }
  function renderBoard(){
    const {m,p,where,issues,initial}=s;
    const optimal=p.status==="optimal",pinned=p.locks.keep.length+p.locks.hold.length;
    const left=el("div","m-issues"),right=el("div","m-score");
    const head=el("div","bar m-head");
    const tally=el("div","flex m-tally");
    tally.append(el("span",null,tr(fmt(m.direct)+(m.direct===1?" direct dispute":" direct disputes"),"直接分歧 "+fmt(m.direct))),
      el("span",m.collisions.length?"m-double":"",tr(fmt(m.collisions.length)+(m.collisions.length===1?" duplicate combination":" duplicate combinations"),
        "组合冲突 "+fmt(m.collisions.length))));
    head.append(tally);
    if(issues.length>1){
      const move=(inc)=>{s.where=(s.where+inc+issues.length)%issues.length;renderBoard();
        $(inc<0?"mergeBack":"mergeForward").focus({preventScroll:true});};
      const prev=makeButton("mergeBack","←","",()=>move(-1));
      const next=makeButton("mergeForward","→","",()=>move(1));
      aria(prev,tr("Previous conflict","上一处冲突"));aria(next,tr("Next conflict","下一处冲突"));
      const pager=el("div","flex m-arrows");
      pager.append(prev,el("span",null,fmt(where+1)+" / "+fmt(issues.length)),next);
      head.append(pager);
    }
    left.append(head);
    if(issues.length){
      const issue=issues[where],id=issue.ids[0],direct=issue.target===null;
      const heading=direct?key(id)+" · "+short(field(unit(id)),64):
        display(m.slots[issue.target],82)+tr(" is claimed twice"," 被重复占用");
      left.append(el("h2",null,heading));
      const caption=direct?tr("These requests disagree. Keeping one excludes the other.",
        "双方对同一项提出了不同改动，最多只能采纳一项。"):tr(
        "Within each version, one move frees a place for the next.",
        "同一版本中，前一项调动腾出的位置，后一项才能使用。");
      const hasNext=issue.ids.some(n=>chain(n).ids.length>1);
      left.append(el("p",null,direct||hasNext?caption:tr(
        "Each input was valid on its own. Only one request can take this combination.",
        "三份输入各自都合法。合并后，只有一项改动能使用这个组合。")));
      for(const n of issue.ids)renderPath(left,n,direct);
    }else{
      left.append(el("h2",null,tr("No competing requests","没有相互冲突的申请")),
        el("p",null,m.unique.length?tr("No duplicate combination was found among the proposed assignments.",
          "按所选的唯一组合，拟采纳的分配之间没有冲突。"):
          tr("This review only checks changes to the same field or row. Add a uniqueness rule to catch duplicate assignments.",
          "目前只核对同一字段或整行之间的分歧。请添加唯一组合规则来查找重复分配。")));
      left.append(makeButton("mergeConfigure",tr("Check matching rules","检查匹配规则"),"",()=>input.rules(s)));
    }
    const score=el("div","m-total");
    score.id="mergeSummary";score.setAttribute("role","status");score.tabIndex=-1;
    if(optimal){
      const top=el("div","flex m-scoreTitle");
      top.append(el("span",null,tr("Minimum on hold","最少暂缓")),
        el("span",null,pinned?tr(fmt(pinned)+" pinned","指定 "+fmt(pinned)+" 项"):tr("No pins","无指定项")));
      const number=el("div","m-number",fmt(p.held));
      number.append(el("span",null,tr("of "+fmt(m.edits.length)+" edits","/ "+fmt(m.edits.length)+" 项改动")));
      const bar=el("div","m-progress");
      bar.setAttribute("aria-hidden","true");
      const part=el("div");part.style.width=(m.edits.length?p.accepted.length/m.edits.length*100:100)+"%";
      bar.append(part);
      const foot=el("div","bar m-legend");
      foot.append(el("span",null,tr(fmt(p.accepted.length)+" accepted","采纳 "+fmt(p.accepted.length)+" 项")),
        el("span",null,held(p.held)));
      let note;
      const tied=p.role.filter(r=>r==="sometimes").length;
      if(pinned&&initial!==p.held)note=tr(
        "Your pins add "+fmt(p.held-initial)+" to the minimum of "+fmt(initial)+".",
        "未指定时最少暂缓 "+fmt(initial)+" 项。当前多暂缓 "+fmt(p.held-initial)+" 项。");
      else if(tied)note=tr(fmt(tied)+" edits can swap across equally good plans.",
        fmt(tied)+" 项改动在并列最优方案中可以互换。");
      else note=tr("Only one set of edits achieves this minimum.","只有这组取舍能达到最少暂缓数。");
      score.append(top,number,bar,foot,el("p",null,note));
    }else{
      const a=p.shortage.units.length,b=p.shortage.slots.length;
      score.append(el("strong",null,tr("Incompatible pins","指定条件无法共存")),
        el("p",null,tr(fmt(a)+" decisions have only "+fmt(b)+" available targets. No table can be exported.",
         fmt(a)+" 组选择只剩 "+fmt(b)+" 个可用位置，无法导出结果表。")));
      const keys=p.shortage.units.slice(0,4).map(i=>display(m.items[m.units[i].row].key,24));
      score.append(el("div","m-conflictKeys",keys.join(" · ")+(a>4?" …":"")));
    }
    const tools=el("div","flex m-tools");
    const undo=makeButton("mergeUndo",tr("Undo","撤销"),"",()=>unlock(true));
    undo.disabled=!s.undo.length;
    const clear=makeButton("mergeReset",tr("Clear pins","解除指定"),"",()=>unlock(false));
    clear.disabled=!pinned;
    const preview=makeButton("mergePreview",optimal?tr("View table","查看结果"):tr("Show why","查看原因"),
      "m-light",optimal?dialogs.preview:dialogs.blocked);
    tools.append(preview,undo,clear);
    right.append(score,tools);
    board.className="m-board"+(optimal?"":" m-blocked");
    board.replaceChildren(left,right);
  }

  function list(){
    const {m,p}=s;
    const box=$("mergeRows"),input=query.value.trim().toLowerCase();
    const pins=new Set([...p.locks.keep,...p.locks.hold]);
    const match={
      all:()=>true,pins:e=>pins.has(e.id),shared:e=>e.by==="AB",ties:e=>p.role[e.id-1]==="sometimes",
      accepted:e=>selected(e.id),held:e=>!selected(e.id),direct:e=>m.units[e.unit].opts.length>2
    }[filter.value]||(()=>true);
    const matches=m.edits.filter(e=>match(e)&&(!input||("#"+e.id)===input||
      item(e.id).key.some(x=>x.toLowerCase().includes(input))||field(unit(e.id)).toLowerCase().includes(input)));
    page=Math.min(page,Math.max(0,Math.ceil(matches.length/pageSize)-1));
    $("mergeFound").textContent=fmt(matches.length)+" / "+fmt(m.edits.length);
    const start=page*pageSize;
    const heading=el("div","m-row m-rowHead");
    for(const name of [tr("Edit","改动"),tr("Key · field","主键与字段"),tr("Original → requested","原值 → 申请值"),
      tr("This plan","当前方案"),tr("Your choice","指定选择")])heading.append(el("span",null,name));
    box.replaceChildren(heading);
    if(!matches.length){
      box.append(el("p","m-noRows",m.edits.length?tr("No matching edits.","没有匹配的改动。"):
        tr("All three versions match.","三份表格的内容一致。")));
    }
    for(const o of matches.slice(start,start+pageSize)){
      const id=o.id,u=unit(id);
      const row=el("div","m-row");
      const code=button("#"+id,"link",()=>dialogs.detail(id));
      code.id="mergeEdit"+id;
      const name=el("div","m-which");
      name.append(el("b",null,key(id)),el("span",null,display(field(u),48)));
      const proposed=el("div","m-proposal");
      proposed.append(el("span","m-from m-"+o.by,label(o.by)),
        el("span",null,display(u.original,55)+" → "+display(o.value,55)));
      const state=el("div","m-answer");
      if(p.status==="optimal"){
        const on=selected(id);
        const tag=el("b",on?"m-ok":"m-wait",on?tr("Accepted","已采纳"):tr("Held","已暂缓"));
        const desc={always:tr("In every best plan","所有最优方案采纳"),
          sometimes:tr("Interchangeable","并列方案可替换"),never:tr("In no best plan","最优方案均暂缓")}[p.role[id-1]];
        state.append(tag,el("span",null,desc));
      }else state.append(el("span",null,tr("Blocked","无法合并")));
      const controls=el("div","flex m-select");
      const pick=selectOf("mergeChoice"+id,tr("Choice for edit ","指定改动 ")+"#"+id,
        ["auto","keep","hold"].map(v=>[v,lockText(v)]),action(id),value=>change(id,value,"mergeChoice"+id));
      if(action(id)!=="auto")pick.className="m-forced";
      const what=makeButton("mergeWhat"+id,p.status==="optimal"?tr("What if?","试算"):tr("Details","明细"),
        "link",()=>dialogs.detail(id));
      controls.append(pick,what);
      row.append(code,name,proposed,state,controls);box.append(row);
    }
    const pager=$("mergePager");pager.hidden=matches.length<=pageSize;
    pager.replaceChildren();
    if(!pager.hidden){
      const jump=n=>{page+=n;list();$("mergeList").scrollIntoView({block:"start"});
        $("mergeRows").querySelector("button")?.focus({preventScroll:true});};
      const prev=button(t("prevPage"),"",()=>jump(-1)),next=button(t("nextPage"),"",()=>jump(1));
      prev.disabled=!page;next.disabled=start+pageSize>=matches.length;
      pager.append(prev,el("span",null,fmt(start+1)+"–"+fmt(Math.min(start+pageSize,matches.length))),next);
    }
  }
  filter.onchange=query.oninput=()=>{if(s){page=0;list();}};
  $("mergeImport").onclick=()=>input.open([]);
  $("mergeExamples").onclick=dialogs.examples;
  $("mergeExport").onclick=dialogs.exports;
  $("mergeSave").onclick=$("saveApp").onclick;
  $("modal").addEventListener("close",()=>{if(!$("modal").open)$("modal").classList.remove("m-wide");});
  document.addEventListener("drop",e=>{
    if(!active||$("modal").open||!e.dataTransfer.files.length)return;
    e.preventDefault();input.open([...e.dataTransfer.files]);
  });

  const guide=$("guide").onclick;
  function switchView(show,tag){
    if($("modal").open)$("modal").close();
    invalidateReads();
    active=show;
    $("compareView").hidden=show;view.hidden=!show;
    $("mergeTab").setAttribute("aria-pressed",String(show));
    $("compareTab").setAttribute("aria-pressed",String(!show));
    $("guide").onclick=show?dialogs.guide:guide;
    document.title=show?tr("RowTrail · Three-way merge","RowTrail · 三方合并"):title;
    if(show){
      if(!started||tag&&tag!==s?.tag)loadSample(tag||"merge");
      else render();
    }
  }
  $("compareTab").onclick=()=>{switchView(false);remember();};
  $("mergeTab").onclick=()=>{switchView(true);remember();};
  const language=$("lang").onclick;
  $("lang").onclick=()=>{
    language();alertText();render();remember();
    if(active)document.title=tr("RowTrail · Three-way merge","RowTrail · 三方合并");
  };
  function route(){
    const match=/^#(merge|tie|desks|compare)(-zh)?$/.exec(location.hash);
    if(match?.[2]&&!zh){zh=true;paint();}
    switchView(Boolean(match&&match[1]!=="compare"),match?.[1]);
  }
  window.addEventListener("hashchange",route);
  route();
})();
