"""Exercise the local CLI directory in Playwright without fetching or running a download."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

URL = "https://directory.test/tools.html"
SOURCE = Path(__file__).resolve().parents[1] / "tools.html"
SHIPPED = [
    ("rowtrail", "rowtrail.cjs", "node rowtrail.cjs --merge --example --probe 5"),
    ("buildslip", "buildslip.cjs", "node buildslip.cjs --demo"),
    ("chat-export-branch-reader", "compare.cjs", "node compare.cjs --demo --rows"),
    ("bilingual-subtitle-weaver", "updates.cjs", "node updates.cjs --demo"),
    ("ipynb-diff-desk", "merge.cjs", "node merge.cjs --demo loop --witness"),
    ("notebook-output-cleaner", "notebook-clean.pyz", "python notebook-clean.pyz demo"),
]
CLIPBOARD = """
window.copied = [];
window.deny = false;
Object.defineProperty(navigator,"clipboard",{value:{async writeText(text){
  if(window.deny) throw Error("Clipboard denied");
  window.copied.push(text);
}}});
"""


def check(browser, engine, lang):
    problems = []
    zh = lang == "zh"
    suffix = " --zh" if zh else ""

    def local(route):
        if route.request.url == URL:
            return route.fulfill(content_type="text/html; charset=utf-8", body=SOURCE.read_bytes())
        problems.append("Unexpected request from the directory")
        route.abort()

    # Test language choice independently of the locale and simulate both clipboard outcomes.
    ctx = browser.new_context(locale="en-US" if zh else "zh-CN", offline=engine == "chromium",
                              color_scheme="dark" if zh else "light")
    ctx.add_init_script(CLIPBOARD)
    ctx.route("**/*", local)
    page = ctx.new_page()
    page.on("pageerror", lambda err: problems.append(str(err)))
    page.goto(URL + "#all/cli/" + lang)
    expect(page.locator("html")).to_have_attribute("lang", lang)
    guide = "https://damienharry.github.io/DamienHarry/commands.html#reader"
    kit = "https://github.com/DamienHarry/DamienHarry/releases/download/tool-finder-v1.3.0/Offline-CLI.zip"
    expect(page.locator("#kitArchive")).to_have_attribute("href", kit)
    expect(page.locator("#kitArchive")).to_be_visible()
    expect(page.locator("#commandGuide")).to_be_visible()
    expect(page.locator("#commandGuide")).to_have_attribute("href", guide + ("-zh" if lang == "zh" else ""))
    cards = page.locator(".cli-card")
    expect(cards).to_have_count(len(SHIPPED))
    for width in (1280, 910, 768, 390, 320):
        page.set_viewport_size({"width": width, "height": 830})
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, lang)
    for index, (slug, filename, command) in enumerate(SHIPPED):
        item = cards.nth(index)
        base = "https://github.com/DamienHarry/" + slug + "/releases/"
        tag = {"chat-export-branch-reader":"v1.3.0", "bilingual-subtitle-weaver":"v1.3.0",
               "ipynb-diff-desk":"v1.2.0"}.get(slug, "v0.1.0")
        expect(item.locator(".go")).to_have_attribute("href", base + "download/" + tag + "/" + filename)
        expect(item.locator(".version")).to_have_attribute("href", base + "tag/" + tag)
        scene = ["booking", "build", "reader", "anki", "merge", "notebook"][index]
        expect(item.locator(".guide")).to_have_attribute("href", guide.split("#")[0] + "#" + scene + ("-zh" if zh else ""))
        item.locator(".terminal button").click()
        expect(item.locator(".copy-status")).not_to_be_empty()
        expected = command + suffix if slug in ("buildslip", "notebook-output-cleaner") else command
        assert page.evaluate("window.copied.at(-1)") == expected
        assert item.locator("code").inner_text() == expected

    pair = page.locator("#pair")
    for index, choice in enumerate(("", " --keep 5", " --keep 2 --keep 5")):
        pair.locator("[aria-pressed]").nth(index).click()
        expect(pair.locator("[aria-pressed=true]")).to_have_count(1)
        expected = ("node rowtrail.cjs --merge --example" + choice +
                    " --format proof | node buildslip.cjs --stdin --max-held 2 --check" + suffix)
        pair.locator(".terminal button").click()
        assert page.evaluate("window.copied.at(-1)") == expected
        assert pair.locator("code").inner_text() == expected

    page.evaluate("window.deny = true")
    cards.first.locator(".terminal button").click()
    assert page.evaluate("window.getSelection().toString()") == SHIPPED[0][2]
    page.keyboard.press("/")
    expect(page.locator("#q")).to_be_focused()
    page.locator("#q").fill("no-public-match")
    expect(page.locator("#empty")).to_be_visible()
    assert "no-public-match" not in page.url
    page.locator("#q").fill("MERGE.CJS")
    expect(cards).to_have_count(1)
    expect(cards.locator(".go")).to_contain_text("merge.cjs")
    expect(page.locator("#summary")).to_contain_text("1 / 6" if zh else "1 of 6")
    page.locator("#q").fill("pyz")
    expect(cards).to_have_count(1)
    expect(pair).to_be_hidden()
    page.locator("#q").fill("")
    page.locator("#lang").click()
    expect(page.locator("html")).to_have_attribute("lang", "en" if zh else "zh")
    expect(cards).to_have_count(len(SHIPPED))
    for mode, count in (("offline", 31), ("browser", 32), ("any", 46)):
        page.locator("#mode").select_option(mode)
        expect(page.locator("article")).to_have_count(count)
        expect(page.locator("#commandLinks")).to_be_hidden()
        expect(pair).to_be_hidden()
    expect(page.locator("#summary")).to_contain_text("33 offline pages" if zh else "33 个离线页面")
    page.locator("#q").fill("shared sources" if zh else "共同引用")
    report = page.locator("article .go")
    expect(report).to_have_count(1)
    expected = "https://damienharry.github.io/DamienHarry/projects/deep-brain-research/examples/overlap.html" + ("#en" if zh else "#zh")
    expect(report).to_have_attribute("href", expected)
    page.locator("#q").fill("wrong step" if zh else "矩阵 倍数")
    expect(report).to_have_count(1)
    expect(report).to_have_text("Try worksheet" if zh else "试算例题")
    expect(report).to_have_attribute("href", "https://damienharry.github.io/DamienHarry/projects/matrix-witness/examples/trace.html" + ("#en" if zh else "#zh"))
    page.locator("#q").fill("Anki GUID" if zh else "修订学习卡")
    base = "https://damienharry.github.io/bilingual-subtitle-weaver/"
    dest = base + "updates.html"
    for cue in ("query", "file"):
        if cue == "file":
            page.locator("#q").fill("")
            page.set_input_files("#names", {"name": "study-baseline (2).tsv",
                "mimeType": "text/tab-separated-values", "buffer": b"PRIVATE_DECK_MARKER"})
        expect(page.locator("article")).to_have_count(1)
        expect(report).to_have_attribute("href", dest + ("#en" if zh else "#zh"))
        expect(page.locator("article a[download]")).to_have_attribute("href", dest)
        expect(page.locator("article a[download]")).to_have_attribute("download", "updates.html")
        expect(page.locator("article .companion")).to_have_attribute("href", base + ("#cards" if zh else "#cards-zh"))
        assert "PRIVATE_DECK_MARKER" not in page.content() and "study-baseline (2)" not in page.url
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#clearFormats").click()
    page.locator("#q").fill("order loop" if zh else "笔记本合并")
    base = "https://damienharry.github.io/ipynb-diff-desk/"
    dest = base + "merge.html"
    for cue in ("query", "file"):
        if cue == "file":
            page.locator("#q").fill("")
            page.set_input_files("#names", {"name": "PRIVATE.nbmerge (2).json",
                "mimeType": "application/json", "buffer": b"STAGED_SOURCE"})
        expect(page.locator("article")).to_have_count(1)
        expect(report).to_have_attribute("href", dest + ("#loop" if zh else "#loop-zh"))
        expect(report).to_have_text("Merge notebooks" if zh else "合并笔记本")
        expect(page.locator("article a[download]")).to_have_attribute("href", dest)
        expect(page.locator("article a[download]")).to_have_attribute("download", "merge.html")
        expect(page.locator("article .companion")).to_have_attribute("href", base + ("#order" if zh else "#order-zh"))
        for marker in ("PRIVATE", "STAGED_SOURCE"):
            assert marker not in page.content() and marker not in page.url
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#clearFormats").click()
    page.locator("#q").fill("run order")
    expect(page.locator("article .companion")).to_have_attribute("href", dest + ("#loop" if zh else "#loop-zh"))
    for term, title, url in [("mask variants", "漏遮", "chat-export-branch-reader/#mask"),
                             ("Anki recheck", "笔记重建", "bilingual-subtitle-weaver/updates.html#identity")]:
        page.locator("#q").fill(term if zh else title)
        expect(page.locator("article")).to_have_count(1)
        expect(report).to_have_attribute("href", "https://damienharry.github.io/" + url + ("" if zh else "-zh"))
        assert term not in page.url
    ctx.close()
    assert not problems, problems
    print(engine, lang, "passed")


if __name__ == "__main__":
    engine = os.getenv("TEST_ENGINE", "chromium")
    if engine not in ("chromium", "firefox", "webkit"):
        raise ValueError("Choose chromium, firefox or webkit")
    with sync_playwright() as pw:
        browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper() + "_PATH"))
        for lang in ("en", "zh"):
            check(browser, engine, lang)
        browser.close()
