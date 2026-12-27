"""Complete a free match, deny clipboard access and reopen its public replay."""
import base64
import gzip
import json
import os
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get("BUILDERWARS_TEST_URL", "http://127.0.0.1:5178").rstrip("/")
OUT = Path(__file__).resolve().parents[1] / "output" / "playwright"
OUT.mkdir(parents=True, exist_ok=True)


def manual(page, button, label):
    page.locator(button).click()
    modal = page.get_by_role("dialog", name="Copy manually")
    modal.wait_for()
    text = modal.get_by_role("textbox", name=label, exact=True)
    assert text.get_attribute("readonly") is not None
    assert text.evaluate("e=>document.activeElement===e && e.selectionStart===0 && e.selectionEnd===e.value.length")
    assert modal.evaluate("e=>e.clientWidth>=e.scrollWidth-1")
    value = text.input_value()
    text.evaluate("e=>e.setSelectionRange(0,0)")
    modal.get_by_role("button", name="Select all").click()
    assert text.evaluate("e=>e.selectionEnd===e.value.length && e.selectionStart===0")
    assert "denied" not in page.locator("#notice").inner_text().lower()
    if button == "#share":
        page.screenshot(path=OUT / f"share-fallback-{page.viewport_size['width']}.png")
        page.keyboard.press("Escape")
    else:
        modal.get_by_role("button", name="Done").click()
    modal.wait_for(state="detached")
    assert page.locator(button).evaluate("e=>document.activeElement===e")
    return value


with sync_playwright() as p:
    browser = p.chromium.launch()
    try:
        for width, status in [(320, "missing"), (390, "denied"), (1440, "denied")]:
            context = browser.new_context(viewport={"width": width, "height": 840}, reduced_motion="reduce")
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.set_default_timeout(9000)
            page.add_init_script("""Object.defineProperty(navigator, "clipboard", {get(){
                if (window.copyAllowed) return {writeText:async t=>{window.copied=t}};
                return """ + ("undefined" if status == "missing" else
                '{writeText:async()=>{throw new DOMException("Denied","NotAllowedError")}}') + "}})")
            page.goto(BASE)
            page.locator("#board .cell").first.wait_for()
            page.locator("[data-game=connect4]").click()
            for seat in [0, 1]:
                page.locator(f'[data-seat="{seat}"]').click()
                page.locator("#agent-kind").select_option("human")
                page.locator("#agent-name").fill(f"Player {seat + 1}")
                if not page.locator("#connection-advanced").evaluate("el=>el.open"):
                    page.locator("#connection-advanced > summary").click()
                page.locator("#strategy").fill("LOCAL-ONLY-MARKER")
                page.locator("#agent-form button[type=submit]").click()
            for cell in [0, 1, 0, 1, 0, 1, 0]:
                page.locator(f'[data-cell="{cell}"]').click()
            page.locator("#result-title").filter(has_text="Player 1 wins").wait_for()
            link = manual(page, "#share", "Replay link")
            fragment = urlparse(link).fragment
            encoded = parse_qs(fragment)["replay"][0]
            record = json.loads(gzip.decompress(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4))))
            assert "LOCAL-ONLY-MARKER" not in json.dumps(record)
            assert all(not a["strategy"] for a in record["agents"])
            assert "#setup=" in manual(page, "#copy-setup", "Setup link")
            assert "#replay=" in manual(page, "#copy-caption", "Result caption and replay link")
            page.evaluate("window.copyAllowed=true")
            page.locator("#share").click()
            page.wait_for_function("()=>window.copied?.includes('#replay=')")
            assert not page.locator("#manual-share").count()
            second = browser.new_page(viewport={"width": width, "height": 840})
            second.goto(BASE + "/#" + fragment)
            second.locator("#result-title").filter(has_text="Player 1 wins").wait_for(timeout=10000)
            assert second.locator("#ply").inner_text() == "PLY 07"
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert not errors, errors
            second.close()
            context.close()
            print("PASS", width, status, "manual copy, successful copy, private fields and replay restore", flush=True)
    finally:
        browser.close()
