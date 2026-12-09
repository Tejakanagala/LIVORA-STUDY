"""Home companion card + quiz review + rewards, end to end.

Runs the requested sequence with the current demo student (Diya, S8A-002, owl):
Home → tap owl → start a quiz → leave and resume → submit → review one correct
and one missed answer → return Home → the next action updates.
Plus: keyboard, reduced motion, hide-pet, badge details, charm → wardrobe,
celebration once across refreshes, "Review today's results", mobile widths,
and that no animation frame covers a quiz option or button.

Usage: npm run build && npm start -- -p 3100; python3 scripts/e2e-home.py
"""
import json
import os
import sys

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
SHOTS = os.environ.get("E2E_SHOTS", "test-results")
os.makedirs(SHOTS, exist_ok=True)
DAY = "2026-12-08"
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
CA = f"g8-{DAY}-current-affairs"
APT = f"g8-{DAY}-aptitude"
NC = f"g8-{DAY}-ncert"
KEYS = {CA: "cadbc".replace("d", "a", 0), APT: "bdacb", NC: "accbd"}
KEYS[CA] = "cabdc"  # Q1 c, Q2 a, Q3 b, Q4 d, Q5 c
tested = []


def check(name, fn):
    fn()
    tested.append(name)
    print("PASS", name)


