"""Optional Playwright checks of the local build, samples and actual ZIP."""
from base64 import b64decode
from io import BytesIO
import json
import os
from pathlib import Path
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
PAGE = "https://toolbox.test/"


def main():
    engine = os.getenv("TEST_ENGINE", "chromium")
    if engine not in ("chromium", "firefox", "webkit"):
        raise ValueError("Use chromium, firefox or webkit")
    html = (ROOT / "offline.html").read_text(encoding="utf-8")
    payload = json.loads(html.split('<script type="application/json" id="payload">')[1].split("</script>")[0])
    apps = {p["id"]: p for p in payload["apps"]}
    errors = []

    def respond(route):
        if route.request.url == PAGE:
            return route.fulfill(body=html, content_type="text/html; charset=utf-8")
        if route.request.url.startswith(("blob:", "data:")):
            return route.continue_()
        errors.append("Unexpected network request")
        route.abort()

    with sync_playwright() as pw:
        browser = getattr(pw, engine).launch(executable_path=os.getenv(engine.upper()+"_PATH") or None)
        context = browser.new_context(locale="zh-CN", accept_downloads=True, offline=engine=="chromium")
        context.route("**/*", respond)
        context.on("page", lambda p: p.on("pageerror", lambda e: errors.append(str(e))))
        page = context.new_page()
        page.set_default_timeout(10000)
        page.goto(PAGE)
        assert page.locator("html").get_attribute("lang") == "en"
        page.locator("#lang").click()
        assert page.url.endswith("#zh")
        assert page.locator("html").get_attribute("lang") == "zh-CN"
        get = page.locator

        def check_zip(expected):
            with page.expect_download() as event:
                get("#save").click()
            item = event.value
            assert item.suggested_filename == "damienharry-tools.zip"
            with ZipFile(BytesIO(item.path().read_bytes())) as z:
                assert z.testzip() is None
                assert set(z.namelist()) == {k+".html" for k in expected} | {
                    "index.html", "licenses.txt", "sha256sums.txt"}
                assert b"<script" not in z.read("index.html")
                for tag in [b'lang="zh-CN"', b'lang="en"', b'href="#en"', b'href="#zh"']:
                    assert tag in z.read("index.html")
                for slug, key in [("json-pointer-diff", "drift"), ("cueharbor", "padding")]:
                    if slug in expected:
                        for locale in ("en", "zh"):
                            link = f'{slug}.html#{key}-{locale}"'.encode()
                            assert link in z.read("index.html")
                for name, fragment in [("anki-updates","identity"), ("notebook-merge","loop")]:
                    if name in expected:
                        for lang in ("","-zh"):
                            assert f'href="{name}.html#{fragment}{lang}"'.encode() in z.read("index.html")
                if "streamloom" in expected:
                    link=b"streamloom.html#sdk-zh" if get("html").get_attribute("lang")=="zh-CN" else b"streamloom.html#sdk"
                    assert link+b'"' in z.read("index.html")
                for k in expected:
                    rec = apps[k]
                    assert z.read(k+".html") == b64decode(rec["data"])
                    assert payload["licenses"][rec["license"]].encode() in z.read("licenses.txt")
                    if k=="pluraldeck":
                        assert b"intl-messageformat (BSD-3-Clause)" in z.read("licenses.txt")
                        assert b"Copyright (c) 2023, Oath Inc." in z.read(k+".html")
                    if k in ("rowtrail","suite-delta","lagproof"):
                        assert b"xmlchars 2.2.0" in z.read("licenses.txt")
                        assert b"saxes 6.0.0" in z.read(k+".html")
                    assert (rec["sha256"]+"  "+k+".html").encode() in z.read("sha256sums.txt")

        for width in (320, 375, 768, 950, 1320):
            page.set_viewport_size({"width":width,"height":865})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        assert get("article").count() == len(apps)
        for i in range(get(".preset").count()):
            get(".preset").nth(i).click()
            expected = get("input:checked").evaluate_all("els=>els.map(e=>e.value)")
            assert len(expected)>=2
            check_zip(expected)
        get("#clear").click()
        assert not get("#save").get_attribute("href")
        page.keyboard.press("/")
        get("#query").fill("．ＰＮＧ")
        assert get("article:visible h3").all_inner_texts() == ["MaskPair"]
        get("#select").click()
        get("#lang").click()
        check_zip(["maskpair"])
        get("#query").fill("")
        get("#select").click()
        check_zip(apps)
        for i, name in enumerate(apps):
            with context.expect_page(timeout=10000) as event:
                get("article").nth(i).locator(".actions a").first.click()
            tool = event.value
            tool.wait_for_load_state(timeout=10000)
            tool.wait_for_function("document.body && document.body.innerText.trim().length > 20", polling=100, timeout=9000)
            assert tool.url.startswith("blob:") and tool.title(), name
            assert tool.evaluate("!window.opener")
            if name=="anki-updates":
                assert tool.url.endswith("#identity")
                assert "different ID" in tool.locator("#verdict").inner_text()
                tool.locator("[data-case=same]").click()
                assert "same ID" in tool.locator("#verdict").inner_text()
            if name=="notebook-merge":
                assert tool.url.endswith("#loop")
                assert tool.locator("#proof li").count()==3
                assert tool.locator("#save").is_disabled()
                tool.locator("#preferB").click()
                assert tool.locator("#save").is_enabled()
            if name=="streamloom":
                assert tool.url.endswith("#sdk")
                assert "last digit" in tool.locator("#sdkTitle").inner_text()
                tool.locator("#lang").click()
                assert "包裹编号" in tool.locator("#sdkTitle").inner_text()
                tool.locator("#sdkDelta").click()
                tool.locator(".originEvent").last.click()
                assert tool.locator(".snippet mark").inner_text()=="993"
                tool.locator("#close").click()
                tool.locator("#strings").click()
                assert "参数值一致" in tool.locator("#sdkOverview").inner_text()
                tool.locator("#goCompare").click()
                assert tool.locator("#outcome strong").inner_text()=="1"
            if name=="yieldtrace":
                assert tool.locator("#line").input_value()=="8"
                assert "315.94" in tool.locator("#estimate").inner_text()
                tool.locator("#values button").filter(has_text="336 MPa").click()
                assert tool.locator("#line").input_value()=="6"
                tool.locator("#keep").click()
                assert "336.84" in tool.locator("#estimate").inner_text()
                assert "315.94" not in tool.locator("#estimate").inner_text()
                tool.locator("#clear").click()
                tool.locator("#graph img").evaluate("img=>img.decode()")
            if name=="fieldatlas":
                tool.locator(".planner-zh").click()
                tool.locator("#r-summary .r-score").wait_for()
                assert "38" in tool.locator("#r-summary").inner_text()
                assert "简谐振动模型" in tool.locator("#r-why").inner_text()
                tool.locator("#r-use-4").select_option("avoid")
                assert "超出 8" in tool.locator("#r-summary").inner_text()
                tool.locator("#r-reset").click()
                tool.locator("#r-cost-5").fill("16")
                assert tool.locator("#r-variant option").count()==2
                tool.locator("#r-reset").click()
                tool.locator("#w-switch").click()
                tool.locator("#w-adjust").wait_for()
                assert "48" in tool.locator("#r-summary").inner_text()
                tool.locator("#w-adjust").click()
                assert "38" in tool.locator("#r-summary").inner_text()
                tool.locator("#w-lock-2").click()
                assert "48" in tool.locator("#r-summary").inner_text()
                tool.locator("#w-adjust").click()
                assert "挪用 6" in tool.locator("#r-summary").inner_text()
            if name=="chat-export-branch-reader":
                tool.locator("#versions").click()
                tool.locator("#tryClaude").click()
                assert tool.locator("#countPairs").inner_text()=="2 / 2"
                assert "Claude" in tool.locator("#pairMeta").inner_text()
                assert "42" in tool.locator(".snapCard.isB").inner_text()
                tool.locator(".openOriginal").click()
                assert tool.locator("#path").input_value()=="1"
                assert "17" in tool.locator(".jump").inner_text()
                tool.locator("#returnVersions").click()
                tool.locator("#forgetExports").click()
                tool.locator("#sampleExports").click()
                assert "23:40" in tool.locator(".snapCard.isA").inner_text()
                assert "23:10" in tool.locator(".snapCard.isB").inner_text()
                tool.locator(".openOriginal").click()
                assert tool.locator("#path").input_value()=="1"
                assert "23:40" in tool.locator(".jump").inner_text()
                tool.locator("#returnVersions").click()
                tool.locator("[data-mode=edits]").click()
                assert tool.locator(".snapCard.isB mark").inner_text()=="9"
                tool.locator("[data-mode=copies]").click()
                tool.locator(".openMatch").click()
                assert "6" in tool.locator(".jump").inner_text()
                tool.locator("#returnVersions").click()
                tool.locator("#backToReader").click()
                tool.locator("#tryZip").click()
                tool.locator("#tryPhrase").click()
                tool.locator("#importChecked").click()
                tool.locator("#selectionNote").wait_for()
                assert "Lantern Bay" in tool.locator("#messageList").inner_text()
                assert tool.locator("#path").input_value()=="1"
                tool.locator("#excerpt").click()
                tool.locator("#clipTerms").fill("Lantern Bay\nSea Cliffs")
                tool.locator("#clipPreview").wait_for(state="visible")
                tool.frame_locator("#clipPreview").locator("article").filter(has_text="⟦…⟧").wait_for(timeout=9000)
                clip = tool.locator("#clipPreview").get_attribute("srcdoc")
                assert clip.count("⟦…⟧")==2 and "Lantern Bay" not in clip and "mountains" not in clip
                tool.locator("#clipClose").click()
                tool.locator("#clues").click()
                tool.locator("#clueCompare").click()
                assert tool.locator("#selectionList mark").inner_text()=="Pine Valley"
                assert tool.locator("#referenceList mark").inner_text()=="Lantern Bay"
                tool.locator("#clueTrail .back").click()
                tool.locator("#sameClues").click()
                tool.locator("#clueClip").click()
                assert tool.locator("#clipChecks input:checked").count()==2
                tool.locator("#clipClose").click()
            if name=="maskpair":
                tool.locator("#shift").click()
                tool.locator("#tryShift").click()
                tool.locator("#shiftResult").wait_for()
                assert tool.locator("#shiftVector").inner_text()=="x +6 · y +4 px"
                assert tool.locator("#alignedGrid .on").count()==6
            if name=="cueharbor":
                assert tool.url.endswith("#padding-en")
                assert "1.400" in tool.locator("#extra").inner_text()
                tool.locator("#avoid").check()
                assert "4.700" in tool.locator("#cutsInfo").inner_text()
                assert "0.200" in tool.locator("#inside").inner_text()
                tool.locator("#lang").click()
                assert "留白" in tool.locator("#result").inner_text() or "重叠" in tool.locator("#result").inner_text()
            if name=="json-pointer-diff":
                assert tool.url.endswith("#drift-en")
                assert tool.locator("#story .place").all_text_contents()==["HILL","PARK","HILL"]
                tool.locator("#check-fields").click()
                tool.locator("#trip-preview summary").click()
                expect(tool.locator("#preview-body")).to_contain_text("/stops/0/id")
                tool.locator("#collision-demo").click()
                assert tool.locator("#refuse").is_visible() and tool.locator("#save-replay").is_disabled()
                tool.locator("#try-c").click()
                assert tool.locator("#rows tr").count()==5
                tool.locator("#positional").click()
                assert tool.locator("#rows tr").count()==12
                tool.locator("#keyed").click()
                tool.locator(".item.moved").first.click()
                assert "A[2] → B[0]" in tool.locator("#traced").inner_text()
                assert tool.locator("#rows tr").count()==3
            if name=="ipynb-diff-desk":
                tool.locator("#savedHeading").click()
                tool.locator('[data-mode="newError"]').click()
                tool.locator(".resItem").click()
                assert tool.locator("#cellTitle").inner_text()=="A7 → B5"
                tool.locator("#toCleanup").click()
                tool.locator('#verifyPanel[data-tone="review"]').wait_for()
                assert "−808" in tool.locator("#cleanDelta").inner_text()
                assert "#2" in tool.locator("#copyChanges").inner_text()
                tool.locator("#testRight").click()
                tool.locator('#verifyPanel[data-tone="match"]').wait_for()
                tool.locator("#compareCopy").click()
                tool.locator("#savedBody").wait_for()
                assert tool.locator("#resultList .resItem").count()==2
                tool.locator("#toOrder").click()
                tool.locator("#oFare").click()
                assert "160 → 140" in tool.locator("#oFallout").inner_text()
                tool.locator("#oLast").click()
                assert tool.locator("#oStep3 b").inner_text()=="—"
                tool.locator("#evidence5").click()
                assert tool.locator("#oStep3 b").inner_text()=="C3"
                tool.locator("#oPoints").click()
                assert tool.locator("#oResult tbody td").all_text_contents()==["C4","62","64"]
                tool.locator("#oNextPath").click()
                assert tool.locator("#oResult tbody td").all_text_contents()==["C4","64","62"]
            if name=="llm-stream-inspector":
                assert tool.locator("#sent").inner_text()=="2"
                assert tool.locator("#intact").inner_text()=="🌊"
                tool.locator("#demo").select_option("har")
                tool.locator("#load").click()
                tool.locator("#entry").select_option("1")
                tool.locator("#loadBody").click()
                assert tool.locator("#sent").inner_text()=="4"
            if name=="har-silhouette":
                tool.locator("#guide").click()
                tool.locator("#exampleTracks").click()
                tool.locator("#compareTracks").click()
                tool.locator("#comparison").wait_for()
                assert tool.locator("#delta").inner_text()=="+430 ms"
            if name=="pluraldeck":
                assert tool.locator(".score strong").inner_text()=="32"
                tool.locator("#applySwap").click()
                assert tool.locator(".score strong").inner_text()=="33"
                tool.locator("#samples").click()
                tool.locator("#demo-scope").click()
                assert tool.locator(".denominator").inner_text()=="32"
                tool.locator("#seeExcluded").click()
                assert tool.locator("#branch-18").get_attribute("aria-pressed")=="true"
                tool.locator("#restoreScope").click()
                assert tool.locator(".denominator").inner_text()=="33"
                tool.locator("#nav-compare").click()
                assert tool.locator(".deltaStat .score strong").inner_text()=="6"
                assert tool.locator(".deltaRow").count()==8
                tool.locator("#addTests").click()
                assert tool.locator("#addTests").count()==0
                assert tool.locator(".deltaStat .score strong").inner_text()=="6"
                tool.locator("#fixDemo").click()
                assert tool.locator(".deltaStat .score strong").inner_text()=="0"
            if name=="lagproof":
                assert tool.locator("#live strong").inner_text()=="4 / 6"
                tool.locator("#demo-values").click()
                assert tool.locator(".case-row").count()==3
                tool.locator(".case-row").nth(1).click()
                assert tool.locator("#delay").input_value()=="120"
                assert tool.locator("#live strong").inner_text()=="2 / 3"
                tool.locator("#demo-aligned").click()
                tool.locator("#proof .choices button").first.click()
                assert tool.locator("#live strong").inner_text()=="6 / 6"
            if name=="rowtrail":
                tool.locator("#example").click()
                tool.locator("#content .choice").nth(2).click()
                tool.locator("#twoTabs").wait_for()
                tool.locator(".sheetPanel .primary").click()
                tool.locator("#sheetInfo").wait_for()
                assert tool.locator("#rows button").count()==7
                assert tool.locator("#name1").inner_text().startswith("After")
                tool.locator("#mergeTab").click()
                assert tool.locator("#mergeFound").inner_text()=="7 / 7"
                assert tool.locator(".m-number").inner_text().startswith("2")
                tool.locator("#mergePin5").click()
                assert tool.locator(".m-number").inner_text().startswith("3")
                tool.locator("#mergePin2").click()
                assert tool.locator(".m-board.m-blocked").is_visible()
                tool.locator("#mergeReset").click()
                tool.locator("#compareTab").click()
                assert tool.locator("#rows button").count()==7
            if name=="article-heading-map":
                tool.locator("#oldLink").click()
                tool.locator(".load").click()
                assert tool.locator(".missing").count()==1
                assert tool.locator(".download").is_disabled()
                tool.locator(".repair").click()
                assert tool.locator(".download").is_enabled()
                rows=tool.locator(".output").input_value().splitlines()
                assert len(rows)==3 and "#studio-gain)" in rows[1] and "blob:" not in "".join(rows)
            if name=="source-shelf-browser":
                tool.locator("#detail mark").first.wait_for()
                assert tool.locator(".alternate .key").inner_text()=="S2"
                tool.locator("#bibliography > summary").click()
                tool.locator("#makeRefs").click()
                assert tool.locator("#citeKeys").input_value()=="[@trial-S1] [@trial-S2]"
                tool.locator("#exitExample").click()
                assert tool.locator("#mode").inner_text() in ("Temporary notebook", "临时笔记本")
            if name=="heading-bridge":
                assert tool.locator("#current").inner_text()=="#gain-1"
                tool.locator("#prefer").click()
                tool.locator('[data-profile="github"]').click()
                tool.locator("#tryPage").click()
                assert tool.locator("#obsRows [data-state=wrong]").count()==1
                tool.locator("#review").click()
                tool.locator("#preview").click()
                tool.locator("#tryPage").click()
                assert tool.locator("#obsRows [data-state=correct]").count()==5
                tool.locator("#trySwap").click()
                assert tool.locator("#obsRows [data-state=rerouted]").count()==2
            if name=="duet-evidence":
                tool.locator("#now mark strong").wait_for(timeout=9000)
                assert tool.locator("#old mark strong").inner_text()=="15"
                assert tool.locator("#now mark strong").inner_text()=="18"
                assert tool.locator("#savePage").is_disabled()
                tool.locator("#demoResolved").click()
                tool.locator("#savePage:enabled").wait_for()
                tool.locator("#strict").check()
                assert tool.locator("#savePage").is_disabled()
                tool.locator("#showGaps").click()
                assert tool.locator("#gEdition1 .gHit").count()==1
                tool.locator('[data-demo-gap="mixed"]').click()
                tool.locator("[data-cap]").first.click()
                assert tool.locator("[data-control=mode]").count()==0
                tool.locator("[data-cap]").last.click()
                tool.locator("[data-control=mode]").select_option("hidden")
                assert tool.locator(".gText .gHit").count()==1
            if name=="csv-markdown-workbench":
                tool.locator('#verdict[data-state="stale"]').wait_for(timeout=9000)
                assert tool.locator("#preview .hot").inner_text()=="5"
                assert "12 → 5" in tool.locator("#which").inner_text()
                tool.locator("#samplePrivate").click()
                tool.locator('#verdict[data-state="current"]').wait_for()
                assert tool.locator("#saveDoc").is_disabled()
                tool.locator("#sampleManual").click()
                tool.locator('#verdict[data-state="conflict"]').wait_for()
                assert tool.locator("#saveBlock").is_disabled()
                tool.locator("#sampleMissing").click()
                assert tool.locator("#save").is_disabled()
            if name=="subtitle-offset-studio":
                tool.locator("#openCuts").click()
                tool.locator("#cueRows .cue").first.wait_for(timeout=9000)
                assert tool.locator("#cueRows .cue").count()==2
                assert tool.locator("#cutStart").input_value()=="6000"
                tool.locator("#agreed").check()
                assert tool.locator("#saveTrack").is_enabled()
                tool.locator("#late").click()
                assert tool.locator("#cutStart").input_value()=="8000"
                assert not tool.locator("#agreed").is_checked()
                assert tool.locator("#saveTrack").is_disabled()
                tool.locator("#openShift").click()
                tool.locator("#studio").wait_for(timeout=9000)
            if name=="bilingual-subtitle-weaver":
                tool.locator("#watch").click()
                tool.locator("#applyShift").wait_for()
                assert "24/25" in tool.locator("#applyShift").inner_text()
                tool.locator("#applyShift").click()
                tool.locator("#jumpLast").click()
                assert tool.locator("#segmentNum").inner_text()=="#24 / 24"
                tool.locator("#cardJump").click()
                tool.locator("#caseBike").click()
                assert tool.locator("#getAnki").is_disabled()
                tool.locator("#laterOne").click()
                assert "2 ms" in tool.locator("#cardStats").inner_text()
                tool.locator("#equalSplit").click()
                tool.locator('[data-group="A2+A3/B2"]').click()
                assert tool.locator("#getAnki").is_enabled()
                tool.locator("#showAnswer").click()
                assert "六点" in tool.locator("#backText").inner_text()
            if name=="close-price-lab":
                assert tool.locator("#possible").inner_text()=="25.06%"
                tool.locator("#below").click()
                assert tool.locator("#possible").inner_text()=="24.9959%"
                tool.locator("#middle").click()
                assert tool.locator("#bands li").count()==5
                tool.locator("#found").fill("100")
                assert tool.locator("#decision").get_attribute("data-result")=="possible"
            if name=="rehearsal-delta":
                assert "38" in tool.locator("#title").inner_text()
                assert tool.locator("tbody tr:last-child .shifted").count()==3
                tool.locator("#cap").select_option("1")
                assert "34" in tool.locator("#title").inner_text()
                tool.locator("#pin").click()
                assert tool.locator("#calendar").is_disabled()
            if name=="papertrail-bridge":
                assert tool.locator("#focus").inner_text()=="lin24a"
                assert tool.locator(".book.match .key").inner_text()=="lin24c"
                tool.locator("#preview").click()
                assert tool.locator(".book.match .key").inner_text()=="lin24a"
                tool.locator("#problem").click()
                assert tool.locator("#save").is_disabled()
                tool.locator("#dSwitch").click()
                assert tool.locator(".dRow.alert").count()==2
                assert tool.locator(".dProof").inner_text().find("[1, p. 8]")!=-1
                tool.locator("#dCopies").click()
                tool.locator("#dMax").click()
                assert tool.locator(".dRow.alert").count()==3
                tool.locator("#dPickB").fill("1")
                tool.locator(".dConfirm button").click()
                assert tool.locator(".dRow.alert").count()==1
                tool.locator("#dSwitch").click()
                assert tool.locator("#save").is_disabled()
            if name=="omitmap":
                assert tool.locator("#gone").inner_text()=="10"
                assert tool.locator("#joint").inner_text()=="8"
                tool.locator(".from button").first.click()
                assert tool.locator("#gone").inner_text()=="1"
                assert tool.locator(".pathBox.to.lost").count()==0
                tool.locator("#guide").click()
                tool.locator("#swapExample").click()
                assert tool.locator("#deltaStats strong").all_inner_texts()==["21 → 21","19 → 19","2","2"]
                assert tool.locator(".pick").count()==2
            if name=="buildslip":
                assert tool.locator("#track i.passed").count()==4
                assert tool.locator("#track i.over").count()==2
                tool.locator("#input-timing").fill("430")
                assert tool.locator("#track i.over").count()==1
                tool.locator("#inspectPatch").click()
                assert tool.locator("#pcMeasured").inner_text()=="77.77%"
                tool.locator('#pcFilters [data-filter="missed"]').click()
                assert tool.locator(".pcNum").all_inner_texts()==["+10","+13"]
                tool.locator("#pcBack").click()
                assert tool.locator("#track i.over").count()==1
                tool.locator("#tryNpm").click()
                assert tool.locator("#input-npm").input_value()=="0"
                assert tool.locator(".npmTrack .arriving").count()==2
                tool.locator("#input-npm").fill("2")
                assert tool.locator("#track i.passed").count()==1
                tool.locator("#tryMerge").click()
                assert tool.locator(".proofCounts strong").all_text_contents()==["0","2","2"]
                tool.locator("#proof-pinned").click()
                assert tool.locator("#track i.over").count()==1
                tool.locator("#proof-blocked").click()
                tool.locator("#input-merge").fill("100000")
                assert tool.locator("#track i.review").count()==1
                assert tool.locator(".proofCounts strong").all_text_contents()==["2","1","1"]
                tool.locator("#tryIcu").click()
                assert tool.locator("#check-reach").get_attribute("data-state")=="over"
                tool.locator("#icu-original").click()
                assert tool.locator("#check-icu").get_attribute("data-state")=="over"
                tool.locator("#icu-fixed").click()
                assert tool.locator("#track i.passed").count()==2
                tool.locator("#tryWording").click()
                assert tool.locator(".wordingGraph .proofCounts strong").all_text_contents()==["3","0","3"]
                assert tool.locator("#check-wording").get_attribute("data-state")=="over"
                tool.locator("#wording-reviewed").click()
                assert tool.locator(".wordingGraph .proofCounts strong").all_text_contents()==["3","3","0"]
                assert tool.locator("#track i.passed").count()==1
                tool.locator("#wording-scope").click()
                tool.locator("#input-wording").fill("384")
                assert tool.locator("#track i.review").count()==1
            if name=="suite-delta":
                assert tool.locator("#lost").inner_text()=="4"
                tool.locator('#matrix [data-from="pass"][data-to="skip"]').click()
                assert tool.locator("#found").inner_text()=="1"
                tool.locator("#guide").click()
                tool.locator("#xmlExample").click()
                assert tool.locator("#lost").inner_text()=="3"
                tool.locator('[data-filter="moves"]').click()
                assert tool.locator("#found").inner_text()=="1"
                tool.locator("#sharding").click()
                tool.locator("#estimateChart strong").wait_for(timeout=9000)
                assert "50" in tool.locator("#estimateChart strong").inner_text()
                tool.locator("#timingShift").click()
                assert "28" in tool.locator("#actualChart .worse").inner_text()
                tool.locator("#inventoryDemo").click()
                tool.locator("#pickJob").select_option("1")
                assert tool.locator("#saveList").is_enabled()
            if name in ("study-session-ledger", "physics-notebook-atlas"):
                assert tool.locator("#temporary").is_visible()
            if name=="review-calendar-ics":
                tool.locator("#openPlanner").click()
                tool.locator("#raiseSlots").wait_for(timeout=9000)
                assert "8 / 9" in tool.locator("#planMetrics").inner_text()
                tool.locator("#raiseSlots").click()
                assert "9 / 9" in tool.locator("#planMetrics").inner_text()
                assert tool.locator("#exportEvents").is_enabled()
                tool.locator("#planUndo").click()
                assert tool.locator("#exportEvents").is_disabled()
            if name=="study-session-ledger":
                tool.locator("#subject").fill("Offline fixture")
                tool.locator("button[type=submit]").click()
                assert "Offline fixture" in tool.locator("#entries").inner_text()
                tool.locator("#studyDates summary").click()
                with tool.expect_download() as handoff:
                    tool.locator("#saveDates").click()
                dates=json.loads(handoff.value.path().read_bytes())
                assert dates=={"format":"study-dates/1","topics":[{"topic":"Topic 01","studied":tool.locator("#day").input_value()}]}
                with tool.expect_download() as saved:
                    tool.locator("#backup").click()
                rows=json.loads(saved.value.path().read_bytes())
                assert len(rows)==1 and rows[0]["subject"]=="Offline fixture"
            if name=="physics-notebook-atlas":
                assert tool.locator("#keep").is_disabled()
            tool.close()
        assert not errors, errors
        context.close()
        browser.close()
        print(f"Checked {len(apps)} launches, both languages, layouts and ZIP selection in {engine}.")


if __name__ == "__main__":
    main()
