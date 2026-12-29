const test = require("node:test");
const assert = require("node:assert/strict");
const {sourceURL, makeNote, markdown} = require("./shelf.cjs");
test("preserves a source anchor and normalizes host",()=>{
  assert.equal(sourceURL("https://EXAMPLE.org/p#t"), "https://example.org/p#t");
});
test("rejects credentials and non-HTTPS schemes",()=>{
  for (const url of ["file:///tmp/note","javascript:void(0)","http://example.org","https://name:pass@example.org"]) {
    assert.throws(()=>sourceURL(url));
  }
});
test("exports source, timestamp and multiline notes",()=>{
  const n=makeNote({title:"Source A",url:"https://example.org/a"},"Line one\nLine two",new Date(0));
  assert.equal(n.saved,"1970-01-01T00:00:00.000Z");
  assert.match(markdown([n]),/> Line one\n> Line two/);
  assert.ok(markdown([n]).includes("<https://example.org/a>"));
});
test("rejects an empty note or missing page",()=>{
  assert.throws(()=>makeNote(null,"hello"));
  assert.throws(()=>makeNote({url:"https://example.org",title:"Page"},"  "));
});

const {notebook,backup,mergePreview,evidence}=require("./shelf.cjs");
const note=(id,body="Excerpt "+id)=>makeNote({
  url:"https://example.org/PRIVATE_PATH?q=PRIVATE_QUERY#PRIVATE_ANCHOR",title:"PRIVATE_TITLE"
},body,new Date(1700000000000+id));

test("both packet formats keep selected bodies and question, excluding source metadata",()=>{
  for (const fmt of ["research","duet"]) {
    const text=evidence([note(2),note(1)],"What happened?",fmt);
    assert.doesNotMatch(text,/PRIVATE|https|saved|2023/);
    const packet=JSON.parse(text);
    if(fmt==="research") {
      assert.deepEqual(packet.sources[0],{id:"S1",title:"Notebook excerpt 1",doi:"",scope:"user excerpt",text:"Excerpt 2"});
      assert.equal(packet.sources[1].id,"S2");
    } else assert.deepEqual(packet.sources,{S1:"Excerpt 2",S2:"Excerpt 1"});
  }
  assert.throws(()=>evidence([note(2)]," "));
  assert.throws(()=>evidence(Array(13).fill(note(1)),"q"));
  assert.throws(()=>evidence(Array(6).fill(note(1,"q".repeat(20000))),"q"));
});

test("preview is non-mutating and repeated imports are idempotent",()=>{
  const old=Object.freeze([Object.freeze(note(0))]);
  const packet=backup([note(1),note(0),note(1),note(2)]);
  const merged=mergePreview(old,packet);
  assert.equal(merged.added,2);
  assert.equal(merged.skipped,2);
  assert.equal(old.length,1);
  assert.deepEqual(merged.notes,[note(1),note(2),note(0)]);
  assert.equal(mergePreview(merged.notes,packet).added,0);
  assert.deepEqual(mergePreview([],"\uFEFF"+backup(merged.notes)).notes,merged.notes);
});

test("malformed backups are rejected in full, without partial merges",()=>{
  for (const change of [{url:"http://example.org"},{saved:"tomorrow"},{saved:123},
                        {body:" "},{title:"x".repeat(501)}, {url:"https://example.org/\n"}]) {
    const rows=[note(1),{...note(2),...change}];
    assert.throws(()=>mergePreview([],JSON.stringify({schema:"source-shelf.backup.v1",notes:rows})),/note 2/);
  }
  for(const text of ["null","{}","[]","broken",'{"schema":"source-shelf.backup.v1","notes":null}'])
    assert.throws(()=>mergePreview([],text));
  assert.throws(()=>notebook(Array(5001).fill(note(0))));
});

test("Markdown treats pasted markup as prose and can omit URL queries and fragments",()=>{
  const n=note(0,"![image](https://example.net/tracker)\r# title\n<script>alert(1)</script>");
  const full=markdown([n]);
  assert.ok(full.includes("PRIVATE_QUERY")&&full.includes("PRIVATE_ANCHOR"));
  const short=markdown([n],true);
  assert.doesNotMatch(short,/PRIVATE_QUERY|PRIVATE_ANCHOR|<script>|!\[image\]/);
  assert.ok(short.includes("<https://example.org/PRIVATE_PATH>"));
  assert.ok(short.includes("\n> \\# title\n"));
});

test("random restore order preserves every unique record",()=>{
  let seed=72;
  for(let round=0;round<150;round++){
    const existing=[note(0),note(1)];
    const indices=Array.from({length:30},()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)%20));
    const raw=backup(indices.map(i=>note(i)));
    const result=mergePreview(existing,raw);
    assert.equal(result.notes.length,new Set([0,1,...indices]).size);
    assert.equal(result.added+result.skipped,30);
    assert.deepEqual(mergePreview(result.notes,raw).notes,result.notes);
  }
});
