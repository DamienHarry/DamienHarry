"""End-to-end review of the bundled three-way UI. Requires Playwright."""
from pathlib import Path
import csv
import io
import json
import os
from subprocess import check_output
import tempfile
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parent
SAMPLE = ROOT / "examples" / "merge"
ORIGIN = "https://fixture.test/"
CSV = [SAMPLE / (name + ".csv") for name in ("base", "left", "right")]
RULES = ["--key", "booking", "--unique", "studio", "--unique", "hour"]


def cli(*args):
    return check_output(["node", "merge.cjs", *CSV, *RULES, *args], cwd=ROOT)


def exercise(page, engine, errors):
    click, get = page.click, page.locator
    page.set_default_timeout(8000)
    page.on("pageerror", lambda e: errors.append(str(e)))

    def receive(selector):
        with page.expect_download() as pending:
            click(selector)
        return pending.value.path().read_bytes()

    def export(kind, accept=False):
        click("#mergeExport")
        if accept:
            assert get("#mergeOut-" + kind).is_disabled()
            get("#mergeAccept").check()
        data = receive("#mergeOut-" + kind)
        expect(get("#modal")).not_to_be_visible()
        return data

    def sample(name):
        click("#mergeExamples")
        click("#mergeSample-" + name)
        expect(get("#modal")).not_to_be_visible()

    def layout(modal=False):
        for w in [320, 375, 560, 768, 1024, 1280]:
            page.set_viewport_size({"width": w, "height": 880})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), (w, page.url)
            if modal:
                assert get("#modal").evaluate("el=>el.scrollWidth<=el.clientWidth+1"), w

    def capture(name):
        if engine == "chromium" and os.getenv("CAPTURE_DOCS") == "1":
            page.set_viewport_size({"width": 1280, "height": 872})
            page.evaluate("window.scrollTo(0,0)")
            page.screenshot(path=ROOT / "docs" / name, animations="disabled")

    page.goto(ORIGIN + "#merge")
    expect(get("#mergeView")).to_be_visible()
    expect(get("#mergeFound")).to_have_text("7 / 7")
    expect(get(".m-number")).to_contain_text("2")
    assert get(".m-path .m-move").count() == 5
    layout()
    capture("merge-en.png")
    click("#lang")
    layout()
    assert page.url.endswith("#merge-zh")
    capture("merge-zh-CN.png")
    click("#lang")
    click("#mergeWhat5")
    expect(get("#mergeDelta")).to_contain_text("2 held → 3 held")
    expect(get("#mergeDelta")).to_contain_text("#2 B2")
    layout(True)
    click("#mergeUse-keep")
    expect(get("#mergeChoice5")).to_have_value("keep")
    expect(get("#mergeSummary")).to_contain_text("4 accepted")
    click("#mergePin2")
    expect(get("#mergeSummary")).to_contain_text("2 decisions have only 1")
    assert json.loads(export("proof")) == json.loads(cli("--keep", "2", "--keep", "5", "--format", "proof"))
    click("#mergeExport")
    assert get("#mergeOut-xlsx").count() == 0
    click("#close")
    click("#mergePreview")
    expect(get(".m-why")).to_contain_text("Pine")
    click("#mergeRelease2")
    expect(get("#mergeSummary")).to_contain_text("3 held")
    click("#mergeUndo")
    expect(get("#mergeSummary")).to_contain_text("Incompatible")
    click("#mergeReset")
    assert json.loads(export("plan")) == json.loads(cli("--format", "plan"))
    for kind in ["proof", "review", "counts"]:
        assert json.loads(export(kind)) == json.loads(cli("--format", kind))
    assert json.loads(export("table", True)) == json.loads(cli("--format", "table", "--accept"))
    raw = export("xlsx", True)
    with ZipFile(io.BytesIO(raw)) as book:
        assert book.testzip() is None
    with tempfile.TemporaryDirectory() as folder:
        path = Path(folder) / "result.xlsx"
        cli("--accept", "--format", "xlsx", "--output", path)
        assert raw == path.read_bytes()
    expected = csv.reader(io.StringIO(cli("--accept", "--format", "csv").decode()))
    assert list(csv.reader(io.StringIO(export("csv", True).decode()))) == list(expected)
    click("#mergePreview")
    get("#mergeFind").fill("Clay")
    expect(get(".m-table tbody tr")).to_have_count(1)
    layout(True)
    click("#close")
    click("#mergeSources")
    get("#mergeSourcePick").select_option("1")
    expect(get(".m-tableData")).to_contain_text("left.csv")
    click("#close")
    sample("tie")
    get("#mergeFilter").select_option("ties")
    expect(get("#mergeFound")).to_have_text("4 / 6")
    click("#mergePin5")
    expect(get("#mergeFound")).to_have_text("0 / 6")
    sample("desks")
    get("#mergeFilter").select_option("shared")
    expect(get("#mergeFound")).to_have_text("2 / 10")
    click("#mergeForward")
    click("#mergePin5")
    expect(get("#mergeSummary")).to_contain_text("4 held")
    click("#mergeBack")
    get("#mergeFilter").select_option("all")
    get("#mergeQuery").fill("#2")
    expect(get("#mergeFound")).to_have_text("1 / 10")
    click("#mergeWhat2")
    layout(True)
    page.keyboard.press("Escape")
    click("#compareTab")
    expect(get("#focusKey")).to_contain_text("RB-408")
    click("#mergeTab")
    expect(get("#mergeChoice2")).to_be_visible()
    expect(get("#mergeQuery")).to_have_value("#2")

    click("#mergeExamples")
    assert receive("#mergeSampleBook") == (SAMPLE / "studio.xlsx").read_bytes()
    click("#close")
    click("#mergeImport")
    get("#mergeFiles").set_input_files(SAMPLE / "studio.xlsx")
    expect(get("#mergeSheet2")).to_have_value("B")
    layout(True)
    get("#mergeSheet2").select_option("A")
    click("#mergeNext")
    expect(get("#warning")).to_contain_text("different tabs")
    get("#mergeSheet2").select_option("B")
    click("#mergeNext")
    expect(get("#mergeRole0")).to_have_value("key")
    layout(True)
    get("#content button").filter(has_text="Back").click()
    expect(get("#mergeSheet2")).to_have_value("B")
    click("#mergeNext")
    get("#mergeRole1").select_option("unique")
    get("#mergeRole2").select_option("unique")
    click("#mergeApply")
    assert json.loads(export("counts")) == json.loads(cli())
    click("#mergeRules")
    get("#mergeReplayFile").set_input_files({
        "name": "old.json", "mimeType": "application/json",
        "buffer": cli("--format", "plan").replace(b'"accepted":[1,', b'"accepted":[2,')
    })
    expect(get("#warning")).to_contain_text("changed")
    get("#mergeReplayFile").set_input_files({
        "name": "review.json", "mimeType": "application/json",
        "buffer": cli("--format", "plan", "--keep", "5")
    })
    expect(get("#mergeTag")).to_have_text("Replay verified")
    expect(get("#mergeChoice5")).to_have_value("keep")
    click("#mergeImport")
    get("#mergeFiles").set_input_files(CSV)
    click("#mergeNext")
    get("#mergeReplayFile").set_input_files(SAMPLE / "studio.plan.json")
    expect(get("#mergeSummary")).to_contain_text("5 accepted")
    click("#mergeImport")
    for i, text in enumerate(["a,Old", "b,New", "b,Other"]):
        click("#mergePaste" + str(i))
        get("#mergeText" + str(i)).fill("id,slot,note\nPRIVATE," + text)
    click("#mergeNext")
    get("#mergeRole1").select_option("unique")
    click("#mergeApply")
    expect(get("#mergeBoard")).to_contain_text("PRIVATE")
    expect(get("#mergeFound")).to_have_text("3 / 3")
    assert "PRIVATE" not in page.url
    for kind in ["counts", "proof", "plan"]:
        assert b"PRIVATE" not in export(kind)
    click("#mergeImport")
    get("#mergeFiles").set_input_files({
        "name": "PRIVATE_FILE.xlsx", "mimeType": "application/octet-stream", "buffer": b"PRIVATE_INVALID"
    })
    expect(get("#warning")).to_be_visible()
    assert "PRIVATE" not in get("#warning").inner_text()
    click("#close")
    expect(get("#mergeFound")).to_have_text("3 / 3")
    offline = receive("#mergeSave")
    assert b"PRIVATE" not in offline and b"mergeEngine" in offline
    click("#mergeClear")
    assert get("#mergeExport").is_disabled()
    assert "PRIVATE" not in get("body").text_content()

    # The page refuses a formula-like CSV without preventing a text-only XLSX.
    click("#mergeImport")
    payload = 'id,label\n1,=SUM(1)\n2,<b>MARKUP</b>\n'
    for i in range(3):
        click("#mergePaste" + str(i))
        get("#mergeText" + str(i)).fill(payload + "".join(f"{j},{j+i}\n" for j in range(3, 34)))
    click("#mergeNext")
    click("#mergeApply")
    expect(get("#mergeFound")).to_have_text("62 / 62")
    click("#mergePreview")
    expect(get(".m-table tbody")).to_contain_text("<b>MARKUP</b>")
    assert get(".m-table tbody b").count() == 0
    click("#close")
    click("#mergePager button:last-child")
    expect(get("#mergeEdit21")).to_be_visible()
    click("#mergeExport")
    get("#mergeAccept").check()
    click("#mergeOut-csv")
    expect(get("#warning")).to_contain_text("formula")
    content = receive("#mergeOut-xlsx")
    with ZipFile(io.BytesIO(content)) as z:
        xml = z.read("xl/worksheets/sheet1.xml")
        assert b"=SUM" in xml and b"<f>" not in xml
    click("#mergeClear")
    # Launch the downloaded copy with a different fixture URL.
    fresh = page.context.new_page()
    fresh.on("pageerror", lambda e: errors.append(str(e)))
    fresh.route(ORIGIN + "saved", lambda r: r.fulfill(content_type="text/html", body=offline))
    fresh.goto(ORIGIN + "saved#merge-zh")
    expect(fresh.locator("#mergeSummary")).to_contain_text("采纳 5 项")
    assert "PRIVATE" not in fresh.locator("body").text_content()
    fresh.close()


def main():
    errors = []
    with sync_playwright() as pw:
        engine = os.getenv("TEST_ENGINE", "chromium")
        if engine not in {"chromium", "firefox", "webkit"}:
            raise ValueError("Use chromium, firefox or webkit")
        browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper() + "_PATH") or None)
        context = browser.new_context(locale="en-US", offline=(engine == "chromium"))
        html = (ROOT / "index.html").read_bytes()

        def route(req):
            if req.request.url == ORIGIN:
                return req.fulfill(content_type="text/html", body=html)
            errors.append(req.request.url)
            return req.abort()

        context.route("**/*", route)
        exercise(context.new_page(), engine, errors)
        assert not errors, errors
        print("Passed three-way review, conflict recovery, CLI parity, replay and offline copy", browser.version)
        browser.close()


if __name__ == "__main__":
    main()
