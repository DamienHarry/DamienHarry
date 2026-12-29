"""Optional offline end-to-end tests against the bundled page."""
import gzip
import io
import json
import os
import zipfile
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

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
        expect(get("#count")).to_have_text("3")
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
        expect(get("#notice")).to_contain_text("retained")
        assert "PRIVATE_CANARY" not in get("#notice").inner_text()
        assert "retained" in get("#notice").inner_text()
        click("#clear")
        copy = download(page, "#offline")
        assert "PRIVATE_" not in copy and "MIT License" in copy
        pages[ORIGIN + "copy"] = copy.encode()
        page.goto(ORIGIN + "copy")
        assert get("#rows button").count() == 15

        # The ordered pair in the demo, its sign, coverage and resource drill-down.
        click("#compare")
        assert get("#delta").inner_text()=="+430 ms"
        assert get("#elapsed tbody tr").count()==6
        assert get("#elapsed tbody tr").nth(2).inner_text().endswith("+230")
        assert "580 ms" in get("#detail .soloBreak").inner_text()
        click("#breakdown summary")
        for lang in ["en","zh-CN"]:
            assert get("html").get_attribute("lang")==lang
            for width in [320,375,660,768,960,1340]:
                page.set_viewport_size({"width":width,"height":900})
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
                assert page.evaluate("[...document.querySelectorAll('.changeTableWrap')].every(d=>d.scrollWidth<=d.clientWidth)")
            click("#lang")
        get('#typeStats button[data-kind="data"]').click()
        assert get("#rows button").count()==3
        assert get("#sort").input_value()=="waitSort"
        assert get("#selection").inner_text().startswith("#11")
        assert get("#kind").evaluate("el=>document.activeElement===el")
        click("#swap")
        assert get("#delta").inner_text()=="-430 ms"
        assert get("#breakdown").evaluate("el=>el.open")
        assert get("#wait95").get_attribute("title")=="480 ms"
        click("#swap")
        click("#share")
        assert get("#content .choice").count()==6
        example=json.loads(download(page,"#content .choice:nth-of-type(2)"))
        assert example["delta"]["span"]==430 and example["current"]["requests"]==15
        click("#compare")
        assert get("#comparison").is_hidden() and get("#elapsed").text_content()==""

        # Real file selection, invalid second file, adding a baseline to a
        # single current run, and privacy of both exports and the offline copy.
        def uploaded(payload):
            return {"name":"PRIVATE_CAPTURE.har","buffer":payload.encode(),"mimeType":"application/json"}
        raw=(ROOT/"examples/demo.har").read_text(encoding="utf8")
        base=(ROOT/"examples/baseline.json").read_text(encoding="utf8")
        get("#file").set_input_files([uploaded(base),uploaded(raw)])
        get("#comparison").wait_for()
        assert get("#delta").inner_text()=="+430 ms"
        assert get("#tag").is_hidden()
        get("#file").set_input_files([uploaded(portable),uploaded("PRIVATE_BAD")])
        expect(get("#notice")).to_contain_text("retained")
        assert get("#delta").inner_text()=="+430 ms" and get("#count").inner_text()=="15"
        get("#file").set_input_files([uploaded(raw),uploaded(raw),uploaded(raw)])
        assert "one file" in get("#notice").inner_text()
        assert get("#delta").inner_text()=="+430 ms"
        load(page,raw)
        get("#comparison").wait_for(state="hidden")
        assert "Add baseline" in get("#compare").inner_text()
        with page.expect_file_chooser() as fc:
            click("#compare")
        fc.value.set_files(uploaded(json.dumps(data)))
        get("#comparison").wait_for()
        assert get("#caution p").count()==2
        click("#share")
        delta_md=download(page,"#content .choice:nth-of-type(1)")
        click("#share")
        delta_json=download(page,"#content .choice:nth-of-type(2)")
        cmp=json.loads(delta_json)
        assert cmp["baseline"]["requests"]==3 and cmp["delta"]["requests"]==12
        assert "Incomplete coverage" in delta_md and "resource mix changed" in delta_md
        for body in [delta_json,delta_md,get("body").text_content(),download(page,"#offline")]:
            assert "PRIVATE_" not in body and "private.example" not in body
        assert '"site"' not in delta_json and '"parts"' not in delta_json
        click("#swap")
        assert get("#count").inner_text()=="3" and get("#caution p").count()==2
        click("#compare")
        assert get("#count").inner_text()=="3" and get("#comparison").is_hidden()
        click("#clear")
        assert not get("#span").get_attribute("title") and not get("#wait95").get_attribute("title")
        assert not get("#elapsed").inner_text() and get("#compare").is_hidden()
        click("#demo")
        # Compressed input and multi-track decisions stay local.
        click("#guide")
        with page.expect_download() as fixture:
            click("#getTracks")
        assert fixture.value.path().read_bytes()==(ROOT/"examples/two-runs.zip").read_bytes()
        click("#exampleTracks")
        expect(get("#compareTracks")).to_be_enabled()
        for w in (320,375,650,1320):
            page.set_viewport_size({"width":w,"height":890})
            assert get("#modal").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        get("#zip-base").select_option("2")
        assert get("#compareTracks").is_disabled()
        get("#zip-current").select_option("1")
        click("#compareTracks")
        expect(get("#delta")).to_have_text("-430 ms")
        assert "Track 2 / 2" in get("#sources").inner_text()
        click("#swap")
        expect(get("#delta")).to_have_text("+430 ms")
        assert "Track 1 / 2" in get("#sources").inner_text().split("Current")[0]
        click("#share")
        assert json.loads(download(page,"#content .choice:nth-of-type(2)"))==example
        get("#file").set_input_files(ROOT/"examples/two-runs.zip")
        get("#compareTracks").wait_for()
        page.keyboard.press("Escape")
        expect(get("#notice")).to_contain_text("canceled")
        assert get("#delta").inner_text()=="+430 ms"
        get("#file").set_input_files(ROOT/"examples/two-runs.zip")
        get("#content .choice").nth(0).click()
        expect(get("#comparison")).to_be_hidden()
        expect(get("#span")).to_have_attribute("title","2,410 ms")
        get("#file").set_input_files(ROOT/"examples/demo.har.gz")
        expect(get("#sources")).to_have_text("gzip")
        expect(get("#span")).to_have_attribute("title","2,840 ms")
        get("#baseFile").set_input_files(ROOT/"examples/two-runs.zip")
        get("#content .choice").nth(0).click()
        expect(get("#delta")).to_have_text("+430 ms")
        assert not get("#compareTracks").count()
        get("#file").set_input_files(ROOT/"examples/sample-zip64.zip")
        expect(get("#comparison")).to_be_hidden()
        expect(get("#sources")).to_have_text("HAR · ZIP")
        def compressed(contents,name="PRIVATE_DATA.har.gz"):
            return {"name":name,"buffer":contents,"mimeType":"application/octet-stream"}
        with io.BytesIO() as out:
            with zipfile.ZipFile(out,"w",zipfile.ZIP_DEFLATED) as archive:
                archive.writestr("resources/PRIVATE_SCREENSHOT.png",b"PRIVATE_PAYLOAD")
                archive.writestr("PRIVATE_FILENAME.har",json.dumps(data))
            zipped=compressed(out.getvalue(),"PRIVATE_FILENAME.har.zip")
        get("#file").set_input_files([zipped,compressed(gzip.compress(raw.encode()))])
        expect(get("#comparison")).to_be_visible()
        click("#share")
        assert json.loads(download(page,"#content .choice:nth-of-type(2)"))==cmp
        assert "PRIVATE_" not in get("body").text_content()
        assert "PRIVATE_" not in download(page,"#offline")
        get("#file").set_input_files(compressed(gzip.compress(raw.encode())[:-6]))
        expect(get("#notice")).to_contain_text("retained")
        assert get("#comparison").is_visible()
        get("#file").set_input_files(compressed(gzip.compress(b"x"*(32*1024*1024+1))))
        expect(get("#notice")).to_contain_text("32 MiB")
        assert get("#comparison").is_visible() and get("#count").inner_text()=="15"
        get("#file").set_input_files(compressed(b"not a trace","PRIVATE_FILE.network"))
        expect(get("#notice")).to_contain_text(".network")
        click("#clear")
        assert get("#sources").is_hidden() and not get("#sources").text_content()
        assert not problems, problems
        print("Passed offline imports, exports, disclosures, controls and layouts", browser.version)
        browser.close()


if __name__ == "__main__":
    main()
