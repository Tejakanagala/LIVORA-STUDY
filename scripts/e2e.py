"""End-to-end check of Livora Study, Step 1 (School Login + Home) and the quiz loop.

Usage: npm run build && npm start -- -p 3100, then
    python3 scripts/e2e.py [base_url]
Needs: pip install playwright, and Chrome/Chromium (set CHROME=/path if needed).
"""
import io
import json
import os
import sys

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
SHOTS = os.environ.get("E2E_SHOTS", "test-results")
os.makedirs(SHOTS, exist_ok=True)
DAY = "2026-12-08"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
NEW = ("LIV-DEMO", "S8A-001", "learn123")
RETURNING = ("LIV-DEMO", "S8A-002", "learn123")
EXPRS = ["cheer", "encourage", "read", "trophy", "proud", "smile", "puzzle", "news", "support", "think", "award", "celebrate"]
ASSETS = [f"expr/{e}/{c}.webp" for e in EXPRS for c in [f"avatar-{i:02d}" for i in range(1, 9)] + ["gecko", "owl", "red-panda", "bunny", "turtle"]]

passed = []


def check(name, fn):
    fn()
    passed.append(name)
    print("PASS", name)


def store(page, sid, key):
    raw = page.evaluate(f"localStorage.getItem('livora:v1:{sid}:{key}')")
    return json.loads(raw) if raw else None


def phone(browser, **kw):
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id="Asia/Kolkata", locale="en-IN", **kw)
    ctx.add_init_script(f"try{{localStorage.setItem('livora:v1:demo-date','{DAY}')}}catch(e){{}}")
    return ctx


def login(page, creds):
    page.goto(BASE + "/login")
    page.locator("#school-code").fill(creds[0])
    page.locator("#student-id").fill(creds[1])
    page.locator("#password").fill(creds[2])
    page.get_by_test_id("sign-in").click()
    page.wait_for_url("**/home")


def boxes_overlap(a, b):
    return min(a["x"] + a["width"], b["x"] + b["width"]) - max(a["x"], b["x"]) > 0.5 and min(a["y"] + a["height"], b["y"] + b["height"]) - max(a["y"], b["y"]) > 0.5


def loaded(page, selector):
    return page.evaluate(f"() => [...document.querySelectorAll('{selector}')].map(i => i.complete && i.naturalWidth > 0)")


def png_bytes():
    from PIL import Image
    buf = io.BytesIO()
    Image.new("RGB", (300, 200), (120, 90, 200)).save(buf, "PNG")
    return buf.getvalue()


