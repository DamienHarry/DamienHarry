"""Playwright checks for the local guide. Never execute files or use the OS clipboard."""
import argparse
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

import pack

URL = "https://commands.test/"
SIMULATE = """
window.saved = [];
window.refuse = false;
Object.defineProperty(navigator,"clipboard",{value:{async writeText(text){
  if(window.refuse) throw Error("Clipboard unavailable");
  window.saved.push(text);
}}});
"""


def fake(name, data):
    return {"name": name, "mimeType": "application/octet-stream", "buffer": data}


def cases(page, assets, scenes, zh):
    get = page.locator
    page.goto("about:blank")
    page.goto(URL + ("#reader-zh" if zh else "#reader"))
    expect(get("html")).to_have_attribute("lang", "zh-CN" if zh else "en")
    expect(get(".list button")).to_have_count(len(scenes))
    expect(get("#checks li")).to_have_count(0)
    for i, scene in enumerate(scenes):
        get(".list button").nth(i).click()
        expect(get(".list [aria-pressed=true]")).to_have_count(1)
        expect(get("#question")).to_have_text(scene["title"][zh])
        assert page.url == URL + "#" + scene["id"] + ("-zh" if zh else "")
        expect(get("#downloads a")).to_have_count(len(scene["tools"]))
        for j, key in enumerate(scene["tools"]):
            tag, filename, _, _ = assets[key]
            download = pack.REPO + key + "/releases/download/" + tag + "/" + filename
            expect(get("#downloads a").nth(j)).to_have_attribute("href", download)
            expect(get("#sources a").nth(j)).to_have_attribute("href", pack.REPO + key + "/releases/tag/" + tag)
        expected = scene["command"] + (" --zh" if zh and scene.get("localized") else "")
        assert get("#command").inner_text() == expected
        get("#copy").click()
        expect(get("#copyNote")).not_to_be_empty()
        assert page.evaluate("window.saved.at(-1)") == expected
        if scene["id"] == "notebook":
            for cmd in ("python3", "py", "python"):
                get("#python").select_option(cmd)
                assert get("#command").inner_text() == expected.replace("python ", cmd + " ")
                expect(get("#copyNote")).to_be_empty()
        for width in [320, 390, 768, 1024, 1280]:
            page.set_viewport_size({"width": width, "height": 840})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (width, scene["id"])
            assert page.evaluate("!document.querySelector('pre').scrollLeft")
            assert get("pre").evaluate("p=>p.scrollWidth<=p.clientWidth+1")
    page.evaluate("window.refuse=true")
    get("#copy").click()
    page.wait_for_function("getSelection().toString()===document.getElementById('command').textContent")
    get("#lang").click()
    expect(get("#question")).to_have_text(scenes[-1]["title"][not zh])
    get("#jump").click()
    expect(get("#checkArea")).to_be_focused()


def checks(page, inputs):
    get = page.locator
    page.goto("about:blank")
    page.goto(URL + "#reader")
    get("#show").click()
    expect(get("#proofs code")).to_have_count(len(pack.SCRIPTS))
    get("#files").set_input_files(fake("private-name.cjs", b"tiny"))
    expect(get("#checks")).to_contain_text("Size differs")
    assert "private-name" not in get("body").inner_text() + page.url
    get("#files").set_input_files([fake(f"sample-{i}.cjs", b"tiny") for i in range(len(pack.SCRIPTS)+1)])
    expect(get("#checks")).to_contain_text("one to six")
    get("#files").set_input_files(fake("compare.cjs", bytes(pack.sources()[1]["compare.cjs"][0])))
    expect(get("#checks")).to_contain_text("No checksum matches")
    if inputs:
        files = [fake(k, v) for k, v in sorted(inputs.items())]
        get("#files").set_input_files(files)
        expect(get("#checks li:not(.warn)")).to_have_count(len(pack.SCRIPTS))
        get("#files").set_input_files(files[:1] * 2)
        expect(get("#checks li.warn")).to_have_count(1)
        expect(get("#checks li.warn")).to_contain_text("Repeated")
        script = inputs["compare.cjs"]
        get("#files").set_input_files(fake("renamed.pyz", script))
        expect(get("#checks li.warn")).to_contain_text("filename differs")
        get("#files").set_input_files(fake("compare.cjs", bytes([script[0] ^ 1]) + script[1:]))
        expect(get("#checks li.warn")).to_contain_text("No checksum matches")
        get("#lang").click()
        expect(get("#checks li.warn")).to_contain_text("不匹配")
        assert "renamed.pyz" not in get("body").inner_text() + page.url


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-dir", type=Path, help="also test the six pinned release files")
    opts = parser.parse_args()
    base, pins = pack.sources()
    _, assets, scenes = pack.manifest(base["index.html"])
    inputs = {}
    if opts.from_dir:
        inputs = {n: pack.checked_read(opts.from_dir / n, size) for n, (size, _) in pins.items()}
        pack.verified(base, pins, inputs)
    engine = os.getenv("TEST_ENGINE", "chromium")
    assert engine in ("chromium", "firefox", "webkit")
    errors = []

    def respond(route):
        if route.request.url == URL:
            return route.fulfill(body=base["index.html"], content_type="text/html; charset=utf-8")
        errors.append("external request")
        route.abort()

    with sync_playwright() as pw:
        browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper() + "_PATH") or None)
        ctx = browser.new_context(offline=engine == "chromium", locale="zh-CN")
        ctx.route("**/*", respond)
        ctx.add_init_script(SIMULATE)
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(9000)
        for zh in [False, True]:
            cases(page, assets, scenes, zh)
        checks(page, inputs)
        assert not errors, errors
        browser.close()
        print(engine, "nine examples, both languages, layout, copying and local verification passed")


if __name__ == "__main__":
    main()
