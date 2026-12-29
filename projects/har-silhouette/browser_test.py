"""Optional offline end-to-end tests against the bundled page."""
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


def load(page, text):
    page.locator("#file").set_input_files({
        "name": "PRIVATE_FILENAME.har", "mimeType": "application/json", "buffer": text.encode()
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
        pages = {ORIGIN: (ROOT / "index.html").read_bytes()}

        def route(request):
            url = request.request.url
            if url not in pages:
                problems.append(url)
                return request.abort()
            return request.fulfill(content_type="text/html", body=pages[url])

        context.route("**/*", route)
        page = context.new_page()
        page.set_default_timeout(5000)
        page.on("pageerror", lambda e: problems.append(str(e)))
        page.goto(ORIGIN)
        get, click = page.locator, page.click
        assert get("#rows button").count() == 15
        assert get("#selection").inner_text().startswith("#11")
        assert "610 ms" in get("#detail .hint").inner_text()
        for lang in ["en", "zh-CN"]:
            assert get("html").get_attribute("lang") == lang
            # Keep the button name in sync with its visible columns.
            row = get("#rows button").nth(10)
            assert not row.get_attribute("aria-label")
            assert "610 ms" in row.get_attribute("aria-description")
            assert "840 ms" in row.inner_text()
            for width in [320, 375, 768, 960, 1340]:
                page.set_viewport_size({"width":width, "height":950})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (lang, width)
                if width == 1340 and os.getenv("CAPTURE_DOCS") == "1":
                    page.screenshot(path=ROOT / "docs" / f"{lang}.png", full_page=True)
            click("#lang")
        click("#zoomGap")
        assert 0 < get("#rows button").count() < 15
        click("#zoomGap")
        get("#filters button").nth(1).click()
        assert get("#rows button").count() == 1
        assert get("#selection").inner_text().startswith("#8")
        get("#filters button").first.click()
        get("#sort").select_option("soloSort")
        assert get("#selection").inner_text().startswith("#11")
        click("#next")
        assert get("#selection").inner_text().startswith("#1")
        page.keyboard.press("k")
        assert get("#selection").inner_text().startswith("#11")
        data = json.loads((ROOT / "examples/demo.har").read_text(encoding="utf-8"))
        data["log"]["entries"] = data["log"]["entries"][:3]
        first = data["log"]["entries"][0]
        first["request"]["url"] = "https://private.example/a?q=PRIVATE_CANARY"
        first["request"]["headers"] = [{"name":"X-Demo", "value":"PRIVATE_CANARY"}]
        first["response"]["content"]["text"] = "<h1>PRIVATE_CANARY</h1>"
        first["_resourceType"] = "PRIVATE_CANARY"
        first["time"] = 120
        load(page, json.dumps(data))
        page.wait_for_function("document.querySelector('#count').textContent==='3'")
        assert "inconsistent" in get("#quality").inner_text()
        exports = []
        for i in range(4):
            click("#share")
            exports.append(download(page, f"#content .choice:nth-of-type({i+1})"))
        md, story, portable, counts = exports
        assert "## HAR Silhouette" in md and "<script" not in story
        assert len(json.loads(portable)["requests"]) == json.loads(counts)["requests"] == 3
        for body in [*exports, get("body").text_content(), download(page, "#offline")]:
            assert "PRIVATE_" not in body and "private.example" not in body
        pages[ORIGIN + "snapshot"] = story.encode()
        snapshot = context.new_page()
        snapshot.goto(ORIGIN + "snapshot")
        assert snapshot.locator("tbody tr").count() == 3
        assert snapshot.locator("script").count() == 0
        snapshot.close()
        click("#clear")
        assert get("#rows button").count() == 0 and get("#share").is_disabled()
        load(page, portable)
        get("#results").wait_for(state="visible")
        assert get("#count").inner_text() == "3"
        load(page, "PRIVATE_CANARY bad JSON")
        get("#notice").wait_for(state="visible")
        assert "PRIVATE_CANARY" not in get("#notice").inner_text()
        assert "retained" in get("#notice").inner_text()
        click("#clear")
        copy = download(page, "#offline")
        assert "PRIVATE_" not in copy and "MIT License" in copy
        pages[ORIGIN + "copy"] = copy.encode()
        page.goto(ORIGIN + "copy")
        assert get("#rows button").count() == 15
        assert not problems, problems
        print("Passed offline imports, exports, disclosures, controls and layouts", browser.version)
        browser.close()


if __name__ == "__main__":
    main()
