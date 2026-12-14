"""Fixed-position mastery, recovery and input acceptance; no provider traffic."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

BASE = os.environ.get("BUILDERWARS_TEST_URL", "http://127.0.0.1:5178").rstrip("/")
OUT = Path(__file__).parents[1] / "output" / "playwright" / "draw-mastery"
OUT.mkdir(parents=True, exist_ok=True)
KEY = "builderwars.draw-mastery.v1"

with sync_playwright() as p:
    launch = {"executable_path": os.environ["BUILDERWARS_BROWSER_EXECUTABLE"]} if os.environ.get("BUILDERWARS_BROWSER_EXECUTABLE") else {}
    browser = p.chromium.launch(**launch)
    errors, external = [], []

    def track(context):
        context.on("page", lambda page: page.on("pageerror", lambda error: errors.append(str(error))))
        def guard(route):
            if urlsplit(route.request.url).netloc != urlsplit(BASE).netloc:
                external.append(route.request.url)
                route.abort()
            else:
                route.continue_()
        context.route("**/*", guard)
        return context

    context = track(browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True))
    page = context.new_page()
    page.goto(BASE + "/hold-the-draw")
    # Original shared puzzle and its alternatives remain usable.
    page.locator('[data-cell="a3"]').tap()
    expect(page.locator("#answer")).to_have_attribute("data-solved", "true")
    page.locator('[data-cell="c3"]').tap()
    expect(page.locator("#answer")).to_contain_text("different move")

    page.locator("#mastery-launch").tap()
    expect(page.locator('[data-mastery-cell="0"]')).to_be_disabled()
    page.locator('[data-mastery-cell="3"]').tap()
    expect(page.locator("#mastery-result")).to_contain_text("X can win immediately on c1")
    expect(page.locator("#mastery-progress")).to_contain_text("0 of 4")
    page.locator("#mastery-start").tap()
    page.locator('[data-mastery-cell="2"]').tap()
    expect(page.locator("#mastery-progress")).to_contain_text("1 of 4")

    page.locator("#mastery-next").tap()
    page.locator("#mastery-coaching").uncheck()
    expect(page.locator("#mastery-hint")).to_be_hidden()
    page.locator('[data-mastery-cell="8"]').tap()
    page.locator("#mastery-next").tap()
    page.locator('[data-mastery-cell="2"]').tap()
    expect(page.locator("#mastery-result")).to_contain_text("could end the game immediately on b1")
    page.locator("#mastery-start").tap()
    page.locator('[data-mastery-cell="1"]').tap()
    expect(page.locator("#mastery-progress")).to_contain_text("3 of 4")

    page.locator("#mastery-next").tap()
    # A queued double tap must not complete the second board.
    page.locator('[data-mastery-cell="6"]').evaluate("button => { button.click(); button.click(); }")
    expect(page.locator("#mastery-progress")).to_contain_text("3 of 4")
    expect(page.locator("#mastery-round")).to_contain_text("Position 2 of 2")
    expect(page.locator('[data-mastery-cell="6"]')).to_be_disabled()
    saved = json.loads(page.evaluate("key => localStorage.getItem(key)", KEY))
    assert saved["active"]["moves"] == [6] and saved["active"]["status"] == "active"
    page.reload()
    expect(page.locator("#mastery-launch")).to_have_text("Continue practice")
    expect(page.locator("#mastery-workspace")).to_be_hidden()
    page.locator("#mastery-launch").tap()
    expect(page.locator("#mastery-round")).to_contain_text("Position 2 of 2")
    expect(page.locator("#mastery-coaching")).not_to_be_checked()
    page.locator('[data-mastery-cell="1"]').tap()
    expect(page.locator("#mastery-result")).to_contain_text("force a win")
    page.locator("#mastery-start").tap()
    expect(page.locator("#mastery-round")).to_contain_text("Position 1 of 2")
    page.locator('[data-mastery-cell="8"]').tap()
    page.locator("#mastery-start").tap()
    page.locator('[data-mastery-cell="0"]').tap()
    expect(page.locator("#mastery-progress")).to_contain_text("4 of 4")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.locator("#mastery").screenshot(path=str(OUT / "mobile-completed.png"))

    # Replay an earlier stage; prior completion and fixed difficulty stay intact.
    page.locator("#mastery-stage").select_option("learn")
    page.locator("#mastery-start").tap()
    page.locator('[data-mastery-cell="2"]').tap()
    expect(page.locator("#mastery-progress")).to_contain_text("4 of 4")
    before_conflict = page.evaluate("key => localStorage.getItem(key)", KEY)
    second = context.new_page()
    second.goto(BASE + "/hold-the-draw")
    page.locator("#mastery-coaching").check()
    after_change = page.evaluate("key => localStorage.getItem(key)", KEY)
    assert before_conflict != after_change
    second.locator("#mastery-launch").click()
    expect(second.locator("#mastery-storage")).to_contain_text("Another tab changed")
    assert second.evaluate("key => localStorage.getItem(key)", KEY) == after_change
    second.locator("#mastery-reload").click()
    expect(second.locator("#mastery-storage")).to_contain_text("Progress stays in this browser")
    second.close()

    # A changed build is held; playing cannot silently replace saved evidence.
    page.evaluate("key => { const saved = JSON.parse(localStorage.getItem(key)); saved.gameBuild = 'older-build'; localStorage.setItem(key, JSON.stringify(saved)); }", KEY)
    older = page.evaluate("key => localStorage.getItem(key)", KEY)
    page.reload()
    page.locator("#mastery-launch").tap()
    page.locator('[data-mastery-cell="2"]').tap()
    expect(page.locator("#mastery-storage")).to_contain_text("different challenge or game build")
    assert page.evaluate("key => localStorage.getItem(key)", KEY) == older
    page.once("dialog", lambda dialog: dialog.accept())
    page.locator("#mastery-clear").tap()
    assert page.evaluate("key => localStorage.getItem(key)", KEY) is None
    expect(page.locator("#mastery-progress")).to_contain_text("0 of 4")
    context.close()

    # Keyboard, forced colors and a narrower phone do not depend on touch or color.
    desktop = track(browser.new_context(viewport={"width": 1280, "height": 900}, forced_colors="active"))
    keyboard = desktop.new_page()
    keyboard.goto(BASE + "/hold-the-draw")
    keyboard.locator("#mastery-launch").focus()
    keyboard.keyboard.press("Enter")
    expect(keyboard.locator('[data-mastery-cell="2"]')).to_be_focused()
    keyboard.keyboard.press("Enter")
    expect(keyboard.locator("#mastery-progress")).to_contain_text("1 of 4")
    keyboard.locator("#mastery").screenshot(path=str(OUT / "keyboard-forced-colors.png"))
    keyboard.set_viewport_size({"width": 360, "height": 800})
    assert keyboard.evaluate("document.documentElement.scrollWidth <= innerWidth")
    desktop.close()

    denied = track(browser.new_context(viewport={"width": 390, "height": 844}))
    denied.add_init_script("Storage.prototype.setItem = function() { throw new DOMException('Storage denied', 'QuotaExceededError'); };")
    blocked = denied.new_page()
    blocked.goto(BASE + "/hold-the-draw")
    blocked.locator("#mastery-launch").click()
    blocked.locator('[data-mastery-cell="2"]').click()
    expect(blocked.locator("#mastery-progress")).to_contain_text("1 of 4")
    expect(blocked.locator("#mastery-storage")).to_contain_text("Saving is unavailable or unconfirmed")
    assert blocked.evaluate("key => localStorage.getItem(key)", KEY) is None
    denied.close()
    browser.close()
    assert not errors, errors
    assert not external, external
    (OUT / "result.json").write_text(json.dumps({"status": "passed", "widths": [360, 390, 1280], "all_four_stages": True,
        "refresh_resume": True, "explicit_retry": True, "double_tap_guard": True, "storage_failure": True,
        "observed_tab_conflict": True, "old_build_preserved": True, "keyboard": True, "forced_colors": True,
        "page_errors": errors, "external_requests": external}, indent=2) + "\n")
    print("Mastery browser acceptance passed: four stages, mobile, keyboard, recovery and storage boundaries; zero external requests.")
