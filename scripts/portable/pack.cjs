#!/usr/bin/env node
"use strict";
// Reproduce a selection from a trusted checkout. Never run the embedded apps
// or extract a candidate ZIP, even when verification fails.
const { readFileSync, writeFileSync, lstatSync } = require("node:fs");
const { join, extname } = require("node:path");
const { createHash } = require("node:crypto");
const { archive, makeFiles, unpackBase64 } = require("./zip.js");

const root = join(__dirname, "../..");
const usage = `Rebuild a browser export from this checkout (Node.js 22+, no packages).
  node scripts/portable/pack.cjs --list [--lang en|zh]
  node scripts/portable/pack.cjs --out tools.zip [--lang en|zh] [tool-id ...]
  node scripts/portable/pack.cjs --check tools.zip [--lang en|zh] [tool-id ...]

With no IDs, include all tools. Order follows the directory. Default language is
English. --out creates a new file. --check compares bytes without unzipping.
Exit codes: 0 success, 1 different archive, 2 invalid input or file error.`;
const digest = bytes => createHash("sha256").update(bytes).digest("hex");

function options(args) {
  let operation, path, lang;
  const ids = new Set();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--lang") {
      if (lang || !["en","zh"].includes(args[i+1])) throw Error("Use --lang en or --lang zh once.");
      lang = args[++i];
    } else if (["--out","--check","--list"].includes(arg)) {
      if (operation) throw Error("Choose one of --list, --out or --check.");
      operation = arg;
      if (arg !== "--list") {
        path = args[++i];
        if (!path || path.startsWith("-") || extname(path).toLowerCase() !== ".zip")
          throw Error("Give a .zip filename after "+arg+".");
      }
    } else {
      if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(arg)) throw Error("Invalid option or ID. Try --help.");
      if (ids.has(arg)) throw Error("Repeated tool ID: "+arg);
      ids.add(arg);
    }
  }
  if (!operation || (operation === "--list" && ids.size)) throw Error(usage);
  return {operation, path, zh:lang === "zh", ids};
}

function load() {
  const html = readFileSync(join(root, "offline.html"), "utf8");
  const start = '<script type="application/json" id="payload">';
  const parts = html.split(start);
  if (parts.length !== 2 || !parts[1].includes("</script>")) throw Error("Expected one toolbox payload.");
  const data = JSON.parse(parts[1].split("</script>")[0]);
  const lock = JSON.parse(readFileSync(join(__dirname, "manifest.json"), "utf8"));
  const license = readFileSync(join(root, "LICENSE"), "utf8").replace(/\r\n/g, "\n");
  if (!data.apps.length || data.directory !== license ||
      data.apps.length !== Object.keys(lock).length ||
      new Set(data.apps.map(p=>p.id)).size !== data.apps.length)
    throw Error("Toolbox manifest or license mismatch.");
  for (const p of data.apps) {
    const expected = lock[p.id];
    const raw = unpackBase64(p.data);
    if (!Object.hasOwn(lock, p.id) || expected.project !== p.repo ||
        raw.length !== expected.bytes || raw.length !== p.bytes ||
        digest(raw) !== expected.html_sha256 || p.sha256 !== expected.html_sha256 ||
        p.license !== expected.license_sha256 || !Object.hasOwn(data.licenses, p.license) ||
        digest(data.licenses[p.license]) !== p.license)
      throw Error("Toolbox and manifest disagree. Run python3 scripts/portable/build.py --check.");
  }
  return data;
}

async function main(args) {
  if (args.length === 1 && args[0] === "--help") {
    console.log(usage);
    return 0;
  }
  const {operation, path, zh, ids} = options(args);
  const data = load();
  const chosen = data.apps.filter(p=>!ids.size || ids.has(p.id));
  if (operation === "--list") {
    for (const p of chosen) console.log([p.id,p.name,zh ? p.zh : p.en].join("\t"));
    return 0;
  }
  for (const id of ids) {
    if (!chosen.some(p=>p.id === id)) throw Error("Unknown tool ID: "+id+". Try --list.");
  }
  const bytes = Buffer.from(await archive(makeFiles(chosen, data, zh)).arrayBuffer());
  if (operation === "--check") {
    const file = lstatSync(path);
    if (!file.isFile()) throw Error("Choose a regular ZIP file.");
    if (file.size !== bytes.length || !readFileSync(path).equals(bytes)) {
      console.error("Different bytes. Check your revision, tool IDs and index language.");
      console.error("Expected SHA-256  "+digest(bytes));
      return 1;
    }
  } else {
    writeFileSync(path, bytes, {flag:"wx"});
  }
  const verb = operation === "--check" ? "Verified" : "Created";
  console.log(verb+" "+path+" · "+chosen.length+" "+(chosen.length === 1 ? "tool" : "tools"));
  console.log("SHA-256  "+digest(bytes));
  return 0;
}

main(process.argv.slice(2)).then(code=>{ process.exitCode=code; }).catch(err=>{
  console.error(err.code === "EEXIST" ? "File already exists. Choose a new path or use --check." : err.message);
  process.exitCode=2;
});
