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

const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const vm = require("node:vm");
const {spawnSync} = require("node:child_process");
const {createHash} = require("node:crypto");
const {build} = require("./build.cjs");
const audit = require("./review.js");
const {parseFile} = require("./shelf.js");
const read = file => readFileSync(join(__dirname,file),"utf8");
const sampleFile = key => read("examples/" + key + ".json");
const sample = key => JSON.parse(sampleFile(key));
const notebookNotes = sample("notebook").notes;
const secret = sampleFile("private-map");
const resultFile = sampleFile("duet-report");
const group = (texts, map) => JSON.stringify({
  packet_sha256: JSON.parse(map).packet_sha256,
  responses: {deepseek: {answer:texts[0]},kimi:{answer:texts[1]}},
});

test("generated app is byte-for-byte current, offline, with content hashes for all active code", () => {
  const html = read("index.html");
  assert.ok(html === build(),"Rebuild index.html with node build.cjs");
  const policy = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
  assert.match(policy,/default-src 'none'/);
  assert.match(policy,/connect-src 'none'/);
  assert.doesNotMatch(policy,/unsafe|https:/);
  assert.doesNotMatch(html,/<script[^>]+\bsrc=|<link rel="stylesheet"|@@[A-Z]+@@/i);
  const blocks = Array.from(html.matchAll(/<(script|style)>([\s\S]*?)<\/\1>/g), m=>m[2]);
  assert.equal(blocks.length,4);
  for (const [i, block] of blocks.entries()) {
    if (i) new vm.Script(block);
    assert.ok(policy.includes("sha256-" + createHash("sha256").update(block).digest("base64")));
  }
});

test("decoded duplicate JSON names, invalid Unicode and overly deep input are refused", () => {
  assert.deepEqual(parseFile('\uFEFF[{"x":1},{"x":"🥝"}]'),[{x:1},{x:"🥝"}]);
  assert.throws(()=>parseFile('{"S1":"1","\\u00531":"2"}'),/Duplicate/);
  assert.throws(()=>parseFile('{"notes":[{"s":1,"s":2}]}'),/Duplicate/);
  assert.throws(()=>parseFile('{"k":"\\ud800"}'),/Unicode/);
  assert.throws(()=>parseFile("[".repeat(65)+"0"+"]".repeat(65)),/levels/);
  assert.throws(()=>parseFile('"声"',4),/large/);
  assert.throws(()=>mergePreview([], '{"schema":"source-shelf.backup.v1","notes":[{}],"notes":[]}'));
  assert.throws(()=>makeNote({url:"https://example.org",title:"\udc00"},"body"));
  assert.throws(()=>makeNote({url:"https://example.org",title:"Title"},"\ud800"));
  assert.equal(makeNote({url:"https://example.org",title:"a".repeat(499)+"🍎"},"body").title.length,499);
});

test("a return map records only the packet and ordered notebook checksums", async () => {
  const items = notebookNotes.slice(0,3);
  const question = sample("duet-packet").question;
  assert.equal(evidence(items,question,"duet"),sampleFile("duet-packet"));
  assert.equal(evidence(items,question,"research"),sampleFile("research-packet"));
  assert.equal(await audit.returnMap(items,question),secret);
  const data=JSON.parse(secret);
  assert.deepEqual(Object.keys(data),["schema","packet_sha256","records","map_sha256"]);
  assert.ok(data.records.length===3&&data.records.every(v=>/^[a-f0-9]{64}$/.test(v)));
  assert.equal(data.packet_sha256,sample("duet-report").packet_sha256);
  assert.doesNotMatch(secret,/calibration|control|LOCAL-ONLY|PRIVATE|recordings|15 ms|lamp|https|2026-/i);
  await assert.rejects(audit.returnMap([],question));
});

test("reconnect the exact note even if two bodies are identical and the notebook was reordered", async () => {
  assert.equal(notebookNotes[0].body,notebookNotes[3].body);
  const reordered=[...notebookNotes].reverse();
  const report=await audit.check(reordered,secret,resultFile);
  assert.deepEqual(report.notes,notebookNotes.slice(0,3));
  assert.equal(report.notes[0].url,notebookNotes[0].url);
  const other=await audit.returnMap([notebookNotes[3], ...notebookNotes.slice(1,3)],sample("duet-packet").question);
  assert.notEqual(other,secret);
  assert.equal(JSON.parse(other).packet_sha256,JSON.parse(secret).packet_sha256);
  assert.equal((await audit.check(reordered,other,resultFile)).notes[0].url,notebookNotes[3].url);
  await assert.rejects(audit.check(notebookNotes.slice(1),secret,resultFile),{code:"notes"});
});

