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
