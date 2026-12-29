"use strict";

(() => {
  const get = id => document.getElementById(id);
  const kit = window.ShelfKit, audit = window.ShelfReview;
  const key = "source-shelf-notes-v1";
  const desktop = !!window.shelf;
  const hosted = !desktop && (location.hostname === "damienharry.github.io" || location.protocol === "blob:");
  const temporary = !desktop && (hosted || location.hash === "#temp");
  const example = JSON.parse(get("fixtures").textContent);
  const selection = new Set();
  let demo = !desktop && ((hosted && location.hash !== "#temp") || ["#review", "#review-zh"].includes(location.hash));
  let zh = /^zh\b/i.test(navigator.language) || location.hash === "#review-zh";
  let checking = demo, useCritiques = false;
  let source = null, notes = [], original = null, paused = false, saving = false, loaded = false;
  let limit = 50, pending = null, readTicket = 0, draft = null, mapPreview = "";
  let references = [], csl = null;
  let job = 0, busy = false, result = null, filter = "", current = 0, lastStatus = null;

  const t = (en, cn) => zh ? cn : en;
  const set = (name, value) => { get(name).textContent = value; };
  const el = (tag, cls = "", text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (cls, value, fn) => {
    const node = el("button", cls, value);
    node.type = "button";
    node.addEventListener("click", fn);
    return node;
  };
  const shortcut = (text, n) => {
    const chars = Array.from(text);
    return chars.length > n ? chars.slice(0, n - 1).join("") + "…" : text;
  };
  const pressed = (node, flag) => node.setAttribute("aria-pressed", String(flag));
  const name = note => note.title || t("Untitled source", "未命名来源");
  const ready = () => loaded && !paused;
  const phrases = Array.from(document.querySelectorAll("[data-zh]"), n => [n, n.textContent]);
  const labels = Array.from(document.querySelectorAll("[data-label]"), n => [n, n.getAttribute("aria-label")]);
  const hints = Array.from(document.querySelectorAll("[data-hint]"), n => [n, n.placeholder]);

  function report(en = "", cn = "", error = false) {
    lastStatus = en ? [en, cn, error] : null;
    set("status", t(en, cn || en));
    get("status").classList.toggle("error", error);
  }
  function localError(err) {
    if (!zh) return err.message;
    if (err.zh) return err.zh;
    const s = String(err.message || "");
    if (/HTTPS|URL/.test(s)) return "请输入完整的 HTTPS 来源网址，不能含账号或密码。";
    if (/Invalid note /.test(s)) return "备份中的笔记无效，请检查日期、标题、正文和网址。";
    if (/Attach a source/.test(s)) return "请先关联已打开的网页。";
    if (/Write a note/.test(s)) return "笔记内容需为 1 至 20,000 个字符。";
    if (/research question/.test(s)) return "请输入 1 至 2,000 个字符的研究问题。";
    if (/fewer or shorter/.test(s)) return "资料包过大，请缩短或减少摘录。";
    if (/5,000/.test(s)) return "最多保留 5,000 条笔记。";
    if (/8 MiB/.test(s)) return "备份最大为 8 MiB。";
    if (/storage space/.test(s)) return "保存失败，现有笔记未变动。请确认设备有足够的存储空间。";
    if (/backup/.test(s)) return "请选择有效的 Source Shelf 备份。";
    if (/open page|Open a source/.test(s)) return "请先在阅读器里打开网页，等待加载完成。";
    return "操作未完成，请检查文件格式、内容和可用空间。";
  }
  function action(id, callback, eventType = "click") {
    get(id).addEventListener(eventType, async event => {
      event.preventDefault();
      try { await callback(); }
      catch (err) { report(err.message, localError(err), true); }
    });
  }
  function download(text, filename, type = "application/json") {
    const url = URL.createObjectURL(new Blob([text], { type: type + ";charset=utf-8" }));
    const a = el("a");
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function problem(en, cn) {
    const err = Error(en);
    err.zh = cn;
    throw err;
  }
  async function fileText(file, max) {
    if (!file?.size || file.size > max)
      problem("The selected file is empty or too large.", "所选文件为空或超出大小限制。");
    try { return new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()); }
    catch { problem("Could not read this UTF-8 file.", "无法读取该文件，请使用 UTF-8 编码。"); }
  }
  function pause() {
    paused = true;
    closeMerge();
    invalidate();
    if (!demo) clearResult();
    for (const id of ["save", "restore", "confirm"]) get(id).disabled = true;
    if (!demo) report("Stored notes changed or could not be read. Editing is paused. Reopen this notebook.",
      "笔记在别处被更改或无法读取，已暂停编辑。请重新打开笔记本。", true);
  }
  function initNotebook() {
    if (loaded) return;
    loaded = true;
    if (!temporary) {
      try {
        original = localStorage.getItem(key);
        notes = kit.notebook(original === null ? [] : kit.parseFile(original));
      } catch { pause(); }
      window.addEventListener("storage", e => { if (e.key === key || e.key === null) pause(); });
    }
    drawNotebook();
  }
  function sameStorage() {
    if (temporary) return true;
    try { return localStorage.getItem(key) === original; } catch { return false; }
  }
  function closeMerge() {
    readTicket++;
    pending = null;
    get("merge").hidden = true;
    set("summary", "");
  }
  function persist(next) {
    if (!ready() || !sameStorage()) { pause(); return false; }
    kit.backup(next);
    if (!temporary) {
      const encoded = JSON.stringify(next);
      try { localStorage.setItem(key, encoded); }
      catch { throw Error("Could not save this change. Your current notes were kept. Check storage space."); }
      original = encoded;
    }
    notes = next;
    closeMerge();
    if (!demo) clearResult();
    return true;
  }
  function invalidate() {
    draft = null;
    mapPreview = "";
    get("packet").hidden = true;
    set("json", "");
    get("downloadMap").disabled = get("usePreview").disabled = true;
    if (!demo) clearResult();
  }
  function selectedList() {
    const count = selection.size;
    set("selected", zh ? "已选 " + count + " / 12" : count + " of 12 selected");
    get("deselect").disabled = !count;
    get("preview").disabled = !count || paused;
    const list = get("selection");
    list.replaceChildren();
    const ordered = [...selection];
    function change(at, delta) {
      const next = at + delta;
      if (next < 0 || next >= count || paused) return;
      const [item] = ordered.splice(at, 1);
      if (delta) ordered.splice(next, 0, item);
      selection.clear();
      ordered.forEach(n => selection.add(n));
      syncSelection();
      if (!delta) render();
      const moved = list.children[Math.min(next, selection.size - 1)];
      const same = moved?.querySelector(delta < 0 ? ".up" : delta > 0 ? ".down" : ".remove");
      (same && !same.disabled ? same : moved?.querySelector("summary") || get("search")).focus();
      if (delta) report("Moved S" + (at + 1) + " to S" + (next + 1) + ". Preview again.",
        "已将 S" + (at + 1) + " 移到 S" + (next + 1) + "，请重新预览。");
      else report("Removed S" + (at + 1) + " from the selection. The note is unchanged.",
        "已从所选列表移除 S" + (at + 1) + "，原始笔记保留。");
    }
    ordered.forEach((note, at) => {
      const row = el("li"), controls = el("div", "inline"), key = "S" + (at + 1);
      const info = el("details", "pickInfo");
      const summary = el("summary", "", shortcut(name(note), 80) + " · " + new URL(note.url).hostname);
      info.append(summary, el("small", "address", note.saved + " · " + note.url),
        el("p", "fullNote", note.body));
      const content = el("div", "pickContent");
      content.append(info, el("p", "pickPreview", shortcut(note.body, 112)));
      for (const [cls, delta, symbol, en, cn] of [
        ["up", -1, "↑", "Move " + key + " up", "上移 " + key],
        ["down", 1, "↓", "Move " + key + " down", "下移 " + key],
        ["remove", 0, "×", "Deselect " + key, "取消选择 " + key],
      ]) {
        const control = button("quiet " + cls, symbol, () => change(at, delta));
        control.title = t(en, cn);
        control.setAttribute("aria-label", control.title);
        control.disabled = paused || at + delta < 0 || at + delta >= count;
        controls.append(control);
      }
      row.append(el("span", "key", key), content, controls);
      list.append(row);
    });
  }
  function syncSelection() { invalidate(); selectedList(); }
  function render() {
    const list = get("notes");
    list.replaceChildren();
    const term = get("search").value.normalize("NFKC").trim().toLowerCase();
    const matches = notes.filter(n => !term ||
      [n.title, n.url, n.body].join(" ").normalize("NFKC").toLowerCase().includes(term));
    set("count", zh ? matches.length + " / " + notes.length + " 条" : matches.length + " of " + notes.length + " notes");
    for (const n of matches.slice(0, limit)) {
      const row = el("li"), label = el("label"), check = el("input");
      check.type = "checkbox";
      check.checked = selection.has(n);
      check.addEventListener("change", () => {
        if (check.checked && selection.size >= 12) {
          check.checked = false;
          report("Choose up to 12 notes per packet.", "每份资料包最多 12 条。", true);
          return;
        }
        if (check.checked) selection.add(n); else selection.delete(n);
        syncSelection();
      });
      label.append(check, el("span", "", name(n)));
      row.append(label, el("p", "", n.body), el("small", "", n.saved.slice(0, 10) + " · " + n.url));
      list.append(row);
    }
    if (!matches.length) {
      list.append(el("li", "empty", notes.length ? t("No notes match this search.", "没有匹配的笔记。") :
        t("Save a passage or restore a backup below.", "保存一条摘录，或从下方恢复备份。")));
    }
    get("more").hidden = matches.length <= limit;
    get("export").disabled = get("backup").disabled = !notes.length;
  }
  function showPending() {
    if (!pending) return;
    const { added, skipped } = pending;
    set("summary", t(added + " new · " + skipped + " duplicates skipped. Current notes will be kept.",
      "新增 " + added + " 条，跳过重复项 " + skipped + " 条。保留原有笔记。"));
    get("merge").hidden = false;
    get("confirm").disabled = !added;
  }
  function drawNotebook() {
    get("manual").hidden = desktop;
    get("capture").hidden = get("reader").hidden = !desktop;
    set("source", source ? name(source) + " · " + source.url : desktop ?
      t("Attach the open page before saving. The address stays fixed until the next capture.",
        "保存前请关联阅读器中的网页。已关联的地址会保留到下次采集。") :
      t("This notebook does not open the address.", "笔记本不会访问该网址。"));
    set("storage", temporary ? t("Until reload. Keep a backup.", "刷新后清空，请保存备份。") :
      t("Saved in this notebook on this device", "保存在此设备的本机笔记本中"));
    render();
    selectedList();
    showPending();
  }

  action("open", async () => {
    if (!desktop) { get("title").focus(); return; }
    await window.shelf.open(get("url").value);
    report("Reader opened. Attach the page when ready.", "阅读器已打开，网页加载后可关联。");
  }, "submit");
  action("capture", async () => {
    source = await window.shelf.capture();
    set("source", name(source) + " · " + source.url);
    report("Source attached to this note.", "已将来源关联到当前笔记。");
  });
  action("save", async () => {
    if (saving || !ready()) return;
    const text = get("body").value;
    saving = true;
    try {
      const note = desktop ? await window.shelf.build(source, text) :
        kit.makeNote({ url: get("url").value, title: get("title").value }, text);
      if (!persist([note, ...notes])) return;
      if (get("body").value === text) get("body").value = "";
      get("search").value = "";
      limit = 50;
      render();
      if (!demo) {
        if (temporary) report("Added for this session. Save a backup before reloading.", "已加入本次会话，刷新前请保存备份。");
        else report("Saved on this device.", "已保存到此设备。");
      }
    } finally { saving = false; }
  });
  action("export", () => download(kit.markdown(notes, get("omit").checked), "source-shelf.md", "text/markdown"));
  action("backup", () => download(kit.backup(notes), "source-shelf.backup.json"));
  action("restore", async () => {
    const file = get("restore").files[0];
    get("restore").value = "";
    closeMerge();
    const token = readTicket;
    if (!file || paused) return;
    let text;
    try { text = await fileText(file, kit.MAX_BYTES); }
    catch (err) { if (token === readTicket) throw err; return; }
    if (token !== readTicket || paused) return;
    pending = kit.mergePreview(notes, text);
    showPending();
    report("Backup checked. No changes yet.", "已检查备份，尚未改动笔记。");
  }, "change");
  action("confirm", () => {
    if (!pending?.added || paused) return;
    const { added, notes: next } = pending;
    if (!persist(next)) return;
    selection.clear();
    syncSelection();
    get("search").value = "";
    limit = 50;
    render();
    report("Merged " + added + " new notes.", "已合并 " + added + " 条新笔记。");
  });
  action("cancel", () => { closeMerge(); report("No changes made.", "未改动笔记。"); });
  action("deselect", () => { selection.clear(); syncSelection(); render(); });
  action("more", () => { limit += 50; render(); });
  action("preview", async () => {
    invalidate();
    if (!ready() || !sameStorage()) { pause(); return; }
    const chosen = [...selection], question = get("question").value, format = get("format").value;
    const packet = kit.evidence(chosen, question, format);
    const pendingDraft = { packet, format };
    draft = pendingDraft;
    set("json", packet);
    get("packet").hidden = false;
    report("Review the exact file below before downloading.", "下载前请检查下方文件中的全部内容。");
    try {
      const map = await audit.returnMap(chosen, question);
      if (pendingDraft !== draft) return;
      draft.map = map;
      get("downloadMap").disabled = get("usePreview").disabled = false;
    } catch (error) {
      if (!demo && pendingDraft === draft) report(error.message, localError(error), true);
    }
  });
  action("download", () => {
    if (draft) download(draft.packet, draft.format + "-packet.json");
  });
  action("downloadMap", () => {
    if (draft?.map) download(draft.map, "KEEP-PRIVATE.return-map.json");
  });
  action("usePreview", () => {
    if (!draft?.map) return;
    get("mapFile").value = "";
    get("reportFile").value = "";
    mapPreview = draft.map;
    show(true, false);
  });
  get("question").addEventListener("input", invalidate);
  get("format").addEventListener("change", invalidate);
  get("search").addEventListener("input", () => { limit = 50; render(); });

  const stateLabels = {
    unique: ["One match", "唯一匹配"], elsewhere: ["Other note", "另一条笔记"],
    repeated: ["Repeated", "多处重复"], missing: ["Not found", "未找到"],
    ambiguous: ["Several options", "多个候选"], unknown: ["Unknown ID", "未知编号"],
  };
  const reason = {
    unique: ["The words occur once in the cited note.", "在所引笔记中找到一处。"],
    elsewhere: ["Absent from the cited note. Another note has one match. Check both before changing the citation.",
      "所引笔记中没有这句话。另一条笔记中有唯一匹配，更换编号前请对照两份原文。"],
    repeated: ["At least two matches in the cited note. Compare the first two in context.",
      "所引笔记中至少出现两次，请对照前两处上下文。"],
    missing: ["These exact words do not appear in the selected passages. Check the wording or mark a paraphrase.",
      "本次所选的摘录中没有这句原话，请核对措辞或标为转述。"],
    ambiguous: ["Absent from the cited note. Other passages have several possible matches.",
      "所引笔记中没有这句话，在其他摘录中有多个候选位置。"],
    unknown: ["This source ID is outside the selected packet. Other matches cannot establish the intended source.",
      "资料包中没有这个来源编号。即使其他摘录有相同文字，也无法确定原本想引用哪一条。"],
  };
  const kind = row => row.kind === "draft" ? t("draft", "初稿") :
    row.kind === "peer_review" ? t("critique", "互评") : t("answer", "回答");
  const author = row => (row.provider === "deepseek" ? "DeepSeek" : "Kimi") + " · " + kind(row);
  const loc = p => zh ? "第 " + p.line + " 行，第 " + p.column + " 列" : "Line " + p.line + ", column " + p.column;
  const counted = (n, noun, cn) => zh ? n + cn : n + " " + noun + (n === 1 ? "" : "s");

  function clearResult() {
    job++;
    result = null;
    references = [];
    get("bibliography").open = false;
    get("prefix").value = "";
    get("refRows").replaceChildren();
    clearBibliography();
    busy = false;
    filter = "";
    current = 0;
    get("results").hidden = get("countsOnly").hidden = true;
    get("coverage").open = false;
    for (const id of ["overviewHeading", "linked", "breakdown", "quoteList", "citations", "coverageHint",
      "detail", "visibleCount", "reviewStatus"]) get(id).replaceChildren();
    readyToCheck();
  }
  function readyToCheck() {
    const preview = !!mapPreview;
    get("runCheck").disabled = !ready() || busy || !notes.length || !get("reportFile").files.length ||
      (!preview && !get("mapFile").files.length);
    set("mapStatus", preview ? t("Using this session’s preview. Choose a file to replace it.",
      "使用本次预览中的对照关系，选取文件可替换。") :
      t("Use the map saved with the packet.", "选择准备资料包时保存的对照文件。"));
    set("needNotes", paused ? t("Editing paused. Reopen the original notebook.", "编辑已暂停，请重新打开原笔记本。") :
      notes.length ? t("Only original, unchanged notes can be linked. No addresses will be visited.",
        "只匹配未改动的原始笔记。不会访问笔记中的网址。") :
      t("Open Notebook and restore its JSON backup first.", "请先在笔记本里恢复 JSON 备份。"));
  }
  async function runCheck() {
    clearResult();
    const token = job, isSample = demo;
    const live = () => token === job && demo === isSample;
    busy = true;
    readyToCheck();
    set("reviewStatus", t("Checking local sources…", "正在核对本机来源…"));
    try {
      if (!isSample && (!ready() || !sameStorage())) { pause(); return; }
      const saved = isSample ? example.notebook.notes : notes;
      const map = isSample ? JSON.stringify(example.map) :
        mapPreview || await fileText(get("mapFile").files[0], audit.MAP_LIMIT);
      if (!live()) return;
      const reportText = isSample ? JSON.stringify(useCritiques ? example.research : example.duet) :
        await fileText(get("reportFile").files[0], audit.REPORT_LIMIT);
      if (!live()) return;
      const reviewed = await audit.check(saved, map, reportText, live);
      if (!live()) return;
      if (!isSample && !sameStorage()) { pause(); return; }
      result = reviewed;
      references = audit.suggestions(reviewed).map((entry, i) => ({ ...entry, on: isSample && i < 2 }));
      get("prefix").value = isSample ? "trial" : "";
      const firstAttention = reviewed.quotes.find(row => row.state !== "unique");
      current = firstAttention?.index || 1;
      set("reviewStatus", "");
      renderCheck();
      if (!isSample) get("overviewHeading").focus();
    } catch (err) {
      if (!live()) return;
      clearResult();
      if (isSample) report(err.message, localError(err), true);
      else set("reviewStatus", localError(err));
    } finally {
      if (live()) {
        busy = false;
        readyToCheck();
      }
    }
  }
  action("resetReview", () => {
    mapPreview = "";
    for (const id of ["mapFile", "reportFile"]) get(id).value = "";
    clearResult();
  });
  action("mapFile", () => { mapPreview = ""; clearResult(); }, "change");
  action("reportFile", clearResult, "change");
  action("runCheck", runCheck);
  action("countsOnly", () => {
    if (result) download(JSON.stringify(audit.totals(result), null, 2) + "\n", "source-shelf-counts.json");
  });
  function visibleQuotes() {
    return result.quotes.filter(row => !filter || row.state === filter);
  }
  function showCoverage() {
    const holder = get("citations");
    holder.replaceChildren();
    const formatIds = keys => keys.length ? keys.map(k => "[" + k + "]").join(" ") : "—";
    for (const group of result.groups) {
      const section = el("section", "coverageCell");
      section.append(el("h3", "", author(group)));
      for (const [caption, keys] of [[t("Cited", "已引用"), group.cited], [t("Not cited", "未引用"), group.unused],
        [t("Unknown", "未知"), group.unknown]]) {
        const row = el("p");
        row.append(el("span", "hint", caption + "　"), el("span", "mono", formatIds(keys)));
        section.append(row);
      }
      holder.append(section);
    }
    const unexpected = Array.from(new Set(result.groups.flatMap(g => g.unknown)));
    const rows = [];
    if (unexpected.length) rows.push(t("Unknown source ID", "未知来源编号") + " " +
      unexpected.slice(0, 5).map(k => "[" + k + "]").join(" ") + (unexpected.length > 5 ? " …" : ""));
    if (result.counts.uncited) rows.push(t("Responses without a valid citation", "没有有效来源的回答") +
      " · " + result.counts.uncited);
    set("coverageHint", rows.join("　/　"));
  }

  function renderBreakdown() {
    const holder = get("breakdown");
    holder.replaceChildren();
    for (const state of ["", ...Object.keys(stateLabels)]) {
      const n = state ? result.counts[state] : result.counts.quotes;
      if (!n && state) continue;
      const option = button("category " + state, "", () => {
        filter = filter === state ? "" : state;
        current = visibleQuotes()[0]?.index ?? 0;
        renderBreakdown();
        renderList();
        renderDetail();
        get("breakdown").querySelector('[aria-pressed="true"]').focus({ preventScroll: true });
      });
      option.dataset.state = state;
      pressed(option, filter === state);
      const title = state ? t(...stateLabels[state]) : t("All quotes", "全部引语");
      if (state) option.append(el("i", "dot"));
      option.append(title, el("b", "figure", String(n)));
      holder.append(option);
    }
  }
  function renderList() {
    const list = get("quoteList"), rows = visibleQuotes(), left = list.scrollTop;
    list.replaceChildren();
    set("visibleCount", rows.length + " / " + result.counts.quotes);
    get("noQuotes").hidden = rows.length > 0;
    get("inspect").hidden = !rows.length;
    for (const row of rows) {
      const li = el("li");
      const option = button("quoteItem " + row.state, "", () => {
        current = row.index;
        renderDetail();
        if (matchMedia("(max-width: 790px)").matches) {
          get("detailTitle").focus({ preventScroll: true });
          get("inspect").scrollIntoView({ block: "start" });
        }
      });
      option.dataset.index = row.index;
      const meta = el("span", "meta");
      meta.append(
        el("span", "ordinal", String(row.index).padStart(2, "0")),
        el("span", "provider", author(row)),
        el("span", "tag", t(...stateLabels[row.state])),
      );
      const line = el("span", "text");
      const src = el("bdi", "key", "[" + row.source + "]");
      line.append("“" + shortcut(row.quote, 138) + "” ", src);
      option.append(meta, line);
      li.append(option);
      list.append(li);
    }
    list.scrollTop = left;
  }
  function showPassage(note, label, keyId, hits, alternate) {
    const desc = el("div", alternate ? "excerpt alternate" : "excerpt");
    const head = el("div", "caption");
    head.append(el("bdi", "key", keyId), el("span", "", label));
    const title = el("h3", "", name(note));
    title.dir = "auto";
    desc.append(head, title);
    const text = Array.from(note.body);
    const positions = hits.length ? hits : [null];
    for (const hit of positions) {
      const block = el("blockquote");
      block.dir = "auto";
      if (hit) {
        const from = Math.max(0, hit.start - 96), to = Math.min(text.length, hit.end + 96);
        const before = (from ? "…" : "") + text.slice(from, hit.start).join("");
        const after = text.slice(hit.end, to).join("") + (to < text.length ? "…" : "");
        block.append(before, el("mark", "", text.slice(hit.start, hit.end).join("")), after);
        desc.append(el("p", "position", loc(hit)));
      } else block.textContent = shortcut(note.body, 300);
      desc.append(block);
    }
    const detail = el("details", "raw");
    detail.append(el("summary", "", t("Full note and source address", "查看完整笔记和来源网址")));
    detail.addEventListener("toggle", () => {
      detail.querySelector(".fullNote")?.remove();
      if (!detail.open) return;
      const text = el("div", "fullNote");
      const url = el("bdi", "address", note.url);
      url.dir = "ltr";
      text.append(url, el("small", "", note.saved), el("p", "", note.body));
      detail.append(text);
    });
    desc.append(detail);
    return desc;
  }

  function renderDetail() {
    const row = result.quotes.find(q => q.index === current);
    const area = get("detail");
    area.replaceChildren();
    if (!row) return;
    for (const child of get("quoteList").children) {
      const item = child.firstElementChild;
      item.setAttribute("aria-current", String(Number(item.dataset.index) === current));
    }
    const rows = visibleQuotes();
    const index = rows.findIndex(q => q.index === current);
    get("prev").disabled = index < 1;
    get("next").disabled = index + 1 >= rows.length;
    const noteFor = key => result.notes[Number(key.slice(1)) - 1];
    const note = row.state === "unknown" ? null : noteFor(row.source);
    const comment = el("div", "finding " + row.state);
    comment.append(el("div", "hint", row.index + " / " + result.quotes.length + "　" + author(row) + " · " + loc(row.answerAt)),
      el("blockquote", "compactQuote", "“" + shortcut(row.quote, 200) + "” [" + row.source + "]"),
      el("p", "verdict", t(...reason[row.state])));
    const quote = el("details", "raw");
    quote.append(el("summary", "", t("Full quote in the response", "回答中的完整引语")),
      el("blockquote", "", "“" + row.quote + "” [" + row.source + "]"));
    comment.append(quote);
    area.append(comment);
    if (note) area.append(showPassage(note, t("Cited note", "所引笔记"), row.source, row.matches, false));
    for (const option of row.others)
      area.append(showPassage(noteFor(option.id), t("Compare here", "可核对的另一出处"), option.id, option.matches, true));
  }

  function step(delta) {
    const rows = visibleQuotes();
    const dest = rows[rows.findIndex(q => q.index === current) + delta];
    if (!dest) return;
    current = dest.index;
    renderDetail();
    const list = get("quoteList"), active = list.querySelector('[aria-current="true"]');
    const box = list.getBoundingClientRect(), pos = active.getBoundingClientRect();
    if (pos.top < box.top || pos.bottom > box.bottom) list.scrollTop += pos.top - box.top;
    if (get(delta < 0 ? "prev" : "next").disabled) get(delta < 0 ? "next" : "prev").focus();
  }
  action("backList", () => {
    const item = get("quoteList").querySelector('[aria-current="true"]');
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: "center" });
  });
  action("prev", () => step(-1));
  action("next", () => step(1));

  function clearBibliography() {
    csl = null;
    get("refPreview").hidden = true;
    set("refText", "");
    set("refStatus", "");
    get("citeKeys").value = "";
  }

  function referenceWarning() {
    if (!csl) return;
    const warnings = [];
    if (csl.suffix) warnings.push(t("Some links contain a query or anchor. Check them before sharing.",
      "部分链接含有查询参数或锚点，分享前请检查。"));
    if (csl.repeated.length) warnings.push(t("Same address, separate keys", "以下编号对应同一网址") +
      " · " + csl.repeated.map(ids => ids.join(" / ")).join(", "));
    set("refStatus", warnings.join(" "));
  }

  function renderReferences() {
    const area = get("refRows");
    area.replaceChildren();
    for (const [i, entry] of references.entries()) {
      const row = el("div", "refRow");
      const label = el("label", "inline");
      const enabled = el("input");
      enabled.type = "checkbox";
      enabled.checked = entry.on;
      label.append(enabled, el("bdi", "key", entry.key),
        el("span", "", shortcut(name(result.notes[i]), 120)));
      const info = el("div", "refMeta");
      if (!entry.cited) info.append(el("span", "hint", t("Not cited", "未引用")));
      if (entry.shortened) info.append(el("span", "hint",
        t("Original URL has a query or anchor", "原始网址含查询参数或锚点")));
      const fields = el("div", "formGrid two");
      fields.hidden = !entry.on;
      enabled.onchange = () => {
        entry.on = enabled.checked;
        fields.hidden = !entry.on;
        clearBibliography();
      };
      for (const [field, caption] of [["title", t("Public title", "公开标题")],
        ["address", t("Public HTTPS address", "公开 HTTPS 网址")]]) {
        const wrap = el("div");
        const label = el("label", "", caption + " · " + entry.key);
        const input = el("input", "entry-" + field);
        input.id = "ref-" + field + "-" + i;
        input.type = field === "address" ? "url" : "text";
        input.autocomplete = "off";
        input.maxLength = field === "address" ? 8192 : 500;
        input.value = entry[field];
        input.oninput = () => { entry[field] = input.value; clearBibliography(); };
        label.htmlFor = input.id;
        wrap.append(label, input);
        if (field === "address" && entry.shortened) {
          const toggle = button("quiet linkChoice", "", () => {
            const saved = result.notes[i].url;
            input.value = entry.address = entry.address === saved ?
              audit.suggestions(result)[i].address : saved;
            captionForAddress();
            clearBibliography();
          });
          function captionForAddress() {
            toggle.textContent = entry.address === result.notes[i].url ?
              t("Remove query and anchor", "去掉查询参数和锚点") :
              t("Use original URL with query or anchor", "改用含查询参数或锚点的原网址");
          }
          input.addEventListener("input", captionForAddress);
          captionForAddress();
          wrap.append(toggle);
        }
        fields.append(wrap);
      }
      row.append(label, info, fields);
      area.append(row);
    }
    referenceWarning();
  }

  get("prefix").addEventListener("input", clearBibliography);
  get("citeKeys").addEventListener("focus", e => e.target.select());
  action("makeRefs", () => {
    clearBibliography();
    if (!result) return;
    try {
      csl = audit.bibliography(result, references.filter(r => r.on), get("prefix").value.trim());
      get("citeKeys").value = csl.keysInText;
      set("refText", csl.text);
      referenceWarning();
      get("refPreview").hidden = false;
    } catch (error) {
      set("refStatus", localError(error));
    }
  });
  action("saveRefs", () => {
    if (csl && result && get("refText").textContent === csl.text)
      download(csl.text, "references.json");
  });

  function renderCheck() {
    get("results").hidden = get("countsOnly").hidden = false;
    const { counts } = result;
    const label = counts.quotes ? (zh ? counts.quotes + " 条引语，" + counts.review + " 条需核对" :
      counts.review + " of " + counted(counts.quotes, "quote", "") + (counts.review === 1 ? " needs review" : " need review")) :
      t("No direct quotes found", "未找到直接引语");
    set("overviewHeading", label);
    set("linked", zh ? "匹配到 " + counts.sources + " 条原始笔记" : counted(counts.sources, "local note", "") + " linked");
    renderBreakdown();
    renderReferences();
    showCoverage();
    renderList();
    renderDetail();
  }

  function headers() {
    document.documentElement.lang = zh ? "zh-CN" : "en";
    document.title = "Source Shelf · " + (checking ? t("Check quotes", "核对引语") : t("Reading notebook", "阅读笔记"));
    for (const [node, en] of phrases) node.textContent = zh ? node.dataset.zh : en;
    for (const [node, en] of labels) node.setAttribute("aria-label", zh ? node.dataset.label : en);
    for (const [node, en] of hints) node.placeholder = zh ? node.dataset.hint : en;
    set("lang", t("中文", "English"));
    get("lang").lang = zh ? "en" : "zh-CN";
    get("notebook").hidden = checking;
    get("reviewDesk").hidden = !checking;
    document.body.classList.toggle("reviewing", checking);
    get("imports").hidden = demo;
    get("demoBar").hidden = get("exitExample").hidden = !demo;
    get("example").hidden = demo;
    pressed(get("reviewTab"), checking);
    pressed(get("noteTab"), !checking);
    pressed(get("showDuet"), !useCritiques);
    pressed(get("showResearch"), useCritiques);
    set("mode", demo ? t("Sample only", "仅示例") :
      desktop ? t("Desktop reader", "桌面阅读器") :
      temporary ? t("Temporary notebook", "临时笔记本") : t("Local notebook", "本机笔记本"));
    set("kicker", checking ? t("Citation review", "引语核对") : t("Reading notebook", "阅读笔记"));
    set("headline", checking ? t("Where did this quote come from?", "这句话出自哪一份笔记？") :
      t("Keep the source with the passage.", "把摘录和来源一起保存。"));
    set("intro", checking ? demo ?
      t("One answer cites the trial for a control reading. Find the right source without opening a single link.",
        "回答把对照组的读数引到了试验组。用原始笔记找出真正的出处，无需访问网页。") :
      t("Trace the IDs in a saved report back to the original notes. Check every quoted line locally.",
        "把报告中的来源编号对应到原始笔记，逐条核对原话。") :
      temporary ? t("This notebook is temporary. Save a JSON backup before closing or reloading the page.",
        "这是临时笔记本，刷新或离开前请保存 JSON 备份。") :
      t("Select passages to share. Keep the addresses and titles in your own notebook.",
        "只选需要复核的摘录，网址和标题留在自己的笔记本里。"));
    if (lastStatus) report(...lastStatus);
  }

  function show(review, sample, focus = true) {
    if (demo && !sample && !desktop &&
        (hosted || ["#review", "#review-zh"].includes(location.hash))) {
      const next = temporary ? "#temp" : "#notebook";
      try { history.replaceState(history.state, "", next); }
      catch { location.hash = next; }
    }
    checking = review;
    demo = sample;
    report();
    clearResult();
    closeMerge();
    if (!demo) initNotebook();
    headers();
    if (!demo) {
      drawNotebook();
      readyToCheck();
      if (paused) pause();
    } else runCheck();
    if (focus) {
      get("headline").focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }
  action("lang", () => {
    zh = !zh;
    headers();
    if (!demo) { drawNotebook(); readyToCheck(); }
    if (result) renderCheck();
  });
  action("noteTab", () => { if (checking) show(false, false); });
  action("reviewTab", () => { if (!checking) show(true, false); });
  action("toNotes", () => show(false, false));
  action("example", () => { useCritiques = false; show(true, true); });
  action("exitExample", () => show(false, false));
  for (const key of ["showDuet", "showResearch"]) {
    action(key, () => {
      if (!demo) return;
      useCritiques = key === "showResearch";
      headers();
      return runCheck();
    });
  }
  show(checking, demo, false);
})();
