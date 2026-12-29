"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {spawnSync}=require("node:child_process");
const rt=require("./src/core.js");
const {open,BookError}=require("./src/workbook.js");
const archive=require("./src/archive.js");
const {pack,parts,inline,header,row,part}=require("./test/book.cjs");

const path="examples/inventory.xlsx";
const file=readFileSync(join(__dirname,path));
const table=async (rows,opts={},extra="")=>(await open(pack(parts(rows,extra)))).read(undefined,opts);
const match=code=>error=>error instanceof BookError && error.code===code && /[\u4e00-\u9fff]/.test(error.local(true));
const cli=(...args)=>spawnSync(process.execPath,["rowtrail.cjs",...args],{cwd:__dirname,encoding:"utf8",timeout:15000});

test("the shipped workbook has the same records, summaries and structural case as both CSVs",async()=>{
  const book=await open(file);
  assert.deepEqual(book.sheets,["Before","After"]);
  await assert.rejects(book.read(),match("select"));
  await assert.rejects(book.read("before"),match("select"));
  const sheets=await Promise.all(book.sheets.map(name=>book.read(name)));
  const tables=sheets.map(s=>s.table);
  for(let i=0;i<2;i++){
    const csv=rt.parse(readFileSync(join(__dirname,"examples",book.sheets[i].toLowerCase()+".csv"),"utf8"));
    assert.deepEqual(tables[i],{...csv,delimiter:"xlsx"});
    assert.equal(sheets[i].formulaCount,0);
    assert.equal(sheets[i].hidden,false);
  }
  const result=rt.compare(...tables,rt.recipe(["sku"]));
  assert.equal(rt.summary(result).changedCells,7);
  assert.equal(rt.writeCase(...tables,result),readFileSync(join(__dirname,"examples/inventory.case.json"),"utf8").trim());
  assert.deepEqual(Buffer.from(JSON.parse(require("./build.cjs")().split('type="application/json">')[1].split("</script>")[0]).workbook,"base64"),file);
});
test("CLI accepts one or two workbooks, text and tab mixtures, and rejects ambiguous options",()=>{
  const s=cli("--list-sheets",path);
  assert.equal(s.status,0);
  assert.deepEqual(JSON.parse(s.stdout),["Before","After"]);
  const before="examples/before.csv",after="examples/after.csv";
  const multi=[path,path,"--sheet-before","Before","--sheet-after","After"];
  for(const args of [multi,[path,after,"--sheet-before","Before"],[before,path,"--sheet-after","After"]]){
    const p=cli(...args,"--key","sku","--check");
    assert.equal(p.status,1);
    assert.equal(JSON.parse(p.stdout).changedCells,7);
    assert.match(p.stderr,/stored values/);
    assert.doesNotMatch(p.stdout+p.stderr,/inventory|sku|RB-408|Kyoto|\bAfter\b|\bBefore\b/);
    assert.equal(p.stdout,cli(before,after,"--key","sku").stdout);
  }
  assert.equal(cli(path,path,"--sheet-before","Before","--sheet-after","Before","--key","sku","--check").status,0);
  assert.deepEqual(JSON.parse(cli(...multi,"--suggest").stdout)[0].keys,["sku"]);
  for(const args of [[path,path],[...multi,"--delimiter","auto"],[before,after,"--sheet-before","foo"],
      [before,after,"--cached"],["--list-sheets",path],[path,after,"--sheet-before","PRIVATE_TAB"]]){
    const p=cli(...args,"--key","sku");
    assert.equal(p.status,2);assert.equal(p.stdout,"");assert.doesNotMatch(p.stderr,/PRIVATE_TAB/);
  }
});
test("inline strings preserve whitespace, rich runs, escapes, supplementary characters and Excel escapes",async()=>{
  const rich='<c t="inlineStr"><is><r><t xml:space="preserve"> A &amp; </t></r><r><t>&#x76D2;📚</t></r><rPh><t>omit</t></rPh></is></c>';
  const parsed=await table(header+row(rich)+row(inline("_x005F_x0041__x000D_x"))+row(inline("&lt;x&gt; &quot;y&quot;")));
  assert.deepEqual(parsed.table.rows,[["01"," A & 盒📚"],["01","_x0041_\nx"],["01",'<x> "y"']]);
  await assert.rejects(table(header+row(inline("_x0000_"))),match("cell"));
});
test("ambiguous printable Excel escapes require a decision, encoded underscores stay literal",async()=>{
  const xml=header+row(inline("_x0041_"))+row(inline("_x005F_x0041_"));
  await assert.rejects(table(xml),match("escape"));
  const keep=await table(xml,{escapes:"literal"});
  const decoded=await table(xml,{escapes:"decode"});
  assert.deepEqual(keep.table.rows,[["01","_x0041_"],["01","_x0041_"]]);
  assert.deepEqual(decoded.table.rows,[["01","A"],["01","_x0041_"]]);
});
test("stored numbers stay strings, booleans normalize and blank row gaps preserve worksheet addresses",async()=>{
  const result=await table(header+row('<c t="b"><v>0</v></c>','hidden="1" r="2"')+
    row('<c r="B4"><v>1.234567890123456789E+20</v></c>','r="4"')+
    row('<c t="d"><v>2024-02-29</v></c>')+row("")+'<row r="18"><c s="3"/></row>');
  assert.equal(result.hidden,true);
  assert.deepEqual(result.table.rows,[
    ["01","FALSE"],["",""],["01","1.234567890123456789E+20"],["01","2024-02-29"],["01",""]
  ]);
  assert.equal((await table(header+row(""),{},'<cols><col min="2" max="2" hidden="true"/></cols>')).hidden,true);
});
test("formula values require explicit consent and missing or failed results never become blank evidence",async()=>{
  const withFormula=header+row("<c><f>PRIVATE_TEXT</f><v>42</v></c>");
  await assert.rejects(table(withFormula),match("formula"));
  const result=await table(withFormula,{cached:true});
  assert.deepEqual(result.table.rows,[["01","42"]]);
  assert.equal(result.formulaCount,1);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE_TEXT/);
  for(const empty of ["","<v/>"]){
    await assert.rejects(table(header+row("<c><f>1+2</f>"+empty+"</c>"),{cached:true}),match("cache"));
  }
  await assert.rejects(table(header+row('<c t="e"><v>#VALUE!</v></c>'),{cached:true}),match("cell"));
});
test("merged ranges, repeated coordinates, malformed layouts and oversized sheets fail explicitly",async()=>{
  await assert.rejects(table(header+row(""),{},'<mergeCells><mergeCell ref="A1:B1"/></mergeCells>'),match("layout"));
  await assert.rejects(table(header+row(inline("outside","C2"))),match("layout"));
  await assert.rejects(table(header+row(inline("dup","A2"))),match("layout"));
  await assert.rejects(table(header+row(inline("x","B3"))),match("layout"));
  await assert.rejects(table(header+row(inline("x","IW2"))),match("size"));
  await assert.rejects(table(header+row("","r=\"100002\"")),match("size"));
  await assert.rejects(table("<row>"+inline("a")+inline("a")+"</row>"),e=>e instanceof rt.DataError && e.code==="header");
  await assert.rejects(table(header+row('<c t="s"><v>5</v></c>')),match("cell"));
});
test("only visible worksheets can be opened, including non-ASCII names",async()=>{
  const p=parts(header+row(inline("sheet")));
  p["xl/workbook.xml"]=p["xl/workbook.xml"].replace("</sheets>",
    '<sheet name="private" state="veryHidden" r:id="s2"/></sheets>');
  const book=await open(pack(p,0));
  assert.deepEqual(book.sheets,["表 1"]);assert.equal(book.hiddenSheets,1);
  await assert.rejects(book.read("private"),match("select"));
  assert.equal((await book.read("表 1")).table.rows.length,1);
  p["xl/workbook.xml"]=p["xl/workbook.xml"].replace("<workbookPr/>",'<workbookPr date1904="true"/>');
  await assert.rejects(open(pack(p)),match("date"));
});
test("unsupported packages fail without leaking parser input, and local archives work at nonzero offsets",async()=>{
  const p=parts(header+row(inline("PRIVATE_INPUT")));
  const raw=pack(p,0);
  const data=Buffer.concat([Buffer.alloc(43),raw]).subarray(43);
  assert.equal((await (await open(data)).read()).table.rows[0][1],"PRIVATE_INPUT");
  await assert.rejects(open(data.subarray(0,-1)),match("format"));
  await assert.rejects(open(Buffer.from("not an xlsx")),match("format"));
  const damaged=Buffer.from(data);
  damaged[damaged.indexOf("PRIVATE_INPUT")]=65;
  await assert.rejects((await open(damaged)).read(),match("format"));
  await assert.rejects(archive.open(data).xml(part,64));
  for(const prefix of ['<!DOCTYPE worksheet>','<?unsupported x?>']){
    const b=await open(pack({...p,[part]:prefix+p[part]}));
    await assert.rejects(b.read(),e=>match("format")(e)&&!e.message.includes("PRIVATE_INPUT"));
  }
  await assert.rejects(open(pack({...p,"xl/vbaProject.bin":"ignored"})),match("book"));
  const k="xl/_rels/workbook.xml.rels";
  await assert.rejects(open(pack({...p,[k]:p[k].replace('Target="','TargetMode="External" Target="')})),match("book"));
});
test("150 generated sparse sheets independently round-trip across stored and deflated archives",async()=>{
  let seed=97;
  const rnd=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const values=["","001","6.00"," sample ","☀","一,二","two\nlines","🚆","🏳️‍🌈"];
  for(let i=0;i<150;i++){
    const rows=Array.from({length:1+rnd()%18},(_,r)=>[String(r+1),values[rnd()%values.length]]);
    const xml=header+rows.map(([k,v],r)=>'<row r="'+(r+2)+'">'+inline(k)+(v?inline(v):"")+'</row>').join("");
    const b=await open(pack(parts(xml),i%2?0:8));
    assert.deepEqual((await b.read()).table.rows,rows);
  }
});
