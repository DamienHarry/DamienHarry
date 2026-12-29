"""Optional end-to-end checks. Serve the actual release page from memory, offline."""
import json
import os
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
        page.set_default_timeout(4500)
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
        click("#example")
        get("#content .choice").first.click()
        for lang in ["en", "zh-CN"]:
            assert get("html").get_attribute("lang") == lang
            for width in [320, 375, 768, 960, 1280]:
                page.set_viewport_size({"width":width, "height":950})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (lang, width)
                if width == 1280 and os.getenv("CAPTURE_DOCS") == "1":
                    page.screenshot(path=ROOT / "docs" / f"{lang}.png", full_page=True)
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