test("the saved Duet report has two unique matches, a repetition, a misplaced line and a missing one", async () => {
  const result = await audit.check(notebookNotes, secret, resultFile);
  assert.deepEqual(result.quotes.map(row=>row.state),["elsewhere","unique","repeated","unique","missing"]);
  assert.equal(result.quotes[0].source, "S1");
  assert.deepEqual(result.quotes[0].others.map(r=>r.id), ["S2"]);
  assert.equal(result.quotes[0].others[0].matches[0].line,2);
  assert.deepEqual(result.quotes[2].matches.map(p=>p.line), [1,2]);
  assert.deepEqual(result.groups[1].unknown,["S8"]);
  assert.equal(audit.needsReview(result), true);
  assert.deepEqual(audit.totals(result), {
    schema:"source-shelf.counts.v1", format:"duet", sources:3, responses:2,
    quotes:5, unique:2, repeated:1, elsewhere:1, ambiguous:0, missing:1, unknown:0,
    unknownIds:1, unused:0, uncited:0, review:3,
  });
});

test("check both original drafts and peer critiques from Deep Brain Research", async () => {
  const report = sample("research-review");
  report.sources.reverse();
  const result = await audit.check(notebookNotes, secret, JSON.stringify(report));
  assert.equal(result.groups.length,4);
  assert.deepEqual(result.groups.map(row=>row.kind),["draft","draft","peer_review","peer_review"]);
  assert.equal(result.counts.quotes,6);
  assert.equal(result.quotes.at(-1).source,"S2");
  assert.equal(result.quotes.at(-1).provider,"kimi");
  assert.equal(result.quotes.at(-1).kind,"peer_review");
  assert.equal(result.counts.review,3);
  report.sources[0].text += " changed";
  await assert.rejects(audit.check(notebookNotes, secret, JSON.stringify(report)),{code:"packet"});
});

test("review answers directly, ignoring noisy or edited report annotations", async () => {
  const report=sample("duet-report");
  const x=report.responses.deepseek;
  x.quote_checks=[];
  x.cited=["fake"];
  x.answer='“The control stayed at 15 ms.” [S2]';
  const result=await audit.check(notebookNotes,secret,JSON.stringify(report));
  assert.deepEqual(result.groups[0].cited,["S2"]);
  assert.equal(result.quotes[0].state,"unique");
  assert.equal(result.counts.quotes,3);
  assert.doesNotMatch(JSON.stringify(audit.totals(result)),/https|2026|S2|LOCAL|lamp|question|site|sha256|deepseek/);
});

test("an edited, incomplete or oversized map stops the check", async () => {
  const original=JSON.parse(secret);
  for (const map of [
    {...original, records:[...original.records].reverse()}, {...original, packet_sha256:"0".repeat(64)},
    {...original, records:original.records.slice(1)}, {...original, records:null},
    {...original, schema:"future"}, {...original, map_sha256:true}, {...original, extra:[]},
  ]) {
    await assert.rejects(audit.check(notebookNotes,JSON.stringify(map),resultFile),{code:"map"});
  }
  await assert.rejects(audit.check(notebookNotes, " ".repeat(audit.MAP_LIMIT+1),resultFile),{code:"map"});
});

test("no stale match, including changes that preserve the excerpt", async () => {
  for (const change of [{title:"Different"},{url:"https://new.example/test"},
    {body:"Shorter"},{saved:"2026-01-01T00:00:00.000Z"}]) {
    const altered=[{...notebookNotes[0],...change},...notebookNotes.slice(1)];
    await assert.rejects(audit.check(altered,secret,resultFile), {code:"notes"});
  }
  await assert.rejects(audit.check(notebookNotes,secret,resultFile,()=>false),{code:"cancel"});
});

