"use strict";

function sourceURL(raw) {
  if (typeof raw !== "string" || raw.length > 8192) throw Error("Enter an HTTPS source URL.");
  let url;
  try { url = new URL(raw); } catch { throw Error("Enter a complete HTTPS source URL."); }
  if (url.protocol !== "https:" || url.username || url.password) {
    throw Error("Use an HTTPS URL without embedded credentials.");
  }
  return url.href;
}

function makeNote(source, body, now = new Date()) {
  if (!source || typeof source.title !== "string") throw Error("Open a source first.");
  if (typeof body !== "string" || !body.trim() || body.length > 20000) {
    throw Error("Write a note of 1–20,000 characters.");
  }
  return {url: sourceURL(source.url), title: source.title.trim().slice(0, 500),
          body: body.trim(), saved: now.toISOString()};
}

function markdown(notes) {
  return notes.map(note => {
    const title = note.title.replace(/\s+/g, " ") || "Untitled source";
    const quote = note.body.split(/\r?\n/).map(line => "> " + line).join("\n");
    return "## " + title + "\n\n<" + note.url.replace(/>/g, "%3E") + ">\n\n" +
      quote + "\n\nSaved " + note.saved;
  }).join("\n\n") + "\n";
}

module.exports = {sourceURL, makeNote, markdown};
