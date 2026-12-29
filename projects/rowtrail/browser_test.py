"""Optional end-to-end checks. Serve the actual release page from memory, offline."""
import io
import json
import os
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
ORIGIN = "https://fixture.test/"


def download(page, selector):
    with page.expect_download() as event:
        page.locator(selector).click()
    return event.value.path().read_text(encoding="utf-8")


def put(page, selector, text):
    page.locator(selector).set_input_files({
        "name": "test.csv", "mimeType": "text/csv", "buffer": text.encode()
    })


def main():
    problems = []
    with sync_playwright() as p:
        engine = os.getenv("TEST_ENGINE", "chromium")
        if engine not in ("chromium", "firefox", "webkit"):
            raise ValueError("TEST_ENGINE must be chromium, firefox or webkit")
        browser = getattr(p, engine).launch(executable_path=os.getenv(engine.upper()+"_PATH") or None)
        # Firefox and WebKit apply network emulation before route interception.
        # All engines allow only the in-memory fixture below.
        context = browser.new_context(offline=(engine=="chromium"), locale="en-US")
        html = (ROOT / "index.html").read_bytes()

        def route(request):
            if request.request.url != ORIGIN:
                problems.append(request.request.url)
                return request.abort()
            return request.fulfill(content_type="text/html", body=html)

        context.route("**/*", route)
        page = context.new_page()
        page.set_default_timeout(12000)
        page.on("pageerror", lambda exc: problems.append(str(exc)))
        page.goto(ORIGIN)
        get, click = page.locator, page.click
        assert get("#rows button").count() == 7
        assert "RB-408" in get("#focusKey").inner_text()
        assert get("#inspector tbody tr").count() == 3
        click("#showSame")
        assert get("#inspector tbody tr").count() == 6
        page.keyboard.press("Tab")
        click(".fieldBar:has-text('price')")
        assert get("#rows button").count() == 2
        page.keyboard.press("j")
        assert get("#focusKey").inner_text() == "RB-210"
        click("#pin")
        click("#example")
        get("#content .choice").nth(1).click()
        assert get('[data-kind=unresolved] strong').first.inner_text() == "1"
        click("#rules")
        get(".ruleRows select").nth(1).select_option("key")
        click("#content .primary")
        assert get('[data-kind=unresolved] strong').first.inner_text() == "0"
        assert get("#rows button").count() == 1
        click("#export")
        rules = json.loads(download(page, "#content .choice:nth-of-type(4)"))
        assert rules["keys"] == ["order_id", "line"]
        put(page, "#input0", "id,private\n01,PRIVATE_TEXT\n02,two")
        get("#empty").wait_for(state="visible")
        put(page, "#input1", "private,id\nnew,01\ntwo,02")
        get("#review").wait_for(state="visible")
        assert "PRIVATE_TEXT" in get("#inspector").inner_text()
        click("#export")
        counts = download(page, "#content .choice:nth-of-type(2)")
        assert json.loads(counts)["changed"] == 1 and "PRIVATE_TEXT" not in counts
        copy = download(page, "#saveApp")
        assert "PRIVATE_TEXT" not in copy and "RowTrail" in copy and "MIT License" in copy
        click("#export")
        get("#content .choice").nth(4).click()
        assert "Replay verified" in get("#content").inner_text()
        assert "PRIVATE_TEXT" not in get("#modal").inner_text()
        assert "private,id" not in get("#content").inner_text()
        case = download(page, "#content .primary")
        assert "PRIVATE_TEXT" not in case and "private" not in case and "test.csv" not in case
        click("#swap")
        assert get("#inspector td").first.inner_text() == "new"
        click("#rules")
        put(page, "#loadRules", json.dumps({"format":"rowtrail-rules/1","keys":["id"],"ignore":["private"]}))
        get("#modal").wait_for(state="hidden")
        assert get("#rows button").count() == 0
        def load_case(data):
            get("#input1").set_input_files({"name":"PRIVATE_CASE.json","mimeType":"application/json",
                                            "buffer":data.encode()})
        load_case(case)
        get("#caseInfo").wait_for(state="visible")
        assert get("#rules").is_disabled() and get("#dialect").is_disabled()
        assert "PRIVATE_" not in get("body").inner_text()
        assert get("#rows button").count()==1
        assert "1 changed cell in shared columns" in get("#totals").inner_text()
        click("#export")
        assert json.loads(download(page,"#content .choice:nth-of-type(2)"))==json.loads(counts)
        load_case('{"format":"rowtrail-case/1","untrusted":"PRIVATE_TEXT"}')
        get("#notice").filter(has_text="Invalid structural case").wait_for()
        assert "PRIVATE_TEXT" not in get("#notice").inner_text()
        assert get("#caseInfo").is_visible() and get("#rows button").count()==1
        click("#clear")
        assert not get("#export").is_enabled()
        assert not get("#dialect").is_disabled()
        assert "PRIVATE_TEXT" not in get("body").text_content()
        workbook=(ROOT/"examples/inventory.xlsx").read_bytes()
        def import_book(raw=workbook):
            get("#input0").set_input_files({"name":"PRIVATE_SAMPLE.xlsx","mimeType":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","buffer":raw})

        import_book()
        get("#twoTabs").wait_for()
        assert get("#twoTabs").is_checked() and not get("#allowCached").is_checked()
        get("#sheet1").select_option(label="Before")
        click(".sheetPanel .primary")
        get("#warning").filter(has_text="different worksheets").wait_for()
        get("#sheet1").select_option(label="After")
        click(".sheetPanel .primary")
        get("#modal").wait_for(state="hidden")
        assert get("#dialect").is_disabled() and get("#rows button").count()==7
        assert get("#name0").inner_text().startswith("Before") and "RB-408" in get("#focusKey").inner_text()
        click("#export")
        assert get("#modal").is_visible()
        totals=download(page,"#content .choice:nth-of-type(2)")
        assert "PRIVATE_" not in totals and "RB-408" not in totals and json.loads(totals)["changedCells"]==7
        page.keyboard.press("Escape")
        import_book(b"PRIVATE_CONTENT")
        get("#notice").filter(has_text="XLSX").wait_for()
        assert "PRIVATE_" not in get("#notice").inner_text() and get("#rows button").count()==7

        # Keep a real second input. Replacing just one sheet must be opt-in.
        put(page,"#input1",(ROOT/"examples/after.csv").read_text())
        get("#name1").filter(has_text="test.csv").wait_for()
        assert not get("#dialect").is_disabled() and get("#rows button").count()==7
        import_book()
        get("#twoTabs").wait_for()
        assert not get("#twoTabs").is_checked() and not get("#sheet1").is_visible()
        get("#sheet0").select_option(label="After")
        click(".sheetPanel .primary")
        get("#modal").wait_for(state="hidden")
        assert get("#rows button").count()==0 and get("#name1").inner_text()=="test.csv"
        import_book()
        get("#twoTabs").wait_for()
        page.keyboard.press("Escape")
        assert get("#name0").inner_text().startswith("After") and get("#rows button").count()==0

        # Use a fresh synthetic workbook with a formula and a cached result.
        out=io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(workbook)) as z, zipfile.ZipFile(out,"w",zipfile.ZIP_DEFLATED) as new:
            for path in z.namelist():
                data=z.read(path)
                if path=="xl/worksheets/sheet1.xml":
                    assert b'<c r="D2"><v>36' in data
                    data=data.replace(b'<c r="D2"><v>36',b'<c r="D2"><f>30+6</f><v>36')
                new.writestr(path,data)
        import_book(out.getvalue())
        get("#twoTabs").wait_for()
        click(".sheetPanel .primary")
        get("#warning").filter(has_text="Formulas").wait_for()
        assert get("#name0").inner_text().startswith("After")
        get("#allowCached").check()
        click(".sheetPanel .primary")
        get("#modal").wait_for(state="hidden")
        assert "Cached" in get("#sheetInfo").inner_text()
        assert get("#rows button").count()==7

        # A code of the form _xHHHH_ can be either an identifier or a character.
        out=io.BytesIO()
        with zipfile.ZipFile(io.BytesIO(workbook)) as z, zipfile.ZipFile(out,"w",zipfile.ZIP_STORED) as new:
            for path in z.namelist():
                data=z.read(path)
                if path=="xl/sharedStrings.xml":
                    data=data.replace(b"RB-408",b"_x0041_")
                new.writestr(path,data)
        for policy,expected in [("literal","_x0041_"),("decode","A")]:
            import_book(out.getvalue())
            get("#twoTabs").wait_for()
            get("#twoTabs").check()
            click(".sheetPanel .primary")
            get("#escapePolicy").wait_for()
            get("#escapePolicy").select_option(policy)
            click(".sheetPanel .primary")
            get("#modal").wait_for(state="hidden")
            assert get("#focusKey").inner_text()==expected
            assert get("#rows button").count()==7
        click("#clear")
        assert "PRIVATE_" not in get("body").text_content()
        click("#example")
        get("#content .choice").first.click()
        for lang in ["en", "zh-CN"]:
            assert get("html").get_attribute("lang") == lang
            for width in [320, 375, 768, 960, 1280]:
                page.set_viewport_size({"width":width, "height":950})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (lang, width)
                if width == 1280 and os.getenv("CAPTURE_DOCS") == "1":
                    page.screenshot(path=ROOT / "docs" / f"{lang}.png", full_page=True)
            click("#example")
            get("#content .choice").nth(2).click()
            get(".sheetPanel").wait_for()
            with page.expect_download() as event:
                get(".sheetPanel .link").first.click()
            assert event.value.path().read_bytes()==workbook
            for width in [320,375,768,1280]:
                page.set_viewport_size({"width":width,"height":810})
                assert get("#modal").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
                if width==1280 and os.getenv("CAPTURE_DOCS")=="1":
                    get("#modal").screenshot(path=ROOT/"docs"/f"sheets-{lang}.png")
            click("#close")
            click("#export")
            get("#content .choice").nth(4).click()
            for width in [320, 1280]:
                page.set_viewport_size({"width":width,"height":850})
                assert get("#modal").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            click("#close")
            click("#lang")
        assert not problems, problems
        print("Passed offline input, comparison, export, keyboard and layout checks", browser.version)
        browser.close()


if __name__ == "__main__":
    main()
