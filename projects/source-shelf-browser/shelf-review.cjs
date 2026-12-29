#!/usr/bin/env node
"use strict";

const { openSync, fstatSync, readFileSync, closeSync } = require("node:fs");
const kit = require("./shelf.cjs");
const review = require("./review.js");
const usage = "node shelf-review.cjs BACKUP.json PRIVATE-MAP.json REPORT.json [--rows] [--check]";

function input(file, limit, role) {
  let fd;
  try {
    fd = openSync(file, "r");
    const stat = fstatSync(fd);
    if (!stat.isFile() || !stat.size || stat.size > limit) throw Error();
    const bytes = readFileSync(fd);
    if (bytes.length > limit) throw Error();
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw Error("Cannot read the " + role + ". Choose a nonempty UTF-8 file up to " + limit + " bytes.");
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

async function main(argv) {
  if (argv.length === 1 && argv[0] === "--help") {
    console.log(usage);
    return;
  }
  const [source, map, report, ...options] = argv;
  if (!report || [source, map, report].some(v => v.startsWith("--")) ||
      options.some(o => !["--rows", "--check"].includes(o)) || options.length !== new Set(options).size)
    throw Error(usage);
  const backup = input(source, kit.MAX_BYTES, "notebook backup");
  const mapText = input(map, review.MAP_LIMIT, "return map");
  const reportText = input(report, review.REPORT_LIMIT, "report");
  const notes = kit.mergePreview([], backup).notes;
  const result = await review.check(notes, mapText, reportText);
  const summary = review.totals(result);
  if (options.includes("--rows")) {
    summary.schema = "source-shelf.rows.v1";
    summary.rows = result.quotes.map(row => ({
      index: row.index, state: row.state, provider: row.provider, kind: row.kind,
      source: row.source, answerAt: row.answerAt, matches: row.matches, others: row.others,
    }));
    summary.groups = result.groups;
  }
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
  if (options.includes("--check") && review.needsReview(result)) process.exitCode = 1;
}

main(process.argv.slice(2)).catch(error => {
  process.stderr.write(error.message + "\n");
  process.exitCode = 2;
});
