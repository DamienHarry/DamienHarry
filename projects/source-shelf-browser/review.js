"use strict";

// Resolve an anonymous research packet against the owner's local notebook.
// No filesystem, network, UI or persistent state in this module.
(function (root) {
  const inNode = typeof module === "object" && module.exports;
  const kit = inNode ? require("./shelf.js") : root.ShelfKit;
  const crypto = inNode ? require("node:crypto").webcrypto : root.crypto;
  const MAP_LIMIT = 16384;
  const REPORT_LIMIT = 4 * 1024 * 1024;
  const ANSWER_LIMIT = 160000;
  const MAX_QUOTES = 300;
  const schema = "source-shelf.return-map.v1";
  const providers = ["deepseek", "kimi"];
  const record = value => value !== null && typeof value === "object" && !Array.isArray(value);
  const digestString = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
  const id = i => "S" + (i + 1);

  function problem(code, en, zh) {
    const error = Error(en);
    error.code = code;
    error.zh = zh;
    throw error;
  }

  function invalidMap() {
    problem("map", "Choose an unedited private return map.", "请选择未修改过的本机来源对照文件。");
  }
  function invalidReport() {
    problem("report", "Use a full Duet Evidence report or a saved Deep Brain Research review.",
      "请使用 Duet Evidence 的完整报告或 Deep Brain Research 保存的复核文件。");
  }
  function wrongPacket() {
    problem("packet", "This report belongs to another packet. Check the question, text and order.",
      "报告与资料包不一致，请核对问题、摘录和排列顺序。");
  }
  function limitError() {
    problem("limit", "Use up to 300 quotes, 300 distinct unknown IDs and 160,000 characters per answer.",
      "单份回答最多 16 万个字符，整份报告最多 300 条直接引语、300 个不同的未知编号。");
  }
  async function checksum(value) {
    if (!crypto?.subtle?.digest) {
      problem("crypto", "Local checksum support is unavailable. Open the downloaded HTML in a current browser.",
        "当前环境无法核对文件，请尝试在新版浏览器中打开下载的 HTML 文件。");
    }
    const bytes = new TextEncoder().encode(JSON.stringify(value));
    const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    return Array.from(hash, n => n.toString(16).padStart(2, "0")).join("");
  }
  function noteKey(note) {
    return checksum([note.saved, note.url, note.title, note.body]);
  }
  function packetId(question, entries) {
    // Duet uses UTF-8, JSON with sorted keys and no spaces. S10 sorts before S2.
    const sorted = Array.from(entries).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    return checksum({ question, sources: Object.fromEntries(sorted) });
  }
  async function returnMap(selected, question) {
    const notes = kit.notebook(selected);
    const packet = JSON.parse(kit.evidence(notes, question, "duet"));
    const packet_sha256 = await packetId(packet.question, Object.entries(packet.sources));
    const records = await Promise.all(notes.map(noteKey));
    const body = { schema, packet_sha256, records };
    // Fingerprints detect mix-ups. They are not encryption or proof of authorship.
    return JSON.stringify({ ...body, map_sha256: await checksum(body) }, null, 2) + "\n";
  }
  async function parseMap(raw) {
    let map;
    try { map = kit.parseFile(raw, MAP_LIMIT); } catch { invalidMap(); }
    if (!record(map) || Object.keys(map).length !== 4 || map.schema !== schema ||
        !digestString(map.packet_sha256) || !digestString(map.map_sha256) ||
        !Array.isArray(map.records) || map.records.length < 1 || map.records.length > 12 ||
        !map.records.every(digestString)) invalidMap();
    const body = { schema, packet_sha256: map.packet_sha256, records: map.records };
    if (await checksum(body) !== map.map_sha256) invalidMap();
    return body;
  }

  async function findNotes(notebook, map, isCurrent) {
    const all = kit.notebook(notebook);
    const missing = new Set(map.records);
    const found = new Map();
    // Retain only selected matches. Small batches allow the UI to switch
    // projects or discard an old file load, even in a full notebook.
    for (let i = 0; i < all.length && missing.size; i += 48) {
      if (!isCurrent()) problem("cancel", "Check cancelled.", "核对已取消。");
      const block = all.slice(i, i + 48);
      const hashes = await Promise.all(block.map(noteKey));
      hashes.forEach((hash, j) => {
        if (missing.delete(hash)) found.set(hash, block[j]);
      });
    }
    if (missing.size) {
      const labels = map.records.map((hash, i) => missing.has(hash) ? id(i) : "").filter(Boolean).join(", ");
      problem("notes", "Original notes unavailable for " + labels + ". Restore the matching backup first.",
        labels + " 的原始笔记不在此处，请先恢复对应备份。");
    }
    return map.records.map(key => found.get(key));
  }

  function getAnswer(value) {
    if (typeof value !== "string" || !value.trim()) invalidReport();
    if (value.length > ANSWER_LIMIT) limitError();
    return value;
  }

  async function readReport(raw, map) {
    let data;
    try { data = kit.parseFile(raw, REPORT_LIMIT); } catch { invalidReport(); }
    if (!record(data) || !record(data.responses)) invalidReport();
    const answers = [];
    if (Object.hasOwn(data, "packet_sha256")) {
      if (!digestString(data.packet_sha256) || Object.hasOwn(data, "sources") || Object.hasOwn(data, "question"))
        invalidReport();
      if (data.packet_sha256 !== map.packet_sha256) wrongPacket();
      for (const provider of providers) {
        const section = data.responses[provider];
        if (!record(section) || Object.hasOwn(section, "draft") || Object.hasOwn(section, "peer_review"))
          invalidReport();
        answers.push({ provider, kind: "answer", text: getAnswer(section.answer) });
      }
      return { format: "duet", answers };
    }
    if (typeof data.question !== "string" || !data.question.trim() || !Array.isArray(data.sources) ||
        data.sources.length !== map.records.length) invalidReport();
    const entries = data.sources.map(row => {
      if (!record(row) || !/^S[1-9][0-9]?$/.test(row.id) || typeof row.id !== "string" ||
          row.scope !== "user excerpt" || typeof row.text !== "string" || !row.text.trim()) invalidReport();
      return [row.id, row.text];
    });
    const values = new Map(entries);
    if (values.size !== entries.length || !entries.every((_, i) => values.has(id(i)))) invalidReport();
    if (await packetId(data.question, entries) !== map.packet_sha256) wrongPacket();
    for (const kind of ["draft", "peer_review"]) {
      for (const provider of providers) {
        const section = data.responses[provider];
        if (!record(section) || Object.hasOwn(section, "answer")) invalidReport();
        answers.push({ provider, kind, text: getAnswer(section[kind]) });
      }
    }
    return { format: "research", answers, values };
  }

  // Python str.split() also considers U+001C..U+001F and NEL whitespace.
  // Preserve an offset for each UTF-16 unit, including both halves of emoji.
  const space = /[\u0009-\u000d\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]/u;
  function indexed(raw) {
    const original = Array.from(raw);
    const offsets = [];
    const parts = [];
    let gap = false;
    original.forEach((c, i) => {
      if (space.test(c)) { gap = true; return; }
      if (gap && parts.length) { parts.push(" "); offsets.push(i - 1); }
      gap = false;
      parts.push(c);
      offsets.push(i);
      if (c.length === 2) offsets.push(i);
    });
    const lines = [0];
    original.forEach((c, i) => {
      if (c === "\n" || (c === "\r" && original[i + 1] !== "\n")) lines.push(i + 1);
    });
    return { text: parts.join(""), offsets, lines };
  }
  function where(lines, start, end) {
    let lo = 0, hi = lines.length;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (lines[mid] <= start) lo = mid;
      else hi = mid;
    }
    return { line: lo + 1, column: start - lines[lo] + 1, start, end };
  }
  function matches(index, phrase) {
    if (!phrase) return [];
    const first = index.text.indexOf(phrase);
    if (first < 0) return [];
    const second = index.text.indexOf(phrase, first + 1);
    return [first, second].filter(n => n >= 0).map(n =>
      where(index.lines, index.offsets[n], index.offsets[n + phrase.length - 1] + 1));
  }
  function answerLocation(text) {
    const starts = [0];
    for (const line of text.matchAll(/\r\n?|\n/g)) starts.push(line.index + line[0].length);
    return offset => {
      const { line } = where(starts, offset, offset);
      const column = Array.from(text.slice(starts[line - 1], offset)).length + 1;
      return { line, column };
    };
  }

  function inspect(notes, answers) {
    const lookups = new Map(notes.map((note, i) => [id(i), indexed(note.body)]));
    const quotes = [], groups = [];
    const referenced = new Set(), invalid = new Set();
    for (const answer of answers) {
      const { text, kind, provider } = answer;
      const cited = new Set(), unknown = new Set();
      for (const [, key] of text.matchAll(/\[([A-Za-z][A-Za-z0-9_-]{0,39})\]/g)) {
        if (lookups.has(key)) { cited.add(key); referenced.add(key); }
        else { unknown.add(key); invalid.add(key); }
        if (invalid.size > 300) limitError();
      }
      const at = answerLocation(text);
      const start = quotes.length;
      // Same direct-quote grammar as Duet. Recompute from answer text rather
      // than trusting supplied quote_checks, offsets, cited or unused arrays.
      const direct = /["“]([^"“”\n]+)["”][\u0009-\u000d\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]*\[([A-Za-z][A-Za-z0-9_-]{0,39})\]/gu;
      for (const match of text.matchAll(direct)) {
        if (quotes.length >= MAX_QUOTES) limitError();
        const [, quote, source] = match, phrase = indexed(quote).text;
        const citedHits = lookups.has(source) ? matches(lookups.get(source), phrase) : [];
        const others = [];
        if (!citedHits.length) {
          for (const [key, index] of lookups) {
            if (key === source) continue;
            const found = matches(index, phrase);
            if (found.length) others.push({ id: key, matches: found });
          }
        }
        let state;
        if (!lookups.has(source)) state = "unknown";
        else if (citedHits.length === 1) state = "unique";
        else if (citedHits.length > 1) state = "repeated";
        else if (others.length === 1 && others[0].matches.length === 1) state = "elsewhere";
        else if (others.length) state = "ambiguous";
        else state = "missing";
        quotes.push({
          index: quotes.length + 1, source, quote, provider, kind, state,
          matches: citedHits, others, answerAt: at(match.index),
        });
      }
      groups.push({
        provider, kind, cited: [...cited].sort(), unknown: [...unknown].sort(),
        unused: [...lookups.keys()].filter(key => !cited.has(key)).sort(),
        quotes: quotes.length - start,
      });
    }
    const counts = {
      sources: notes.length, responses: groups.length, quotes: quotes.length, unique: 0, repeated: 0,
      elsewhere: 0, ambiguous: 0, missing: 0, unknown: 0, unknownIds: invalid.size,
      unused: notes.length - referenced.size, uncited: groups.filter(g => !g.cited.length).length,
    };
    for (const row of quotes) counts[row.state]++;
    counts.review = counts.quotes - counts.unique;
    return { quotes, groups, counts };
  }

  async function check(notebook, mapText, reportText, isCurrent = () => true) {
    const map = await parseMap(mapText);
    const report = await readReport(reportText, map);
    const notes = await findNotes(notebook, map, isCurrent);
    if (report.values && notes.some((note, i) => note.body !== report.values.get(id(i)))) wrongPacket();
    if (!isCurrent()) problem("cancel", "Check cancelled.", "核对已取消。");
    const review = inspect(notes, report.answers);
    return { format: report.format, notes, ...review };
  }

  function totals(result) {
    return { schema: "source-shelf.counts.v1", format: result.format, ...result.counts };
  }
  function needsReview(result) {
    const c = result.counts;
    return !!(c.review || c.unknownIds || c.uncited || !c.quotes);
  }

  function suggestions(result) {
    const cited = new Set(result.groups.flatMap(group => group.cited));
    return result.notes.map((note, index) => {
      const clean = new URL(note.url);
      clean.search = clean.hash = "";
      return {
        key: id(index), title: note.title.replace(/\s+/gu, " "),
        address: clean.href, shortened: clean.href !== note.url, cited: cited.has(id(index)),
      };
    });
  }

  // Only fields that the author has had a chance to review reach the file.
  // A saved-note date cannot establish the publication or access date.
  function bibliography(result, selection, prefix = "") {
    if (typeof prefix !== "string" || (prefix && !/^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(prefix))) {
      problem("prefix", "Use a prefix starting with a letter. Up to 32 ASCII letters, digits, hyphens or underscores.",
        "前缀以英文字母开头，最多 32 位，只用英文字母、数字、连字符和下划线。");
    }
    if (!Array.isArray(selection) || !selection.length || selection.length > result.notes.length) {
      problem("select", "Select at least one source from this packet.", "请从当前资料包中选择至少一条来源。");
    }
    const keys = new Set(result.notes.map((_, index) => id(index)));
    const seen = new Map(), repeated = [];
    const data = selection.map(row => {
      if (!record(row) || !keys.delete(row.key))
        problem("key", "Check for a repeated or unknown ID.", "请检查重复或未知的来源编号。");
      const title = typeof row.title === "string" ? row.title.trim() : "";
      if (!title || title.length > 500 || /[<>\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069\ud800-\udfff]/u.test(title)) {
        problem("title", row.key + " needs a plain title of up to 500 characters. Avoid markup or line breaks.",
          row.key + " 需要不超过 500 字符的纯文本标题，请去掉尖括号或换行。");
      }
      let url;
      try {
        if (typeof row.address !== "string" || !/^https:\/\//i.test(row.address)) throw Error();
        url = kit.sourceURL(row.address);
      } catch {
        problem("address", "Check the HTTPS address for " + row.key + ".", "请检查 " + row.key + " 的 HTTPS 地址。");
      }
      const key = prefix ? prefix + "-" + row.key : row.key;
      if (seen.has(url)) repeated.push([seen.get(url), key]);
      else seen.set(url, key);
      return { id: key, "citation-key": key, type: "webpage", title, URL: url };
    });
    const keysInText = data.map(row => "[@" + row.id + "]").join(" ");
    return { text: JSON.stringify(data, null, 2) + "\n", keysInText, repeated,
      suffix: data.some(entry => /[?#]/.test(entry.URL)) };
  }

  const api = Object.freeze({
    returnMap, check, totals, needsReview, suggestions, bibliography, MAP_LIMIT, REPORT_LIMIT,
  });
  if (inNode) module.exports = api;
  else root.ShelfReview = api;
})(globalThis);