test("no mixed report format or different question, source order or packet", async () => {
  const altered=await audit.returnMap(notebookNotes.slice(0,3),"Other question");
  const reordered=await audit.returnMap(notebookNotes.slice(0,3).reverse(),sample("duet-packet").question);
  for (const map of [altered,reordered]) {
    for (const type of ["duet-report","research-review"]) {
      await assert.rejects(audit.check(notebookNotes,map,sampleFile(type)),{code:"packet"});
    }
  }
  for (const bad of ["", "[]", "{}", sampleFile("replay"), sampleFile("duet-packet"), sampleFile("answers"),
    resultFile.replace('"deepseek":', '"deepseek":null,"deepseek":'),
    JSON.stringify({...sample("duet-report"),sources:[]}),
    JSON.stringify({...sample("research-review"),packet_sha256:JSON.parse(secret).packet_sha256}),
    JSON.stringify({...sample("duet-report"),responses:{}})]) {
    await assert.rejects(audit.check(notebookNotes,secret,bad),{code:"report"});
  }
});

test("Unicode positions, mixed whitespace and overlapping matches use code points", async () => {
  const notes=[note(1,"🌱 ok\r\n📐 甲\t \u0085乙\r结束\nbanana")];
  const map=await audit.returnMap(notes,"Q");
  const raw=group(['first\n🧭 “甲 乙” [S1]','"ana"[S1]'],map);
  const result=await audit.check(notes,map,raw);
  assert.deepEqual(result.quotes[0].answerAt,{line:2,column:3});
  assert.deepEqual(result.quotes[0].matches,[{line:2,column:3,start:8,end:13}]);
  assert.equal(result.quotes[1].state,"repeated");
  assert.deepEqual(result.quotes[1].matches.map(row=>row.column),[2,4]);
});

test("several alternatives are flagged without choosing the first one", async () => {
  const notes=["left","same","same","ana banana"].map((text,i)=>note(i,text));
  const map=await audit.returnMap(notes, "Q");
  const raw=group(['"same" [S1] "ana" [S1]','"left"[S99]'],map);
  const result=await audit.check(notes,map,raw);
  assert.deepEqual(result.quotes.map(r=>r.state),["ambiguous","ambiguous","unknown"]);
  assert.deepEqual(result.quotes[0].others.map(row=>row.id),["S2","S3"]);
  assert.equal(result.quotes[1].others[0].matches.length,2);
  assert.equal(result.counts.unknownIds,1);
  assert.equal(result.counts.uncited,1);
});

test("no direct quotes, absent citations or too many quotes require attention", async () => {
  const texts=['"The lamp flashed" [S3]','"Baseline" [S2]'];
  const checked = pair => audit.check(notebookNotes,secret,group(pair,secret));
  assert.equal(audit.needsReview(await checked(["[S1]","[S2]"])),true);
  assert.equal(audit.needsReview(await checked(["No citation",texts[1]])),true);
  assert.equal(audit.needsReview(await checked(['"Run 3" [S1]',texts[1]])),false);
  await assert.rejects(checked(['"x" [S1] '.repeat(301),texts[1]]),{code:"limit"});
  await assert.rejects(checked(["a".repeat(160001),texts[1]]),{code:"limit"});
});

test("command-line counts, location-only rows and error exits do not echo private text", () => {
  const run=(doc, ...options)=>spawnSync(process.execPath,[
    "shelf-review.cjs","examples/notebook.json","examples/private-map.json","examples/"+doc+".json",...options],
    {cwd:__dirname,encoding:"utf8",timeout:15000});
  const compact=run("duet-report");
  assert.equal(compact.status,0);
  assert.equal(JSON.parse(compact.stdout).review,3);
  const detailed=run("research-review","--check","--rows");
  assert.equal(detailed.status,1);
  const obj=JSON.parse(detailed.stdout);
  assert.equal(obj.rows[0].others[0].id,"S2");
  assert.equal(obj.groups.length,4);
  assert.doesNotMatch(detailed.stdout,/PRIVATE|LOCAL-ONLY|https|calibra|flash|stayed|sha256/);
  const err=run("not-a-report");
  assert.equal(err.status,2);
  assert.equal(err.stdout,"");
  assert.doesNotMatch(err.stderr,/not-a-report|\.json/);
});

