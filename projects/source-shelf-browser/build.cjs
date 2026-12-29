"use strict";
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");

const path = name => join(__dirname, name);
const read = name => readFileSync(path(name), "utf8").replace(/\r\n/g, "\n");
const example = name => JSON.parse(read("examples/" + name + ".json"));
const hash = data => "'sha256-" + createHash("sha256").update(data).digest("base64") + "'";

function build() {
  const parts = {
    CSS: read("style.css"),
    SHELF: read("shelf.js"),
    REVIEW: read("review.js"),
    RENDERER: read("renderer.js"),
    EXAMPLES: JSON.stringify({
      notebook: example("notebook"), map: example("private-map"),
      research: example("research-review"), duet: example("duet-report"),
    }).replace(/</g, "\\u003c"),
  };
  const scripts = [parts.SHELF, parts.REVIEW, parts.RENDERER];
  if (scripts.some(s => /<\/script/i.test(s)) || /<\/style/i.test(parts.CSS)) throw Error("Unexpected closing tag.");
  parts.CSP = "default-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; " +
    "img-src data:; connect-src 'none'; script-src " + scripts.map(hash).join(" ") + "; style-src " + hash(parts.CSS);
  return read("src/page.html").replace(/@@([A-Z]+)@@/g, (_, key) => {
    if (!Object.hasOwn(parts, key)) throw Error("Missing " + key);
    return parts[key];
  });
}
if (require.main === module) {
  const check = process.argv[2] === "--check";
  if (process.argv.length !== (check ? 3 : 2)) throw Error("Usage: node build.cjs [--check]");
  const html = build();
  if (check) {
    if (readFileSync(path("index.html"), "utf8") !== html) throw Error("Run node build.cjs to rebuild index.html.");
  } else writeFileSync(path("index.html"), html);
  console.log(check ? "Verified" : "Built", "index.html", Buffer.byteLength(html), "bytes");
}
module.exports = { build };