def ctx_for(browser, width=390, **kw):
    c = browser.new_context(viewport={"width": width, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id="Asia/Kolkata", locale="en-IN", **kw)
    c.add_init_script(f"try{{localStorage.setItem('livora:v1:demo-date','{DAY}')}}catch(e){{}}")
    return c


def login(page, sid):
    page.goto(BASE + "/login")
    page.locator("#school-code").fill("LIV-DEMO")
    page.locator("#student-id").fill(sid)
    page.locator("#password").fill("learn123")
    page.get_by_test_id("sign-in").click()
    page.wait_for_url("**/home")
    page.wait_for_selector("[data-testid=character-setup], [data-testid=companion-card]")
    if page.get_by_test_id("character-setup").count():  # v2.3 first sign-in: pick avatar + pet
        page.locator("[data-testid^=setup-avatar-]").first.click()
        page.get_by_test_id("setup-next").click()
        page.get_by_test_id("setup-pet-gecko").click()
        page.get_by_test_id("setup-done").click()
        page.get_by_test_id("companion-card").wait_for(timeout=15000)
        page.wait_for_timeout(300)
    if page.get_by_test_id("tour").count():
        page.get_by_role("button", name="Skip tour").click()


def store(page, sid, key):
    raw = page.evaluate(f"localStorage.getItem('livora:v1:{sid}:{key}')")
    return json.loads(raw) if raw else None


# Records the pet image's on-screen box every animation frame, and the boxes of every
# option / button / link, so we can prove no animation frame overlaps a control.
WATCH_JS = """
(petSel) => {
  window.__frames = [];
  const t0 = performance.now();
  const tick = () => {
    const p = document.querySelector(petSel);
    if (p) window.__frames.push(p.getBoundingClientRect().toJSON());
    if (performance.now() - t0 < 1100) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
"""
CONTROLS_JS = """
(exclude) => [...document.querySelectorAll('main button, main a, main .option, main [role=radio]')]
  .filter(el => !el.closest(exclude) && el.offsetParent !== null)
  .map(el => ({ label: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 40), ...el.getBoundingClientRect().toJSON() }))
"""


def overlaps(a, b):
    return min(a["right"], b["right"]) - max(a["left"], b["left"]) > 0.5 and min(a["bottom"], b["bottom"]) - max(a["top"], b["top"]) > 0.5


def assert_no_cover(page, pet_sel, exclude):
    page.wait_for_timeout(1200)
    frames = page.evaluate("window.__frames")
    controls = page.evaluate(CONTROLS_JS, exclude)
    assert frames, "no animation frames captured"
    for f in frames:
        for c in controls:
            assert not overlaps(f, c), f"pet frame {f} covers control '{c['label']}' {c}"
    return len(frames), len(controls)


def answer(page, letter):
    page.locator(".options .option").nth("abcd".index(letter)).click()


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    ctx = ctx_for(browser)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    log = []

    # ===================== the requested sequence (Diya, owl) =====================
    def home_initial():
        login(page, "S8A-002")
        card = page.get_by_test_id("companion-card")
        expect(card).to_have_attribute("data-action", "start")
        expect(page.get_by_test_id("home-primary")).to_have_text("Start Current Affairs")
        expect(page.get_by_test_id("home-completion")).to_contain_text("0 of 3")
        expect(page.get_by_test_id("home-message")).to_contain_text("Owl says")
        expect(page.get_by_test_id("pet-button")).to_have_attribute("aria-label", "Owl: Start Current Affairs")
        assert card.locator(".quote, .companion-middle").count() == 0, "old quote / divider column removed"
        expect(card.locator(".medal-btn")).to_have_count(4)
        expect(page.get_by_test_id("charm-link")).to_be_visible()
        page.wait_for_timeout(1100)
        page.screenshot(path=f"{SHOTS}/h01-home-start.png")

    check("Home: one card, scene + greeting/message/one button; Start Current Affairs; 0 of 3; badges + charm row", home_initial)

    def tap_owl():
        # Record the pet image and its neighbours on every animation frame, inside the page,
        # from the tap until the client-side navigation replaces Home.
        page.evaluate("""() => {
          window.__hop = [];
          const ids = ['pet-button', 'home-primary', 'home-message', 'award-strip'];
          const t0 = performance.now();
          const tick = () => {
            const img = document.querySelector('[data-testid=pet-button] img');
            if (!img) return; // navigated away
            const f = { pet: img.getBoundingClientRect().toJSON() };
            for (const id of ids) f[id] = document.querySelector(`[data-testid=${id}]`).getBoundingClientRect().toJSON();
            window.__hop.push(f);
            if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }""")
        page.get_by_test_id("pet-button").click()
        expect(page.locator(".pet-motion.pet--hop")).to_have_count(1)
        page.wait_for_url(f"**/learn/{CA}")
        frames = page.evaluate("window.__hop")
        assert len(frames) >= 10, f"too few frames captured: {len(frames)}"
        first = frames[0]
        tops = [f["pet"]["top"] for f in frames]
        assert min(tops) < first["pet"]["top"] - 2, "the pet should visibly hop"
        for f in frames:
            for k in ["pet-button", "home-primary", "home-message", "award-strip"]:
                assert f[k] == first[k], f"{k} moved during the hop"
            box = first["pet-button"]
            assert f["pet"]["top"] >= box["top"] - 0.5 and f["pet"]["bottom"] <= box["bottom"] + 0.5, "hop left the reserved box"
            for k in ["home-primary", "home-message", "award-strip"]:
                assert not overlaps(f["pet"], f[k]), f"hop covers {k}"
        log.append(f"owl hop: {len(frames)} frames, rose {first['pet']['top'] - min(tops):.1f}px, stayed in its box")

    check("tap owl: one short hop inside its fixed box (nothing moves or is covered), then opens Current Affairs", tap_owl)

    def start_and_answer_two():
        page.get_by_test_id("start-questions").click()
        answer(page, "c")  # Q1 correct
        expect(page.get_by_test_id("quiz-pet")).to_have_attribute("data-anim", "still")
        expect(page.locator(".pet-caption")).to_have_text("Saved · 1/5")  # neutral progress cue
        page.get_by_test_id("next-question").click()
        page.evaluate(WATCH_JS, "[data-testid=quiz-pet] img")
        answer(page, "b")  # Q2 missed (key a)
        n, c = assert_no_cover(page, "", ".pet-inline")
        expect(page.get_by_test_id("quiz-pet")).to_have_attribute("data-anim", "still")
        expect(page.locator(".pet-caption")).to_have_text("Saved · 2/5")
        page.screenshot(path=f"{SHOTS}/h02-quiz-answering.png")
        log.append(f"answering: pet checked against {c} controls over {n} frames")

    check("start quiz: neutral progress feedback only before submission; pet never covers an option", start_and_answer_two)

    def leave_and_resume():
        page.get_by_role("link", name="Save and exit").click()
        page.wait_for_url("**/learn")
        page.get_by_test_id("tab-Home").click()
        page.wait_for_url("**/home")
        expect(page.get_by_test_id("companion-card")).to_have_attribute("data-action", "resume")
        expect(page.get_by_test_id("home-primary")).to_have_text("Resume Current Affairs")
        expect(page.get_by_test_id("home-message")).to_contain_text("answered 2 of 5 in Current Affairs")
        page.screenshot(path=f"{SHOTS}/h03-home-resume.png")
        page.get_by_test_id("home-primary").click()
        page.wait_for_url(f"**/learn/{CA}")
        expect(page.get_by_test_id("draft-restored")).to_contain_text("2 of 5 answered")
        expect(page.get_by_test_id("q-progress")).to_have_text("Q2 of 5")

    check("leave and resume: Home shows Resume Current Affairs and reopens the saved draft", leave_and_resume)

    def submit():
        page.get_by_test_id("next-question").click()
        for i, k in enumerate("bdc"):
            answer(page, k)
            if i < 2:
                page.get_by_test_id("next-question").click()
        page.get_by_test_id("review-answers").click()
        page.get_by_test_id("submit").click()
        expect(page.get_by_test_id("score")).to_have_text("4 / 5")
        expect(page.get_by_test_id("quiz-pet")).to_have_attribute("data-anim", "still")  # no hop until an answer is reviewed

    check("submit: 4/5 scored; pet waits for the review", submit)

    def review_correct_and_missed():
        expect(page.get_by_test_id("explanation-1")).to_have_count(0)
        page.evaluate(WATCH_JS, "[data-testid=quiz-pet] img")
        page.get_by_test_id("review-answer-1").click()
        expect(page.get_by_test_id("quiz-pet")).to_have_attribute("data-anim", "hop")
        expect(page.get_by_test_id("feedback-1")).to_contain_text("Correct! C. Vikram is the right answer.")
        expect(page.get_by_test_id("explanation-1")).to_contain_text("Pragyan was the rover")
        expect(page.get_by_test_id("review-answer-1")).to_have_attribute("aria-expanded", "true")
        n1, c1 = assert_no_cover(page, "", ".pet-inline")
        page.evaluate(WATCH_JS, "[data-testid=quiz-pet] img")
        page.get_by_test_id("review-answer-2").focus()
        page.keyboard.press("Enter")  # keyboard works
        expect(page.get_by_test_id("quiz-pet")).to_have_attribute("data-anim", "tilt")
        expect(page.get_by_test_id("feedback-2")).to_contain_text("Not quite. The correct answer is A. Near the south pole.")
        expect(page.get_by_test_id("explanation-2")).to_contain_text("south polar region")
        n2, c2 = assert_no_cover(page, "", ".pet-inline")
        page.screenshot(path=f"{SHOTS}/h04-review.png", full_page=True)
        log.append(f"review hop: {n1} frames vs {c1} controls; review tilt: {n2} frames vs {c2} controls")

    check("review one correct (hop) and one missed (tilt) answer with written feedback + explanation; never covers a button", review_correct_and_missed)

    def back_home_updated():
        page.get_by_test_id("finish-review").click()
        page.wait_for_url("**/home")  # Diya already owns these badges → no celebration
        expect(page.get_by_test_id("celebration")).to_have_count(0)
        expect(page.get_by_test_id("home-completion")).to_contain_text("1 of 3")
        expect(page.get_by_test_id("home-primary")).to_have_text("Start Aptitude")
        expect(page.get_by_test_id("home-message")).to_contain_text("1 of 3 done (4/5 in Current Affairs). Aptitude is next.")
        expect(page.get_by_test_id("pet-button")).to_have_attribute("aria-label", "Owl: Start Aptitude")
        page.wait_for_timeout(1000)
        page.screenshot(path=f"{SHOTS}/h05-home-next.png")

    check("return Home: completion 1 of 3, message and button move on to Aptitude", back_home_updated)

    # ===================== card interactions =====================
    def badge_details_and_wardrobe():
        page.get_by_test_id("badge-badge-news-reader").click()
        d = page.get_by_test_id("badge-dialog")
        expect(d).to_contain_text("News Reader")
        expect(d).to_contain_text("first Current Affairs set")
        expect(d).to_contain_text("book charm")
        page.keyboard.press("Escape")
        expect(d).to_have_count(0)
        assert page.evaluate("document.activeElement.dataset.testid") == "badge-badge-news-reader", "focus returns to the badge"
        page.get_by_test_id("charm-link").click()
        page.wait_for_url("**/profile#wardrobe")
        page.wait_for_function("document.activeElement && document.activeElement.id === 'wardrobe'")
        box = page.locator("#wardrobe").bounding_box()
        header = page.locator("header.header").bounding_box()
        assert header["y"] + header["height"] - 1 <= box["y"] < 844, f"wardrobe hidden under header / off screen: {box}"
        page.goto(BASE + "/home")

    check("badge opens its details (Esc closes, focus returns); equipped charm opens the wardrobe", badge_details_and_wardrobe)

    def keyboard_pet():
        page.get_by_test_id("pet-button").focus()
        page.keyboard.press("Enter")
        page.wait_for_url(f"**/learn/{APT}")
        page.goto(BASE + "/home")

    check("pet is a keyboard-operable button with an accessible label", keyboard_pet)

    def all_done_review_shortcut():
        for qid, keys in [(APT, "bdacb"), (NC, "accbd")]:
            page.goto(f"{BASE}/learn/{qid}")
            page.get_by_test_id("start-questions").click()
            for i, k in enumerate(keys):
                answer(page, k)
                if i < 4:
                    page.get_by_test_id("next-question").click()
            page.get_by_test_id("review-answers").click()
            page.get_by_test_id("submit").click()
            expect(page.get_by_test_id("score")).to_be_visible()
        page.goto(BASE + "/home")
        expect(page.get_by_test_id("companion-card")).to_have_attribute("data-action", "review")
        expect(page.get_by_test_id("home-completion")).to_contain_text("3 of 3")
        expect(page.get_by_test_id("home-primary")).to_have_text("Review today's results")
        expect(page.get_by_test_id("home-message")).to_contain_text("All 3 done today")
        page.wait_for_timeout(900)
        page.screenshot(path=f"{SHOTS}/h06-home-all-done.png")
        page.get_by_test_id("pet-button").click()  # same shortcut
        page.wait_for_url(f"**/learn/{NC}")
        expect(page.get_by_test_id("result")).to_be_visible()

    check("all three done: 'Review today's results' (button and pet) opens the existing results view", all_done_review_shortcut)

    # ===================== celebration exactly once =====================
    def celebration_once():
        c2 = ctx_for(browser)
        p2 = c2.new_page()
        p2.on("pageerror", lambda e: errors.append(str(e)))
        login(p2, "S8A-001")
        expect(p2.get_by_test_id("award-strip")).to_contain_text("No badges yet")
        p2.goto(f"{BASE}/learn/{APT}")
        p2.get_by_test_id("start-questions").click()
        for i, k in enumerate("bdacb"):
            answer(p2, k)
            if i < 4:
                p2.get_by_test_id("next-question").click()
        p2.get_by_test_id("review-answers").click()
        p2.get_by_test_id("submit").click()
        p2.get_by_test_id("finish-review").click()
        p2.wait_for_url("**/rewards")
        expect(p2.get_by_test_id("reward-celebration")).to_be_visible()  # Aptitude Explorer + Perfect Five
        p2.reload()
        expect(p2.get_by_test_id("rewards-none")).to_be_visible()  # refresh does not replay
        p2.goto(BASE + "/home")
        expect(p2.get_by_test_id("celebration")).to_have_count(0)
        p2.goto(f"{BASE}/learn/{APT}")  # reopening the result does not replay either
        expect(p2.get_by_test_id("finish-review")).to_have_text("Done")
        p2.get_by_test_id("finish-review").click()
        p2.wait_for_url("**/home")
        expect(p2.get_by_test_id("celebration")).to_have_count(0)
        # Interrupted case: a charm was earned but its celebration never shown (app closed/refreshed first).
        p2.evaluate("""() => { const k='livora:v1:S8A-001:rewards'; const r=JSON.parse(localStorage.getItem(k)); r.celebrated=r.celebrated.filter(id=>id!=='badge-perfect-five'); localStorage.setItem(k, JSON.stringify(r)); }""")
        p2.reload()
        cel = p2.get_by_test_id("celebration")
        expect(cel).to_contain_text("sun charm")
        expect(cel).not_to_contain_text("star charm")  # only the one not yet celebrated
        p2.screenshot(path=f"{SHOTS}/h07-celebration.png")
        p2.get_by_role("button", name="Back to Home").click()
        p2.reload()
        expect(p2.get_by_test_id("celebration")).to_have_count(0)  # once, across refreshes
        c2.close()

    check("celebration plays once per new charm, survives an interrupted refresh, never replays on reopen", celebration_once)

    # ===================== motion + hide pet =====================
    def reduced_motion():
        c3 = ctx_for(browser, reduced_motion="reduce")
        p3 = c3.new_page()
        login(p3, "S8A-002")
        assert p3.locator(".pet--hop-in, .enter-rise").count() == 0
        p3.get_by_test_id("pet-button").click()
        p3.wait_for_url(f"**/learn/{CA}", timeout=1500)  # navigates at once, no hop
        c3.close()

    check("reduced motion: no entrance or tap animation; pet tap navigates immediately", reduced_motion)

    def hide_pet():
        page.goto(BASE + "/profile")
        page.get_by_test_id("hide-pet").check()
        page.goto(BASE + "/home")
        expect(page.get_by_test_id("pet-button")).to_have_count(0)
        expect(page.get_by_test_id("home-message")).to_contain_text("Today")
        expect(page.get_by_test_id("home-primary")).to_be_visible()
        page.goto(BASE + "/profile")
        page.get_by_test_id("hide-pet").uncheck()

    check("hide-pet preference removes the pet from Home; the button still works", hide_pet)

    # ===================== mobile layout =====================
    def mobile_widths():
        for w in [320, 360, 390, 430]:
            page.set_viewport_size({"width": w, "height": 844})
            page.goto(BASE + "/home")
            page.wait_for_timeout(1000)
            assert page.evaluate("document.documentElement.scrollWidth") <= w, f"{w}: horizontal scroll"
            card = page.get_by_test_id("companion-card")
            imgs = [b for b in [card.get_by_test_id("avatar-image").bounding_box(), card.get_by_test_id("pet-image").bounding_box()]]
            ctrls = [page.get_by_test_id(k).bounding_box() for k in ["home-primary", "home-message", "award-strip", "profile-button", "bell"]]
            for i in imgs:
                ib = {"left": i["x"], "right": i["x"] + i["width"], "top": i["y"], "bottom": i["y"] + i["height"]}
                for c in ctrls:
                    cb = {"left": c["x"], "right": c["x"] + c["width"], "top": c["y"], "bottom": c["y"] + c["height"]}
                    assert not overlaps(ib, cb), f"{w}px: artwork covers a control"
            tap = page.get_by_test_id("pet-button").bounding_box()
            assert tap["width"] >= 44 and tap["height"] >= 44, "pet tap target too small"
            if w in (320, 390):
                page.screenshot(path=f"{SHOTS}/h08-card-{w}.png")
        page.set_viewport_size({"width": 1280, "height": 900})
        page.goto(BASE + "/home")
        page.wait_for_timeout(1000)
        page.screenshot(path=f"{SHOTS}/h09-card-desktop.png")
        page.set_viewport_size({"width": 390, "height": 844})

    check("mobile 320–430 px: no horizontal scroll, artwork never covers controls, 44px+ pet target", mobile_widths)

    def tabs_unchanged():
        labels = [l.strip() for l in page.locator("nav.tabbar a").all_inner_texts()]
        assert labels == ["Home", "Learn", "Subjects", "Profile"], labels
        for t in ["tab-leaderboard", "events-card", "results-card", "exams-card", "bell"]:
            expect(page.get_by_test_id(t)).to_be_visible()

    check("Leaderboard/Analysis, school updates, bell and four tabs still present", tabs_unchanged)

    assert not errors, errors
    browser.close()

print("\n".join(["", *log]))
print(f"\n{len(tested)} checks passed")