def db(query):
    import subprocess
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    js = "const p=require('postgres');const s=p(process.env.DATABASE_URL);s.unsafe(process.argv[1]).then(r=>{console.log(JSON.stringify(r));return s.end()})"
    env = dict(os.environ)
    for line in open(os.path.join(root, ".env.local")):
        if "=" in line:
            k, v = line.strip().split("=", 1)
            env.setdefault(k, v)
    return json.loads(subprocess.run(["node", "-e", js, query], cwd=root, env=env, capture_output=True, text=True, check=True).stdout)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    ctx = phone(browser)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    sid = NEW[1]

    # ------------------------------------------------------------ 1. login + entry
    def signed_out_opens_login():
        page.goto(BASE + "/")
        page.wait_for_url("**/login")
        for label in ["School code", "User ID", "Password"]:
            expect(page.get_by_label(label, exact=True)).to_be_visible()
        expect(page.get_by_test_id("sign-in")).to_have_text("Sign in")
        expect(page.get_by_text("Demo accounts · sample data")).to_be_visible()
        page.goto(BASE + "/home")
        page.wait_for_url("**/login")  # tabs are protected
        page.screenshot(path=f"{SHOTS}/01-login.png", full_page=True)

    check("signed-out student lands on School Login; Home is protected", signed_out_opens_login)

    def invalid_then_retry():
        page.locator("#school-code").fill("LIV-DEMO")
        page.locator("#student-id").fill("S8A-001")
        page.locator("#password").fill("wrong-pass")
        page.get_by_test_id("sign-in").click()
        expect(page.get_by_test_id("sign-in")).to_have_attribute("aria-busy", "true")
        expect(page.get_by_test_id("sign-in")).to_contain_text("Signing in")
        expect(page.get_by_test_id("login-error")).to_contain_text("incorrect")
        expect(page.locator("#password")).to_have_value("")
        expect(page.get_by_test_id("sign-in")).to_be_enabled()
        page.screenshot(path=f"{SHOTS}/02-login-error.png")
        page.locator("#password").fill("learn123")
        page.get_by_test_id("sign-in").click()
        page.wait_for_url("**/home")
        # v2.3: first sign-in → choose an avatar (boys only for Aarav) and a pet
        expect(page.get_by_test_id("character-setup")).to_be_visible()
        page.get_by_test_id("setup-avatar-avatar-03").click()
        page.get_by_test_id("setup-next").click()
        page.get_by_test_id("setup-pet-gecko").click()
        page.get_by_test_id("setup-done").click()
        expect(page.get_by_test_id("companion-card")).to_be_visible(timeout=15000)

    check("loading state, inline error on bad password, retry signs in; first visit picks avatar + pet", invalid_then_retry)

    def tour_uses_choices():
        t = page.get_by_test_id("tour")
        expect(t.get_by_test_id("avatar-image")).to_be_visible()
        expect(t.get_by_test_id("pet-image")).to_be_visible()
        t.get_by_role("button", name="Skip tour").click()
        expect(t).to_have_count(0)

    check("first-visit tour shows the chosen avatar and pet; skippable", tour_uses_choices)

    # ------------------------------------------------------------ 2. header
    def header():
        expect(page.locator("header h1")).to_have_text("Home")
        pb = page.get_by_test_id("profile-button")
        expect(pb).to_have_attribute("aria-label", "Open profile")
        expect(pb.get_by_test_id("header-avatar")).to_be_visible()
        expect(page.get_by_test_id("bell")).to_have_attribute("aria-label", "Notifications, 4 unread")
        expect(page.get_by_test_id("bell-unread")).to_have_text("4")
        labels = [l.strip() for l in page.locator("nav.tabbar a").all_inner_texts()]
        assert labels == ["Home", "Learn", "Subjects", "Profile"], labels

    check("header: avatar profile icon, centred Home, bell with unread count; four tabs", header)

    # ------------------------------------------------------------ 3. companion card, new student
    def companion_new_student():
        card = page.get_by_test_id("companion-card")
        page.wait_for_function("() => [...document.querySelectorAll('[data-testid=companion-card] img')].every(i => i.complete && i.naturalWidth > 0)")
        a = card.get_by_test_id("avatar-image").bounding_box()
        pt = card.get_by_test_id("pet-image").bounding_box()
        assert a["x"] + a["width"] <= pt["x"] + 1, "avatar and pet side by side in the scene"
        assert a["height"] >= 120, f"avatar too small: {a}"
        expect(page.get_by_test_id("home-primary")).to_have_text("Start Current Affairs")
        expect(page.get_by_test_id("award-strip")).to_contain_text("No badges yet")
        rows = page.get_by_test_id("quiz-rows")
        for kind in ["current-affairs", "aptitude", "ncert"]:
            expect(rows.get_by_test_id(f"activity-{kind}-action")).to_have_text("Start")
        page.wait_for_timeout(1100)
        page.screenshot(path=f"{SHOTS}/03-home-new-student.png")

    check("new student: avatar + pet scene, Start Current Affairs, no-badge hint, quiz rows with Start", companion_new_student)

    def section_order_and_scroll():
        ids = ["companion-card", "quiz-rows", "tab-leaderboard", "events-card", "results-card", "exams-card"]
        ys = [page.get_by_test_id(i).bounding_box()["y"] for i in ids]
        assert ys == sorted(ys), f"section order wrong: {list(zip(ids, ys))}"
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(300)
        tab = page.locator("nav.tabbar").bounding_box()
        last = page.get_by_test_id("view-calendar").bounding_box()
        assert last["y"] + last["height"] <= tab["y"] - 4, f"last control hidden by tab bar: {last} {tab}"
        rows = [r.strip() for r in page.get_by_test_id("exam-row").all_inner_texts()]
        assert rows[0].startswith("Mon, 14 Dec") and "Mathematics" in rows[0], rows
        page.screenshot(path=f"{SHOTS}/04-home-scrolled.png")
        page.evaluate("window.scrollTo(0, 0)")

    check("section order; scrolls so the last exam-calendar control clears the bottom nav", section_order_and_scroll)

    def leaderboard_analysis_switch():
        expect(page.get_by_test_id("tab-leaderboard")).to_have_attribute("aria-selected", "true")
        me = page.get_by_test_id("leaderboard-me")
        expect(me).to_contain_text("Aarav (you)")
        expect(me).to_have_attribute("aria-current", "true")
        srcs = page.get_by_test_id("leaderboard").locator("img").evaluate_all("els => els.map(e => e.getAttribute('src'))")
        assert srcs and all(x.startswith("/characters/expr/") for x in srcs), f"only illustrated avatars, never photos: {srcs}"
        page.get_by_test_id("tab-analysis").click()
        expect(page.get_by_test_id("tab-analysis")).to_have_attribute("aria-selected", "true")
        expect(page.get_by_test_id("analysis-empty")).to_contain_text("No results yet")
        page.get_by_test_id("tab-leaderboard").click()
        expect(page.get_by_test_id("leaderboard")).to_be_visible()

    check("Leaderboard/Analysis switcher; own row highlighted; Analysis empty for new student", leaderboard_analysis_switch)

    def leaderboard_empty_state():
        # The ranking comes from the server: move this week's scores into the past, check, restore.
        db("update quiz_scores set submitted_at = submitted_at - interval '60 days'")
        try:
            p2 = ctx.new_page()
            p2.goto(BASE + "/home")
            expect(p2.get_by_test_id("leaderboard-empty")).to_contain_text("No rankings yet")
            p2.close()
        finally:
            db("update quiz_scores set submitted_at = submitted_at + interval '60 days'")

    check("Leaderboard shows a clear empty state before rankings exist", leaderboard_empty_state)

    # ------------------------------------------------------------ notifications + school links
    def notifications():
        page.get_by_test_id("bell").click()
        page.wait_for_url("**/notifications")
        expect(page.locator("[data-unread=true]")).to_have_count(4)
        page.get_by_test_id("notice-list").get_by_role("link", name="Science exam moved").click()
        expect(page.get_by_test_id("notice-detail")).to_contain_text("moved from Wednesday 16 December")
        page.get_by_test_id("notice-link").click()
        page.wait_for_url("**/updates/calendar")
        cal = page.get_by_test_id("calendar-exam").all_inner_texts()
        assert [c.strip().split("\n")[0] for c in cal][:2] == ["Mon, 14 Dec", "Thu, 17 Dec"], cal
        page.goto(BASE + "/notifications")
        expect(page.locator("[data-unread=true]")).to_have_count(3)
        expect(page.get_by_test_id("bell-unread")).to_have_text("3")
        page.get_by_test_id("notice-list").get_by_role("link", name="Term Test 2 results").click()
        page.get_by_test_id("notice-link").click()
        expect(page.get_by_test_id("result-detail")).to_contain_text("Mathematics")
        page.reload()
        expect(page.get_by_test_id("bell-unread")).to_have_text("2")

    check("bell opens notices; opening one shows detail, marks it read and follows its link", notifications)

    def school_links():
        page.goto(BASE + "/home")
        page.get_by_test_id("event-details-link").click()
        expect(page.get_by_test_id("event-detail")).to_contain_text("School Auditorium")
        page.goto(BASE + "/home")
        page.get_by_test_id("view-results").click()
        r = page.get_by_test_id("result-detail")
        expect(r).to_contain_text("Aarav Mehta")
        expect(r).to_contain_text("42 / 50")  # own marks only
        expect(r).not_to_contain_text("46 / 50")  # Diya's Maths mark is never sent
        page.goto(BASE + "/home")
        page.get_by_test_id("view-calendar").click()
        page.wait_for_url("**/updates/calendar")
        expect(page.get_by_test_id("calendar-exam")).to_have_count(5)

    check("school update links: event details, own results only, exam calendar", school_links)

    # ------------------------------------------------------------ quiz loop with pet + rewards
    def quiz_with_pet():
        page.goto(BASE + "/home")
        page.get_by_test_id("activity-aptitude-action").click()
        page.get_by_test_id("start-questions").click()
        strip = page.locator(".quiz-strip").bounding_box()
        pet = page.get_by_test_id("quiz-pet").bounding_box()
        assert pet["y"] >= strip["y"] - 1 and pet["y"] + pet["height"] <= strip["y"] + strip["height"] + 1
        for o in page.locator(".option").all():
            assert not boxes_overlap(pet, o.bounding_box())
        keys = ["b", "a", "a", "c", "d"]  # 3 of 5 correct
        for i, k in enumerate(keys):
            page.locator(".options .option").nth("abcd".index(k)).click()
            assert page.get_by_test_id("quiz-pet").get_attribute("data-anim") == "still"
            if i < 4:
                page.get_by_test_id("next-question").click()
        page.reload()  # draft restore
        expect(page.get_by_test_id("draft-restored")).to_contain_text("5 of 5 answered")
        page.get_by_test_id("review-answers").click() if page.get_by_test_id("review-answers").count() else None
        page.get_by_test_id("submit").dblclick()
        expect(page.get_by_test_id("score")).to_have_text("3 / 5")
        page.get_by_test_id("review-answer-1").click()
        expect(page.get_by_test_id("quiz-pet")).to_have_attribute("data-anim", "hop")  # correct answer reviewed
        page.get_by_test_id("review-answer-2").click()
        expect(page.get_by_test_id("quiz-pet")).to_have_attribute("data-anim", "tilt")  # missed answer reviewed
        assert len(store(page, sid, "attempts")) == 1
        page.get_by_test_id("finish-review").click()
        page.wait_for_url("**/rewards")
        c = page.get_by_test_id("reward-celebration")
        expect(c).to_contain_text("Aptitude Explorer")
        expect(c.get_by_test_id("avatar-image")).to_be_visible()
        expect(c.get_by_test_id("pet-image")).to_be_visible()
        page.screenshot(path=f"{SHOTS}/05-rewards.png")
        page.goto(BASE + "/home")
        card = page.get_by_test_id("companion-card")
        expect(card.get_by_test_id("badge-badge-first-aptitude")).to_be_visible()
        expect(card.locator(".charm-on-pet")).to_have_count(1)
        expect(page.get_by_test_id("home-primary")).to_have_text("Start Current Affairs")
        expect(page.get_by_test_id("quiz-rows")).to_have_count(0)
        page.get_by_test_id("tab-analysis").click()
        expect(page.get_by_test_id("weekly-accuracy")).to_have_text("60%")
        expect(page.get_by_test_id("daily-completion")).to_have_text("1/3")
        page.get_by_test_id("tab-leaderboard").click()
        expect(page.get_by_test_id("leaderboard-me")).to_contain_text("★ 3")

    check("quiz: small pet beside the bar, still while answering, hop on results, tilt on a mistake; badge + charm", quiz_with_pet)

    # ------------------------------------------------------------ profile picker, photo, 13 images
    def assets_and_picker():
        for f in ASSETS:
            r = page.request.get(f"{BASE}/characters/{f}")
            assert r.status == 200 and r.headers["content-type"] == "image/webp", (f, r.status)
        page.goto(BASE + "/profile")
        page.wait_for_function("() => [...document.querySelectorAll('.picker img')].length === 9 && [...document.querySelectorAll('.picker img')].every(i => i.complete && i.naturalWidth > 0)")
        page.screenshot(path=f"{SHOTS}/06-profile-picker.png", full_page=True)
        page.get_by_test_id("pick-avatar-avatar-01").click()
        page.get_by_test_id("avatar-confirm-yes").click()
        expect(page.get_by_test_id("avatar-changes-left")).to_have_text("Locked")
        page.get_by_test_id("pick-pet-turtle").click()
        page.get_by_test_id("pet-confirm-yes").click()
        expect(page.get_by_test_id("pet-changes-left")).to_have_text("Locked")
        page.reload()
        expect(page.get_by_test_id("pick-avatar-avatar-01")).to_have_attribute("aria-checked", "true")
        expect(page.get_by_test_id("pick-pet-turtle")).to_have_attribute("aria-checked", "true")
        prof = store(page, sid, "profile")
        assert prof["avatarId"] == "avatar-01" and prof["petId"] == "turtle"
        page.get_by_test_id("photo-input").set_input_files({"name": "me.png", "mimeType": "image/png", "buffer": png_bytes()})
        expect(page.get_by_test_id("header-photo")).to_be_visible()
        page.goto(BASE + "/home")
        card = page.get_by_test_id("companion-card")
        expect(card.locator("[data-avatar=avatar-01]")).to_have_count(1)
        expect(card.locator("[data-pet=turtle]")).to_have_count(1)
        expect(page.get_by_test_id("header-photo")).to_be_visible()  # photo separate from avatar
        page.get_by_test_id("profile-button").click()
        page.wait_for_url("**/profile")

    check("all 156 character images load; avatar + pet choices and profile photo persist after refresh", assets_and_picker)

    # ------------------------------------------------------------ session persistence + sign out
    def session_and_signout():
        p3 = ctx.new_page()
        p3.goto(BASE + "/")
        p3.wait_for_url("**/home")  # returning student with a valid session
        p3.close()
        page.get_by_test_id("sign-out").click()
        page.wait_for_url("**/login")
        page.goto(BASE + "/home")
        page.wait_for_url("**/login")

    check("valid session goes straight to Home; sign-out returns to Login", session_and_signout)

    # ------------------------------------------------------------ returning student with awards
    def returning_student():
        login(page, RETURNING)
        expect(page.get_by_test_id("tour")).to_have_count(0)
        card = page.get_by_test_id("companion-card")
        page.wait_for_function("() => [...document.querySelectorAll('[data-testid=companion-card] img')].every(i => i.complete && i.naturalWidth > 0)")
        expect(card.locator(".medal-btn")).to_have_count(4)
        expect(card.get_by_test_id("charm-link")).to_be_visible()
        expect(card.locator("[data-avatar=avatar-05]")).to_have_count(1)
        expect(card.locator("[data-pet=owl] .charm-on-pet")).to_have_count(1)
        expect(page.get_by_test_id("quiz-rows")).to_have_count(0)
        expect(page.get_by_test_id("home-primary")).to_have_text("Start Current Affairs")
        expect(page.get_by_test_id("leaderboard-me")).to_contain_text("Diya (you)")
        expect(page.get_by_test_id("leaderboard-me")).to_contain_text("★ 12")
        page.get_by_test_id("tab-analysis").click()
        expect(page.get_by_test_id("weekly-accuracy")).to_have_text("80%")
        expect(page.get_by_test_id("topics-ready")).to_be_visible()
        page.get_by_test_id("tab-leaderboard").click()
        page.wait_for_timeout(1100)
        page.screenshot(path=f"{SHOTS}/07-home-returning.png")
        page.get_by_test_id("view-results").click()
        expect(page.get_by_test_id("result-detail")).to_contain_text("Diya Nair")
        expect(page.get_by_test_id("result-detail")).to_contain_text("46 / 50")
        # the other student's data on this device stays separate
        assert store(page, "S8A-002", "profile")["avatarId"] == "avatar-05"
        assert store(page, "S8A-001", "profile")["avatarId"] == "avatar-01"

    check("returning student: badge + charm row, owl with charm, one primary action, no rows; own data only", returning_student)

    # ------------------------------------------------------------ layout at widths
    def widths():
        for w in [320, 360, 390, 430]:
            page.set_viewport_size({"width": w, "height": 860})
            page.goto(BASE + "/home")
            page.wait_for_timeout(900)
            sw = page.evaluate("document.documentElement.scrollWidth")
            assert sw <= w, f"{w}px: horizontal scroll ({sw})"
            card = page.get_by_test_id("companion-card")
            imgs = [card.get_by_test_id("avatar-image").bounding_box(), card.get_by_test_id("pet-image").bounding_box()]
            controls = [page.get_by_test_id("home-primary").bounding_box(), page.get_by_test_id("home-message").bounding_box(), page.get_by_test_id("profile-button").bounding_box(), page.get_by_test_id("bell").bounding_box()]
            for i in imgs:
                for c in controls:
                    assert not boxes_overlap(i, c), f"{w}px: artwork covers a control {i} {c}"
            if w == 320:
                page.screenshot(path=f"{SHOTS}/08-home-320.png")
        page.set_viewport_size({"width": 390, "height": 844})

    check("phone widths 320–430: no horizontal scroll, artwork never covers controls", widths)

    def desktop():
        d = browser.new_context(viewport={"width": 1280, "height": 900}, timezone_id="Asia/Kolkata", locale="en-IN")
        d.add_init_script(f"try{{localStorage.setItem('livora:v1:demo-date','{DAY}')}}catch(e){{}}")
        dp = d.new_page()
        login(dp, RETURNING)
        dp.wait_for_timeout(1100)
        assert dp.evaluate("document.documentElement.scrollWidth") <= 1280
        dp.screenshot(path=f"{SHOTS}/09-home-desktop-returning.png", full_page=True)
        dp.get_by_test_id("sign-out").count()
        dp.goto(BASE + "/profile")
        dp.get_by_test_id("sign-out").click()
        dp.wait_for_url("**/login")
        login(dp, NEW)
        dp.wait_for_timeout(1100)
        dp.screenshot(path=f"{SHOTS}/10-home-desktop-new.png", full_page=True)
        d.close()

    check("desktop width renders both Home states", desktop)

    def reduced_motion():
        rm = phone(browser, reduced_motion="reduce")
        rp = rm.new_page()
        login(rp, NEW)
        rp.get_by_role("button", name="Skip tour").click() if rp.get_by_test_id("tour").count() else None
        assert rp.locator(".pet--hop-in, .enter-rise").count() == 0, "entrance animations should be off"
        rm.close()

    check("reduced motion: no entrance hop or rise", reduced_motion)

    assert not errors, errors
    browser.close()

print(f"\n{len(passed)} checks passed")