test("CSL exports only the selected, edited titles and addresses, with matching citation keys", async () => {
  const result=await audit.check(notebookNotes,secret,resultFile);
  const choices=audit.suggestions(result);
  assert.deepEqual(choices.map(row=>row.cited),[true,true,true]);
  assert.ok(choices.every(row=>row.shortened));
  const sources=audit.bibliography(result,choices.slice(0,2),"trial");
  assert.equal(sources.text,sampleFile("references"));
  assert.equal(sources.keysInText,"[@trial-S1] [@trial-S2]");
  assert.ok(!sources.suffix && !sources.repeated.length);
  assert.doesNotMatch(sources.text,/LOCAL|session|#reading|question|saved|2026|15 ms|flashed/);
  const publicCopy=audit.bibliography(result,[{...choices[1],title:"公开标题",url:"private",body:"excerpt"}]);
  assert.deepEqual(JSON.parse(publicCopy.text),[{
    id:"S2", "citation-key":"S2", type:"webpage", title:"公开标题", URL:"https://recorder.example/control"
  }]);
  assert.ok(!result.notes[1].title.includes("公开"));
});
test("same address is disclosed, original URL suffixes require intentional input", async () => {
  const result=await audit.check(notebookNotes,secret,resultFile);
  const choices=audit.suggestions(result);
  choices[0].address=notebookNotes[0].url;
  choices[1].address=notebookNotes[0].url;
  const refs=audit.bibliography(result,choices);
  assert.equal(refs.suffix,true);
  assert.deepEqual(refs.repeated,[["S1","S2"]]);
  assert.match(refs.text,/LOCAL-ONLY/);
  assert.equal(JSON.parse(refs.text).length,3);
});
test("do not create a misleading bibliography from invalid title, key or URL", async () => {
  const result=await audit.check(notebookNotes,secret,resultFile);
  const [first]=audit.suggestions(result);
  for(const prefix of ["_", "1","abc.def","odd key","x".repeat(33)])
    assert.throws(()=>audit.bibliography(result,[first],prefix),{code:"prefix"});
  assert.throws(()=>audit.bibliography(result,[]),{code:"select"});
  assert.throws(()=>audit.bibliography(result,[first,first]),{code:"key"});
  for(const change of [{key:"S4"},{address:"http://wrong.test"},{address:"https://secret@site.test"},
    {title:"<b>markup</b>"},{title:"  "},{title:"two\nlines"},{title:"x".repeat(501)}])
    assert.throws(()=>audit.bibliography(result,[{...first,...change}]));
});

test("reject excerpts and questions that become empty in Python", () => {
  for (const empty of ["\u0085", "\u001e \t", "\u001c\u001f\u0085"]) {
    assert.throws(()=>note(2,empty));
    assert.throws(()=>evidence([note(2)],empty,"research"));
  }
});

test("at the notebook limit the final dozen sources retain packet order", async () => {
  const all = Array.from({length:5000},(_,i)=>note(i,"reading " + i + " ms. " + "x".repeat(1370)));
  const last = all.slice(-12).reverse();
  const map = await audit.returnMap(last,"Which readings?");
  const replies = group(['"reading 4999 ms." [S1]', '"reading 4988 ms." [S12]'], map);
  const result = await audit.check(mergePreview([],backup(all)).notes,map,replies);
  assert.deepEqual(result.notes,last);
  assert.equal(result.counts.unique,2);
  assert.equal(result.counts.unused,10);
  assert.equal(audit.needsReview(result),false);
  let calls=0;
  await assert.rejects(audit.check(all,map,replies,()=>++calls<3),{code:"cancel"});
  assert.equal(calls,3);
  assert.throws(()=>backup([...all,note(5000)]),/5,000/);
});

test("unknown IDs have a distinct limit even for responses without quotes", async () => {
  const ids = Array.from({length:301},(_,i)=>"[Unknown" + i + "]");
  const reply = n => group([ids.slice(0,n).join(" "),ids[0]],secret);
  const result = await audit.check(notebookNotes, secret, reply(300));
  assert.equal(result.counts.unknownIds,300);
  assert.equal(result.counts.uncited,2);
  assert.ok(audit.needsReview(result));
  await assert.rejects(audit.check(notebookNotes, secret, reply(301)),{code:"limit"});
});
