"""Without GEMINI_API_KEY: Aptitude comes from the rule-based generator and
Current Affairs is paused (never invented). Teachers see AI as not set up."""
import sys
from datetime import datetime, timedelta, timezone

TODAY = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).strftime("%Y-%m-%d")  # school day in India
from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": 1280, "height": 900})
    def login(uid, pw, path):
        pg.goto(BASE + "/login"); pg.locator("#school-code").fill("LIV-DEMO"); pg.locator("#student-id").fill(uid); pg.locator("#password").fill(pw)
        pg.get_by_test_id("sign-in").click(); pg.wait_for_url(f"**{path}")
    login("ADMIN-01", "admin123", "/admin")
    expect(pg.get_by_test_id("ai-status")).to_contain_text("No AI key added yet")
    pg.goto(BASE + f"/admin/daily?date={TODAY}")
    pg.get_by_test_id("daily-6-aptitude").get_by_role("button", name="Generate now").click()
    pg.wait_for_function("() => document.querySelector('[data-testid=daily-6-aptitude]')?.dataset.status === 'published'", timeout=60000)
    expect(pg.get_by_test_id("daily-6-aptitude")).to_contain_text("rule-based generator")
    expect(pg.get_by_test_id("daily-6-current-affairs")).to_have_attribute("data-status", "unavailable")
    expect(pg.get_by_test_id("daily-6-current-affairs")).to_contain_text("needs an AI key")
    pg.get_by_test_id("daily-6-aptitude").get_by_role("link", name="View").click()
    expect(pg.get_by_test_id("admin-q-1")).to_contain_text("from Class 5")
    expect(pg.locator("[data-testid^=admin-q-]")).to_have_count(5)
    pg.get_by_test_id("staff-sign-out").click(); pg.wait_for_url("**/login")
    login("T-101", "teach123", "/teacher")
    pg.locator("[data-testid^=class-Mathematics-8]").click()
    expect(pg.get_by_test_id("ai-not-ready")).to_be_visible()
    print("PASS no-key: rule-based Aptitude (Q1 from previous class), Current Affairs paused, teacher AI disabled with a clear message")
    b.close()
