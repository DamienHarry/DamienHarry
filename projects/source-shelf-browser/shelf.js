"use strict";

(function (root) {
  const MAX_NOTES = 5000;
  const MAX_BYTES = 8 * 1024 * 1024;

  function validUnicode(text) {
    return typeof text === "string" && !/[\ud800-\udfff]/u.test(text);
  }

  // Match blank-string rules of both Python replay tools, including NEL.
  function hasText(text) {
    return validUnicode(text) && /[^\s\u001c-\u001f\u0085]/u.test(text);
  }

  // Validate with the native parser, then check decoded names at each level.
  // A pasted "S1" and "\u00531" must never overwrite one another.
  function parseFile(raw, maximum = MAX_BYTES) {
    if (typeof raw !== "string" || raw.length > maximum || byteSize(raw) > maximum) {
      throw Error("File too large.");
    }
    const text = raw.replace(/^\uFEFF/, "");
    let value;
    try { value = JSON.parse(text); }
    catch { throw Error("Invalid JSON."); }
    const stack = [];
    for (const token of text.matchAll(/"(?:[^"\\]|\\.)*"|[{}\[\]]/g)) {
      const chunk = token[0];
      if (chunk === "{" || chunk === "[") {
        if (stack.length >= 64) throw Error("JSON exceeds 64 levels.");
        stack.push(chunk === "{" ? new Set() : null);
      } else if (chunk === "}" || chunk === "]") stack.pop();
      else {
        const decoded = JSON.parse(chunk);
        if (!validUnicode(decoded)) throw Error("Invalid Unicode.");
        let i = token.index + chunk.length;
        while (i < text.length && /\s/.test(text[i])) i++;
        if (text[i] !== ":") continue;
        const names = stack.at(-1);
        if (!names || names.has(decoded)) throw Error("Duplicate JSON key.");
        names.add(decoded);
      }
    }
    return value;
  }

  function sourceURL(raw) {
    if (!validUnicode(raw) || raw.length > 8192 || /[\u0000-\u001f\u007f]/.test(raw)) {
      throw Error("Enter an HTTPS source URL.");
    }
    let url;
    try { url = new URL(raw); } catch { throw Error("Enter a complete HTTPS source URL."); }
    if (url.protocol !== "https:" || url.username || url.password || url.href.length > 8192) {
      throw Error("Use an HTTPS URL without embedded credentials.");
    }
    return url.href;
  }

  function makeNote(source, body, now = new Date()) {
    if (!source || !validUnicode(source.title) || source.title.includes("\0")) throw Error("Attach a source first.");
    if (!hasText(body) || body.length > 20000 || body.includes("\0")) {
      throw Error("Write a note of 1–20,000 characters.");
    }
    return {url: sourceURL(source.url), title: source.title.trim().slice(0, 500).replace(/[\ud800-\udbff]$/, ""),
            body: body.trim(), saved: now.toISOString()};
  }

  function notebook(notes) {
    if (!Array.isArray(notes) || notes.length > MAX_NOTES) throw Error("Use at most 5,000 notes.");
    return notes.map((n, i) => {
      try {
        if (typeof n.saved !== "string" || typeof n.title !== "string" ||
            n.title.length > 500 || n.title.includes("\0")) throw Error();
        const clean = makeNote(n, n.body, new Date(n.saved));
        if (clean.saved !== n.saved) throw Error();
        return clean;
      } catch {
        throw Error("Invalid note " + (i+1) + ". Check its URL, date, title and text.");
      }
    });
  }

  // Escape Markdown punctuation in titles and quotes. The only link we
  // intentionally emit is the explicitly saved HTTPS source address.
  function literal(value) {
    return value.replace(/([\\\x60*_[\]{}()#+.!<>&|~\-])/g, "\\$1");
  }

  function markdown(notes, omitSuffix = false) {
    return notebook(notes).map(note => {
      const title = literal(note.title.replace(/\s+/g, " ") || "Untitled source");
      const quote = note.body.split(/\r\n?|\n|\u2028|\u2029/).map(line => "> " + literal(line)).join("\n");
      const url = new URL(note.url);
      if (omitSuffix) { url.search = ""; url.hash = ""; }
      return "## " + title + "\n\n<" + url.href.replace(/>/g, "%3E") + ">\n\n" +
        quote + "\n\nSaved " + note.saved;
    }).join("\n\n") + "\n";
  }

  function byteSize(text) {
    return new TextEncoder().encode(text).length;
  }

  function backup(notes) {
    const result = JSON.stringify({schema: "source-shelf.backup.v1", notes: notebook(notes)}) + "\n";
    if (byteSize(result) > MAX_BYTES) throw Error("The backup would exceed 8 MiB.");
    return result;
  }

  function mergePreview(existing, raw) {
    if (typeof raw !== "string" || byteSize(raw) > MAX_BYTES) throw Error("Use a backup up to 8 MiB.");
    let packet;
    try { packet = parseFile(raw); }
    catch { throw Error("Choose a valid Source Shelf JSON backup."); }
    if (!packet || packet.schema !== "source-shelf.backup.v1") throw Error("Unrecognized backup format.");
    const incoming = notebook(packet.notes);
    const before = notebook(existing);
    const key = n => JSON.stringify([n.saved,n.url,n.title,n.body]);
    const seen = new Set(before.map(key));
    const added = [];
    for (const n of incoming) {
      const identity = key(n);
      if (seen.has(identity)) continue;
      seen.add(identity);
      added.push(n);
    }
    const notes = [...added,...before];
    backup(notes);
    return {notes, added: added.length, skipped: incoming.length - added.length};
  }

  function evidence(notes, question, format = "research") {
    if (!hasText(question) || question.length > 2000) {
      throw Error("Add a research question (1–2,000 characters).");
    }
    if (!Array.isArray(notes) || !notes.length || notes.length > 12) throw Error("Select 1–12 excerpts.");
    const selected = notebook(notes);
    let sources;
    if (format === "research") {
      sources = selected.map((n, i) => ({
        id: "S" + (i + 1), title: "Notebook excerpt " + (i + 1),
        doi: "", scope: "user excerpt", text: n.body
      }));
    } else if (format === "duet") {
      sources = Object.fromEntries(selected.map((n,i) => ["S" + (i+1), n.body]));
    } else throw Error("Choose a supported packet format.");
    const packet = {question: question.trim(), sources};
    // Leave room for Python's default JSON whitespace in Deep Brain Research.
    if (JSON.stringify(packet).length > 89000) throw Error("Choose fewer or shorter excerpts.");
    return JSON.stringify(packet, null, 2) + "\n";
  }

  const api = Object.freeze({sourceURL, makeNote, notebook, markdown, backup, mergePreview, evidence, parseFile, MAX_BYTES});
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ShelfKit = api;
})(globalThis);
