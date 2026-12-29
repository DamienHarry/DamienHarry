"""Optional in-memory checks. No site, model, live notebook or extension is used."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

BASE = Path(__file__).resolve().parent
URL = "https://shelf.test/"
KEY = "source-shelf-notes-v1"
APP = (BASE / "index.html").read_bytes()


def example(name):
    return (BASE / "examples" / (name + ".json")).read_bytes()


def fixtures(browser, engine, locale):
    errors = []
    zh = locale == "zh-CN"
    width = 1320 if zh else 1360
    ctx = browser.new_context(
        viewport={"width": width, "height": 980}, locale=locale, offline=engine == "chromium",
        accept_downloads=True,
    )

    def serve(route):
        if route.request.url.split("#", 1)[0] == URL:
            return route.fulfill(body=APP, content_type="text/html;charset=utf-8")
        errors.append(route.request.url[:100])
        route.abort()

    ctx.route("**/*", serve)
    ctx.add_init_script("""
        window.noteAccess=[];
        for (const method of ["getItem", "setItem", "removeItem"]) {
          const original=Storage.prototype[method];
          Storage.prototype[method]=function (key,...args) {
            if(key==="source-shelf-notes-v1") window.noteAccess.push(method);
            return original.call(this,key,...args);
          };
        }
    """)
    p = ctx.new_page()
    p.set_default_timeout(9000)
    p.on("pageerror", lambda err: errors.append(str(err)[:160]))
    p.on("console", lambda m: errors.append(m.text[:180]) if m.type == "error" else None)
    get = p.locator

    def click(selector):
        get(selector).click()

    def send(selector, content):
        get(selector).set_input_files({"name": "local.json", "mimeType": "application/json", "buffer": content})

    def download(selector, filename):
        with p.expect_download() as event:
            click(selector)
        assert event.value.suggested_filename == filename
        return event.value.path().read_bytes()

    def blank():
        expect(get("#results")).to_be_hidden()
        expect(get("#countsOnly")).to_be_hidden()
        assert not get("#detail").text_content() and not get("#quoteList").text_content()

    def layout():
        assert p.evaluate("""() => document.documentElement.scrollWidth<=innerWidth+1 &&
          Array.from(document.querySelectorAll("button:enabled,input:not([type=file]),.panel,.excerpt"))
          .filter(node=>node.getClientRects().length && node.tagName!=="INPUT")
          .every(node=>node.scrollWidth <= node.clientWidth+1)""")

    def shot():
        if os.getenv("SCREENSHOTS") and engine == "chromium":
            dest = Path(os.environ["SCREENSHOTS"])
            dest.mkdir(exist_ok=True, parents=True)
            p.screenshot(path=dest / ("review-" + locale + ".png"))

    # Direct links to the fixture must never open a user's stored notes.
    p.goto(URL + "#review")
    expect(get(".quoteItem")).to_have_count(5)
    assert p.evaluate("window.scrollY") == 0
    expect(get("#coverageHint")).to_contain_text("[S8]")
    expect(get("#detail mark")).to_have_text("The control stayed at 15 ms.")
    expect(get(".alternate .key")).to_have_text("S2")
    assert "LOCAL-ONLY" not in get("#detail").text_content()
    layout()
    shot()
    totals = download("#countsOnly", "source-shelf-counts.json")
    assert json.loads(totals)["review"] == 3
    for token in [b"LOCAL-ONLY", b"DeepSeek", b"15 ms", b"S1", b"recorder.", b"sha256"]:
        assert token not in totals
    click("#bibliography > summary")
    expect(get("#refRows input:checked")).to_have_count(2)
    click("#makeRefs")
    assert get("#citeKeys").input_value() == "[@trial-S1] [@trial-S2]"
    assert download("#saveRefs", "references.json") == example("references")
    get("#refRows .linkChoice").first.click()
    expect(get("#saveRefs")).to_be_hidden()
    click("#makeRefs")
    assert "LOCAL-ONLY" in get("#refText").text_content()
    assert get("#refStatus").inner_text().strip()
    get("#refRows .linkChoice").first.click()
    get("#ref-title-0").fill("Alternate public title")
    get("#prefix").fill("second")
    click("#makeRefs")
    assert "LOCAL-ONLY" not in get("#refText").text_content()
    assert json.loads(get("#refText").text_content())[0]["title"] == "Alternate public title"
    get("#prefix").fill("bad prefix")
    expect(get("#saveRefs")).to_be_hidden()
    click("#makeRefs")
    expect(get("#refStatus")).not_to_be_empty()
    expect(get("#saveRefs")).to_be_hidden()
    get("#prefix").fill("")
    get("#ref-address-1").fill("https://recorder.example/trial")
    click("#makeRefs")
    expect(get("#refStatus")).to_contain_text("S1 / S2")
    p.set_viewport_size({"width": 320, "height": 640})
    layout()
    p.set_viewport_size({"width": width, "height": 980})
    click("#bibliography > summary")
    click(".excerpt:not(.alternate) summary")
    expect(get(".address")).to_contain_text("LOCAL-ONLY")
    click("#next")
    assert not get(".address").count()
    click("[data-state=repeated]")
    expect(get(".quoteItem")).to_have_count(1)
    expect(get("#detail mark")).to_have_count(2)
    click("[data-state=missing]")
    expect(get(".quoteItem")).to_have_count(1)
    expect(get("#detail mark")).to_have_count(0)
    click("[data-state=unique]")
    expect(get(".quoteItem")).to_have_count(2)
    click("#showResearch")
    expect(get(".quoteItem")).to_have_count(6)
    expect(get(".coverageCell")).to_have_count(4)
    click("#showDuet")
    expect(get(".quoteItem")).to_have_count(5)
    expect(get(".coverageCell")).to_have_count(2)
    click("#lang")
    expect(get("html")).to_have_attribute("lang", "en" if zh else "zh-CN")
    click("#lang")
    for w in [320, 375, 540, 780, 810, 1024, width]:
        p.set_viewport_size({"width": w, "height": 860})
        layout()
        if w == 375:
            get(".quoteItem").first.click()
            expect(get("#detailTitle")).to_be_focused()
            expect(get(".compactQuote")).to_contain_text("15 ms")
            click("#backList")
            expect(get(".quoteItem").first).to_be_focused()
    assert p.evaluate("noteAccess") == []
    click("#exitExample")
    assert p.evaluate("location.hash") == "#notebook"
    assert p.evaluate("noteAccess") == ["getItem"]
    expect(get("#reader")).to_be_hidden()
    expect(get("#capture")).to_be_hidden()

    # Restore, explicitly merge and select original excerpts in packet order.
    click("#transfer > summary")
    send("#restore", example("notebook"))
    expect(get("#summary")).to_contain_text("5")
    assert p.evaluate("noteAccess") == ["getItem"]
    click("#confirm")
    expect(get("#notes input")).to_have_count(5)
    assert p.evaluate("noteAccess").count("setItem") == 1
    backup = download("#backup", "source-shelf.backup.json")
    assert json.loads(backup) == json.loads(example("notebook"))
    get("#omit").check()
    doc = download("#export", "source-shelf.md")
    assert b"LOCAL-ONLY" not in doc and b"#reading" not in doc
    send("#restore", backup)
    expect(get("#confirm")).to_be_disabled()
    click("#cancel")
    for i in range(3):
        get("#notes input").nth(i).check()
    get("#search").fill("excluded")
    expect(get("#selection li")).to_have_count(3)
    question = json.loads(example("duet-packet"))["question"]
    get("#question").fill(question)
    # Spot the right source even when the library is filtered. Changing
    # the ID order invalidates both the packet and its return map.
    click("#preview")
    expect(get("#downloadMap")).to_be_enabled()
    get(".pickInfo summary").first.click()
    expect(get(".pickInfo[open] .address")).to_contain_text("LOCAL-ONLY")
    first_move = get("#selection .down").first
    first_move.focus()
    first_move.press("Enter")
    expect(get("#selection .down").nth(1)).to_be_focused()
    expect(get("#packet")).to_be_hidden()
    expect(get("#downloadMap")).to_be_disabled()
    get("#format").select_option("duet")
    click("#preview")
    moved = json.loads(download("#download", "duet-packet.json"))
    assert moved["sources"]["S2"] == json.loads(example("duet-packet"))["sources"]["S1"]
    assert download("#downloadMap", "KEEP-PRIVATE.return-map.json") != example("private-map")
    get("#selection .up").nth(1).click()
    get("#selection .remove").last.click()
    expect(get("#selection li")).to_have_count(2)
    get("#search").fill("")
    expect(get("#notes input:checked")).to_have_count(2)
    get("#notes input").nth(2).check()
    for fmt in ["research", "duet"]:
        get("#format").select_option(fmt)
        click("#preview")
        data = download("#download", fmt + "-packet.json")
        assert data == example(fmt + "-packet")
        assert b"LOCAL-ONLY" not in data and b"UNSELECTED" not in data
        private = download("#downloadMap", "KEEP-PRIVATE.return-map.json")
        assert private == example("private-map")
        assert b"recorder" not in private and b"15 ms" not in private
    click("#usePreview")
    send("#reportFile", example("duet-report"))
    click("#runCheck")
    expect(get(".quoteItem")).to_have_count(5)
    expect(get(".excerpt h3").first).to_contain_text("calibrated recorder")
    expect(get("#refRows input:checked")).to_have_count(0)
    # A wrong fingerprint hides every prior result before a new check.
    report = json.loads(example("duet-report"))
    report["packet_sha256"] = "0" * 64
    send("#reportFile", json.dumps(report).encode())
    blank()
    click("#runCheck")
    expect(get("#reviewStatus")).to_contain_text("不一致" if zh else "another packet")
    blank()
    send("#reportFile", example("research-review"))
    click("#runCheck")
    expect(get(".quoteItem")).to_have_count(6)
    click("#resetReview")
    blank()
    click("#noteTab")
    get("#question").fill("An edited question")
    expect(get("#packet")).to_be_hidden()
    click("#reviewTab")
    send("#reportFile", example("duet-report"))
    expect(get("#runCheck")).to_be_disabled()
    send("#mapFile", private)
    click("#runCheck")
    expect(get(".quoteItem")).to_have_count(5)
    for w in [320, 375, 811, width]:
        p.set_viewport_size({"width": w, "height": 750})
        layout()
    # If a slower read finishes after the file changes, it must not win.
    p.evaluate("""() => {
       const f=document.getElementById("reportFile").files[0];
       const read=f.arrayBuffer.bind(f);
       f.arrayBuffer=()=>new Promise(resolve=>{window.release=async()=>resolve(await read())});
    }""")
    click("#runCheck")
    p.wait_for_function("typeof window.release==='function'")
    send("#reportFile", example("research-review"))
    click("#runCheck")
    expect(get(".quoteItem")).to_have_count(6)
    p.evaluate("window.release()")
    p.evaluate("new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true))))")
    expect(get(".quoteItem")).to_have_count(6)
    click("#noteTab")
    get("#search").fill("")
    get("#body").fill("An observation with <b>untrusted markup</b>.")
    get("#url").fill("https://lab.example/review?day=3")
    get("#title").fill("Working note")
    click("#save")
    expect(get("#notes input")).to_have_count(6)
    assert not get("#notes b").count()
    p.reload()
    expect(get("#notes input")).to_have_count(6)
    # A different window changes the same notebook. Do not overwrite it.
    second = ctx.new_page()
    second.goto(URL)
    second.locator("#url").fill("https://site.example/new")
    second.locator("#body").fill("Second window")
    second.locator("#save").click()
    expect(second.locator("#notes input")).to_have_count(7)
    expect(get("#save")).to_be_disabled()
    expect(get("#restore")).to_be_disabled()
    second.close()
    p.reload()
    expect(get("#notes input")).to_have_count(7)
    stored = p.evaluate("key=>localStorage.getItem(key)", KEY)
    p.evaluate("""() => { Storage.prototype.setItem = () => { throw new DOMException("Full","QuotaExceededError"); }; }""")
    get("#url").fill("https://site.example/retry")
    get("#body").fill("Recoverable draft")
    click("#save")
    expect(get("#body")).to_have_value("Recoverable draft")
    assert p.evaluate("key=>localStorage.getItem(key)", KEY) == stored
    expect(get("#notes input")).to_have_count(7)
    p.reload()
    p.evaluate("key=>localStorage.setItem(key,'broken')", KEY)
    click("#save")
    p.reload()
    expect(get("#save")).to_be_disabled()
    expect(get("#restore")).to_be_disabled()
    assert p.evaluate("key=>localStorage.getItem(key)", KEY) == "broken"
    p.goto(URL + "#temp")
    p.reload()
    expect(get("#save")).to_be_enabled()
    get("#body").fill("This is temporary.")
    get("#url").fill("https://lab.example/temp")
    click("#save")
    expect(get("#notes input")).to_have_count(1)
    assert p.evaluate("noteAccess") == []
    p.reload()
    expect(get("#notes input")).to_have_count(0)
    assert p.evaluate("key=>localStorage.getItem(key)", KEY) == "broken"
    ctx.close()
    assert not errors, errors
    print(engine, locale, "sample, notebook, two packets, maps, quotes, downloads and storage OK", flush=True)


def main():
    engine = os.getenv("ENGINE", "chromium")
    with sync_playwright() as pw:
        b = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper() + "_PATH") or None)
        for locale in ("en-US", "zh-CN"):
            fixtures(b, engine, locale)
        b.close()


if __name__ == "__main__":
    main()
