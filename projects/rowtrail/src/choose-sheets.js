// A workbook stays in this dialog only. Commit the pair after both selections
// have been validated, so canceling an import keeps the previous review.
function exampleWorkbook(){
  return Uint8Array.from(atob(fixtures.workbook),c=>c.charCodeAt(0));
}
async function tryWorkbook(){
  invalidateReads();
  const rev=generation;
  try{
    const book=await SheetBook.open(exampleWorkbook());
    if(rev===generation && $("modal").open)
      chooseSheets([{book,name:"inventory.xlsx"},null],false,true);
  }catch(e){if(rev===generation)warn(errorText(e));}
}
function chooseSheets(pending,both,sampleBook=false){
  invalidateReads();
  status("");
  const outer=dialog(t("tabs")),panel=el("div","sheetPanel");
  outer.append(panel);
  const rev=generation;
  const alive=()=>rev===generation && panel.isConnected && $("modal").open;
  const single=pending.find(f=>f?.book);
  const slot=pending.indexOf(single);
  function checkbox(id,caption,selected=false){
    const label=el("label","sheetCheck");
    const box=el("input");box.type="checkbox";box.id=id;box.checked=selected;
    label.append(box,el("span",null,caption));
    panel.append(label);
    return box;
  }
  if(sampleBook){
    const intro=el("div","bar");
    intro.append(el("span","badge",t("sample")),button(t("saveBook"),"link",()=>save(
      "inventory.xlsx",exampleWorkbook(),"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")));
    panel.append(intro);
  }
  panel.append(el("p",null,t("bookHelp")));
  const dual=(!both && single.book.sheets.length>1)?
    checkbox("twoTabs",t("pairTabs"),!pending[1-slot]):null;
  const pickers=el("div","sheetPickers"),options=[];
  panel.append(pickers);
  for(const i of [0,1]){
    const file=pending[i]?.book?pending[i]:dual?single:null;
    if(!file)continue;
    const wrap=el("div","sheetPicker");
    const id="sheet"+i;
    const label=el("label",null,(i?"B":"A")+" · "+t(i?"after":"before"));
    label.htmlFor=id;
    const picker=el("select");picker.id=id;
    file.book.sheets.forEach((name,j)=>picker.add(new Option(name,String(j))));
    picker.selectedIndex=dual && i===1?1:0;
    wrap.append(label,el("span","small",file.name),picker);
    if(file.book.hiddenSheets)wrap.append(el("span","small",t("hiddenSheets")+" · "+file.book.hiddenSheets));
    pickers.append(wrap);
    options.push({i,wrap,picker,file});
    picker.onchange=()=>warn();
  }
  const refresh=()=>{
    warn();
    for(const {i,wrap} of options)wrap.hidden=!!dual && !dual.checked && i!==slot;
  };
  if(dual)dual.onchange=refresh;
  refresh();
  panel.append(el("p","storedHint",t("stored")));
  const allow=checkbox("allowCached",t("cached"));
  panel.append(el("p","small",t("cachedNote")));
  allow.onchange=()=>warn();
  const policy=el("label","sheetPicker");
  policy.hidden=true;
  const select=el("select");select.id="escapePolicy";
  select.add(new Option(t("chooseCode"),""));
  for(const k of ["literal","decode"])select.add(new Option(t(k),k));
  select.onchange=()=>warn();
  policy.append(el("span",null,t("codes")),select);panel.append(policy);
  let busy=false;
  endButton(panel,t("readTabs"),async()=>{
    if(busy)return;
    if(dual?.checked && options[0].picker.value===options[1].picker.value){
      warn(t("sameSheet"));return;
    }
    warn();busy=true;
    const controls=panel.querySelectorAll("input,select,button.primary");
    controls.forEach(e=>e.disabled=true);
    const apply=panel.querySelector(".primary");
    apply.textContent=t("reading");
    try {
      const next=pending.slice();
      for(const {i,wrap,picker,file} of options){
        if(wrap.hidden)continue;
        const tab=file.book.sheets[picker.selectedIndex];
        const escapes=select.value;
        const content=await file.book.read(tab,{cached:allow.checked,escapes});
        if(!alive())return;
        next[i]={name:file.name,escapes,...content};
      }
      if(sampleBook)$("dialect").value=$("dialect").dataset.last="auto";
      setPair(next,sampleBook);
      $("modal").close();
    }catch(e){
      if(alive()){
        if(e instanceof SheetBook.BookError && e.code==="escape")policy.hidden=false;
        warn(errorText(e));
        $("warning").scrollIntoView({block:"nearest"});
      }
    }finally{
      busy=false;controls.forEach(e=>e.disabled=false);apply.textContent=t("readTabs");
    }
  });
  $("modal").scrollTop=0;
  options.find(o=>!o.wrap.hidden).picker.focus({preventScroll:true});
}
