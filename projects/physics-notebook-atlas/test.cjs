"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const vm=require("node:vm");
const code=readFileSync(join(__dirname,"index.html"),"utf8").split("<script>")[1].split("</script>")[0];
new vm.Script(code);
const {parseNotes,studyPath,checklist,dotGraph,demo}=vm.runInNewContext(
  code.slice(0,code.indexOf("let model="))+"\n({parseNotes,studyPath,checklist,dotGraph,demo})"
);

test("the demo builds a minimal ordered path and leaves the unrelated card out",()=>{
  const graph=parseNotes("\uFEFF"+demo.replace(/\n/g,"\r\n"));
  assert.deepEqual(Array.from(studyPath(graph,"双缝条纹间距")),["相干叠加","光程差","双缝条纹间距"]);
  assert.equal(graph.depth.get("双缝条纹间距"),1);
  assert.doesNotMatch(checklist(graph,"双缝条纹间距"),/课堂示例|条纹对比度|可见度/);
  assert.match(dotGraph(graph),/"光程差" -> "双缝条纹间距";/);
});
test("incomplete declarations, missing prerequisites, duplicate names and cycles fail",()=>{
  for(const text of ["","\n#\n","text","# A\n# A","# B\n@needs","# B\n@source","# A\n@needs unknown",
    "# A\n@needs B\n# B\n@needs C\n# C\n@needs B",Array.from({length:81},(_,k)=>"# T"+k).join("\n")])
    assert.throws(()=>parseNotes(text));
  assert.throws(()=>parseNotes("# T\n"+"a".repeat(1000000)),/1,000,000/);
  assert.throws(()=>studyPath(parseNotes("# T"),"missing"));
});
test("duplicate dependencies collapse, literal labels remain inert and bodies stay private",()=>{
  const text='# ![image](sample)\nTOP SECRET\n@source PRIVATE\n# a"b\x60\n@needs ![image](sample)\n@needs ![image](sample)';
  const g=parseNotes(text);
  const md=checklist(g,'a"b\x60');
  assert.equal((dotGraph(g).match(/ -> /g)||[]).length,1);
  assert.ok(dotGraph(g).includes('a\\"b'));
  assert.ok(md.includes("- [ ] \x60 ![image](sample) \x60"));
  assert.ok(md.includes("- [ ] \x60\x60 a\"b\x60 \x60\x60"));
  assert.doesNotMatch(md,/SECRET|PRIVATE/);
});
test("200 generated acyclic graphs contain exactly the unique transitive prerequisites in order",()=>{
  let seed=5443;
  const rand=n=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)%n);
  for(let k=0;k<200;k++){
    const edges=[];
    for(let i=0;i<36;i++)edges.push(Array.from({length:i?rand(6):0},()=>rand(i)));
    const text=edges.map((pre,i)=>["# n"+i,...pre.map(p=>"@needs n"+p)].join("\n")).reverse().join("\n");
    const g=parseNotes(text), target=rand(36), expected=new Set([target]);
    for(let i=target;i>=0;i--)if(expected.has(i))for(const p of edges[i])expected.add(p);
    const order=Array.from(studyPath(g,"n"+target),id=>Number(id.slice(1)));
    assert.equal(order.length,expected.size);assert.deepEqual(new Set(order),expected);
    for(const i of order)for(const p of edges[i])assert.ok(order.indexOf(p)<order.indexOf(i));
  }
});
