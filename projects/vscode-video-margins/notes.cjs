"use strict";
const { TextDecoder } = require("node:util");

const MAX_NOTE_MS = 604800000;
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_NOTES = 5000;
const VERSION = "video-margins/1";

function validNote(ms, text) {
  if (!Number.isSafeInteger(ms) || ms < 0 || ms > MAX_NOTE_MS ||
      typeof text !== "string" || !text.trim() || text.length > 5000 ||
      /[\0-\x08\x0b\x0c\x0e-\x1f\x7f\uD800-\uDFFF]/u.test(text)) {
    throw Error("Use 1–5,000 characters and a timestamp within the first seven days.");
  }
  return { ms, text: text.replace(/\r\n?/g, "\n").trim() };
}

function duration(ms) {
  if (!Number.isSafeInteger(ms) || ms <= 0) {
    throw Error("Wait for video metadata before using a backup.");
  }
  return ms;
}

function checkedNotes(entries) {
  if (!Array.isArray(entries) || entries.length > MAX_NOTES) {
    throw Error("A workspace can store up to 5,000 notes per video.");
  }
  return entries.map(n => validNote(n?.ms, n?.text)).sort((a,b) => a.ms - b.ms);
}

function encode(entries, durationMs) {
  const end = duration(durationMs);
  const rows = checkedNotes(entries).map(({ms,text}) => {
    if (ms >= end) throw Error("A note is outside this video's duration. Nothing changed.");
    return [ms,text];
  });
  // Arrays keep the only fields needed for a portable copy, in a fixed order.
  const bytes = Buffer.from(JSON.stringify([VERSION,end,rows], null, 2) + "\n", "utf8");
  if (bytes.length > MAX_BYTES) throw Error("This notes backup exceeds 4 MiB.");
  return bytes;
}

function decode(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.byteLength > MAX_BYTES) {
    throw Error("Choose a Video Margins JSON backup up to 4 MiB.");
  }
  let body;
  try {
    body = JSON.parse(new TextDecoder("utf-8", {fatal:true}).decode(bytes));
  } catch {
    throw Error("Cannot read a UTF-8 JSON backup.");
  }
  if (!Array.isArray(body) || body.length !== 3 || body[0] !== VERSION ||
      !Array.isArray(body[2]) || body[2].length > MAX_NOTES) {
    throw Error("Unsupported backup. Choose a video-margins/1 file.");
  }
  const end = duration(body[1]);
  const notes = body[2].map(row => {
    if (!Array.isArray(row) || row.length !== 2 || !Number.isSafeInteger(row[0]) || row[0] >= end) {
      throw Error("This backup contains an invalid timestamp or note.");
    }
    return validNote(row[0],row[1]);
  });
  return {durationMs:end, notes};
}

// Multiset union: a repeated note in one recording is intentional. Importing
// that recording a second time should not double any of its notes.
function prepareMerge(current, bytes, durationMs) {
  const dest = duration(durationMs);
  const incoming = decode(bytes);
  const merged = checkedNotes(current);
  const counts = new Map();
  const key = n => JSON.stringify([n.ms,n.text]);
  for (const n of merged) counts.set(key(n), (counts.get(key(n)) || 0) + 1);
  let present = 0;
  for (const n of incoming.notes) {
    const id = key(n), remaining = counts.get(id) || 0;
    if (remaining) {
      counts.set(id,remaining-1);
      present++;
    } else merged.push(n);
  }
  // Re-check combined size and the destination timeline before offering to save.
  encode(merged,dest);
  return { notes:merged.sort((a,b) => a.ms - b.ms),
           added:incoming.notes.length-present, present,
           sourceDuration:incoming.durationMs, targetDuration:dest };
}

function stamp(ms) {
  const pad = n => String(n).padStart(2,"0");
  return pad(Math.floor(ms / 3600000)) + ":" + pad(Math.floor(ms / 60000) % 60) +
    ":" + pad(Math.floor(ms / 1000) % 60) + "." + String(ms % 1000).padStart(3,"0");
}

function vtt(notes,endMs) {
  const groups = new Map();
  for (const n of checkedNotes(notes)) {
    if (!groups.has(n.ms)) groups.set(n.ms,[]);
    groups.get(n.ms).push(n.text);
  }
  const cues = [...groups], blocks = ["WEBVTT"];
  for (const [i,[start,lines]] of cues.entries()) {
    const end = Math.min(start+3000, cues[i+1]?.[0] ?? Infinity,
                         Number.isFinite(endMs) ? endMs : Infinity);
    if (end <= start) continue;
    const safe = lines.map(s => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
                                 .replace(/\n(?:[ \t]*\n)+/g,"\n"));
    blocks.push(stamp(start)+" --> "+stamp(end)+"\n"+safe.join("\n"));
  }
  return blocks.join("\n\n")+"\n";
}

function markdown(name,notes) {
  // Fenced blocks display brackets, HTML, remote image syntax and tables as plain text.
  const rows = checkedNotes(notes).map(note => {
    const longest = Math.max(2, ...(note.text.match(/~+/g) || []).map(run => run.length));
    const fence = "~".repeat(longest + 1);
    return "## "+stamp(note.ms)+"\n\n"+fence+"text\n"+note.text+"\n"+fence;
  });
  const title = name.replace(/[\r\n]/g," ").replace(/[\\`*_{}\[\]()#+.!<>|~&]/g,"\\$&");
  return "# "+title+"\n\n"+rows.join("\n\n")+"\n";
}

module.exports = { encode, decode, validNote, prepareMerge, stamp, vtt, markdown, MAX_BYTES };
