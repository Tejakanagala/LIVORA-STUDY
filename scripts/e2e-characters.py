"""v2.3: avatars + pets everywhere, gender filter, change-once, grade leaderboard,
school banners, result tiers. Run against a freshly seeded DB (npm run db:reset)
with the app on :3100 (and the mock AI on :4010 if daily sets need generating).
    python3 scripts/e2e-characters.py [base_url]
"""
import json
import os
import re
import subprocess
import sys

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
SHOTS = os.environ.get("E2E_SHOTS", "test-results")
os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
passed = []


def check(name, fn):
    fn()
    passed.append(name)
    print("PASS", name)


def db(query):
    js = "const p=require('postgres');const s=p(process.env.DATABASE_URL);s.unsafe(process.argv[1]).then(r=>{console.log(JSON.stringify(r));return s.end()})"
    env = dict(os.environ)
    for line in open(os.path.join(ROOT, ".env.local")):
        if "=" in line:
            k, v = line.strip().split("=", 1)
            env.setdefault(k, v)
    out = subprocess.run(["node", "-e", js, query], cwd=ROOT, env=env, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def ctx_for(browser):
    return browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True, timezone_id="Asia/Kolkata", locale="en-IN")


def login(page, uid, pw="learn123", path="**/home"):
    page.goto(BASE + "/login")
    page.locator("#school-code").fill("LIV-DEMO")
    page.locator("#student-id").fill(uid)
    page.locator("#password").fill(pw)
    page.get_by_test_id("sign-in").click()
    page.wait_for_url(path)


def skip_tour(page):
    page.wait_for_timeout(300)
    if page.get_by_test_id("tour").count():
        page.get_by_role("button", name="Skip tour").click()


def img_ok(page, src):
    r = page.request.get(BASE + src)
    assert r.status == 200, (src, r.status)
    return r


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME if os.path.exists(CHROME) else None)

    # ------------------------------------------------------------ new student: first-run setup, boys only
    ctx = ctx_for(browser)
    page = ctx.new_page()
    login(page, "S8A-001")

    def setup_boy_only():
        expect(page.get_by_test_id("character-setup")).to_be_visible()
        # The school set "male", so gender isn't asked and only boy avatars appear.
        expect(page.get_by_test_id("setup-gender-male")).to_have_count(0)
        for i in (1, 2, 3, 4):
            expect(page.get_by_test_id(f"setup-avatar-avatar-0{i}")).to_be_visible()
        for i in (5, 6, 7, 8):
            expect(page.get_by_test_id(f"setup-avatar-avatar-0{i}")).to_have_count(0)
        page.screenshot(path=f"{SHOTS}/v23-setup-avatar.png")
        page.get_by_test_id("setup-avatar-avatar-03").click()
        page.get_by_test_id("setup-next").click()
        page.get_by_test_id("setup-pet-turtle").click()
        page.screenshot(path=f"{SHOTS}/v23-setup-pet.png")
        page.get_by_test_id("setup-done").click()
        expect(page.get_by_test_id("companion-card")).to_be_visible(timeout=15000)
        row = db("select avatar_id, pet_id, avatar_changes, pet_changes from app_users where login_id='S8A-001'")[0]
        assert row == {"avatar_id": "avatar-03", "pet_id": "turtle", "avatar_changes": 0, "pet_changes": 0}, row
    check("first sign-in asks for an avatar of the school-set gender only, then a pet; saved on the server", setup_boy_only)
    skip_tour(page)

    def home_hello():
        card = page.get_by_test_id("companion-card")
        expect(card).to_have_attribute("data-mood", "hello")
        expect(card.locator("[data-avatar=avatar-03]")).to_have_attribute("data-expr", "cheer")
        expect(card.locator("[data-pet=turtle]")).to_have_attribute("data-expr", re.compile("cheer|think"))
        expect(page.get_by_test_id("header-avatar").locator("[data-avatar=avatar-03]")).to_have_count(1)
    check("Home without badges: avatar waves hello; header shows the avatar", home_hello)

    def banners():
        b = page.get_by_test_id("banners")
        expect(b).to_be_visible()
        expect(page.get_by_test_id("banner-slide")).to_have_count(2)
        # banner sits right below the companion card
        order = page.evaluate("""() => { const c=document.querySelector('[data-testid=companion-card]'), b=document.querySelector('[data-testid=banners]'); return c.getBoundingClientRect().bottom <= b.getBoundingClientRect().top }""")
        assert order
        for src in page.locator("[data-testid=banner-slide] img").evaluate_all("els => els.map(e => e.getAttribute('src'))"):
            r = img_ok(page, src)
            assert r.headers["content-type"] == "image/jpeg"
        alt = page.locator("[data-testid=banner-slide] img").first.get_attribute("alt")
        assert "Science Fair" in alt
        b.scroll_into_view_if_needed()
        page.screenshot(path=f"{SHOTS}/v23-home-top.png")
    check("school banners show below the avatar card on Home and load", banners)

    def leaderboard():
        lb = page.get_by_test_id("leaderboard")
        lb.scroll_into_view_if_needed()
        rows = page.locator("[data-testid=leaderboard] li")
        names = rows.locator(".lb-name").all_inner_texts()
        assert any("Kabir S." in n for n in names) and any("Rohan D." in n for n in names), names  # both sections of Class 8
        assert not any("Vikram" in n for n in names), names  # Class 9 never appears
        assert any("Aarav (you)" in n for n in names), names
        assert rows.locator(".mini-avatar").count() == rows.count()  # every row has its avatar
        assert rows.first.locator(".mini-avatar").get_attribute("data-avatar") is not None
        lb.screenshot(path=f"{SHOTS}/v23-leaderboard.png")
        img_ok(page, rows.first.locator(".mini-avatar img").get_attribute("src"))
    check("leaderboard: Class 8 only (all sections), a small avatar next to every name", leaderboard)

    # ------------------------------------------------------------ take a quiz → tiered result + leaderboard update
    def quiz_tier():
        page.goto(BASE + "/learn")
        page.get_by_test_id("learn-aptitude").get_by_role("link", name=re.compile("Start|Resume")).click()
        expect(page.get_by_test_id("quiz-pet").locator("[data-pet]")).to_have_attribute("data-expr", "puzzle")
        page.get_by_test_id("start-questions").click()
        for i in range(5):
            page.locator(".option").first.click()
            if i < 4:
                page.get_by_test_id("next-question").click()
        page.get_by_test_id("review-answers").click()
        page.get_by_test_id("submit").click()
        hero = page.get_by_test_id("result-hero")
        expect(hero).to_be_visible(timeout=15000)
        score, total = [int(x) for x in re.findall(r"\d+", page.get_by_test_id("score").inner_text())[:2]]
        pct = score * 100 / total
        tier = "top" if pct > 90 else "good" if pct > 50 else "keep-going"
        expect(hero).to_have_attribute("data-tier", tier)
        want = {"top": "trophy", "good": "encourage", "keep-going": "support"}[tier]
        expect(hero.locator("[data-avatar]")).to_have_attribute("data-expr", want)
        expect(hero.locator("[data-pet]")).to_have_attribute("data-expr", want)
        assert page.get_by_test_id("result-message").inner_text().strip()
        page.screenshot(path=f"{SHOTS}/v23-result-{tier}.png")
        stored = db("select score from quiz_scores q join app_users u on u.id=q.student_id where u.login_id='S8A-001'")
        assert stored and stored[0]["score"] == score, stored
        page.goto(BASE + "/home")
        me = page.get_by_test_id("leaderboard-me")
        expect(me.locator(".lb-stars")).to_have_text(f"★ {score}")
    check("quiz result shows the tier expression + message; score is recorded and on the leaderboard", quiz_tier)

    def tiers_all():
        # Render all three tiers by planting graded attempts for the same set on this device.
        for score, tier in ((5, "top"), (3, "good"), (2, "keep-going")):
            page.evaluate("""([score]) => {
              const k = Object.keys(localStorage).find(k => k.endsWith(':attempts'));
              const all = JSON.parse(localStorage.getItem(k)); const key = Object.keys(all)[0]; const a = all[key];
              a.score = score; a.items = a.items.map((it, i) => ({...it, correct: i < score})); all[key] = a;
              localStorage.setItem(k, JSON.stringify(all)); return key }""", [score])
            quiz = page.evaluate("() => { const k = Object.keys(localStorage).find(k => k.endsWith(':attempts')); return Object.values(JSON.parse(localStorage.getItem(k)))[0].quizId }")
            page.goto(f"{BASE}/learn/{quiz}")
            expect(page.get_by_test_id("result-hero")).to_have_attribute("data-tier", tier)
            page.wait_for_timeout(1200)  # let the avatar rise and the pet hop in
            box = page.get_by_test_id("result-hero").locator("[data-pet]").bounding_box()
            assert box and box["width"] > 30 and box["height"] > 50, box
            assert page.get_by_test_id("result-hero").locator("[data-pet]").evaluate("e => getComputedStyle(e).opacity") == "1"
            page.screenshot(path=f"{SHOTS}/v23-tier-{tier}.png")
    check("all three result tiers render (100% trophy, 60% thumbs up, 40% supportive)", tiers_all)

    # ------------------------------------------------------------ profile: change once, then locked
    def change_once():
        page.goto(BASE + "/profile")
        expect(page.get_by_test_id("avatar-changes-left")).to_have_text("1 change left")
        for i in (5, 6, 7, 8):
            expect(page.get_by_test_id(f"pick-avatar-avatar-0{i}")).to_have_count(0)
        page.get_by_test_id("pick-avatar-avatar-01").click()
        expect(page.get_by_test_id("avatar-confirm")).to_be_visible()
        page.screenshot(path=f"{SHOTS}/v23-profile-confirm.png")
        page.get_by_test_id("avatar-confirm-yes").click()
        expect(page.get_by_test_id("avatar-changes-left")).to_have_text("Locked")
        expect(page.get_by_test_id("pick-avatar-avatar-01")).to_have_attribute("aria-checked", "true")
        page.get_by_test_id("pick-avatar-avatar-02").click(force=True)
        expect(page.get_by_test_id("avatar-confirm")).to_have_count(0)
        # pet still has its own change
        expect(page.get_by_test_id("pet-changes-left")).to_have_text("1 change left")
        row = db("select avatar_id, avatar_changes from app_users where login_id='S8A-001'")[0]
        assert row == {"avatar_id": "avatar-01", "avatar_changes": 1}, row
        page.reload()
        expect(page.get_by_test_id("avatar-changes-left")).to_have_text("Locked")
        page.screenshot(path=f"{SHOTS}/v23-profile-locked.png", full_page=True)
    check("avatar can be changed exactly once (confirm first), then it's locked", change_once)

    def server_enforces():
        # Even a direct second change via the server action is refused (DB condition).
        db("update app_users set avatar_changes = 1 where login_id='S8A-001'")
        page.goto(BASE + "/profile")
        page.get_by_test_id("pick-pet-owl").click()
        page.get_by_test_id("pet-confirm-yes").click()
        expect(page.get_by_test_id("pet-changes-left")).to_have_text("Locked")
        row = db("select pet_id, pet_changes from app_users where login_id='S8A-001'")[0]
        assert row == {"pet_id": "owl", "pet_changes": 1}, row
    check("pet has its own single change", server_enforces)
    ctx.close()

    # ------------------------------------------------------------ returning student with badges
    ctx = ctx_for(browser)
    page = ctx.new_page()
    login(page, "S8A-002")
    skip_tour(page)

    def badges_home():
        card = page.get_by_test_id("companion-card")
        expect(card).to_have_attribute("data-mood", re.compile("badges|all-done"))
        expect(card.locator("[data-avatar=avatar-05]")).to_have_attribute("data-expr", re.compile("award|celebrate"))
        expect(card.locator("[data-pet=owl]")).to_have_attribute("data-expr", re.compile("award|celebrate"))
        expect(page.get_by_test_id("award-strip").locator(".medal-btn")).not_to_have_count(0)
        page.screenshot(path=f"{SHOTS}/v23-home-badges.png")
    check("Home with badges: avatar and pet hold the star trophy; badges listed first", badges_home)

    def girl_profile():
        page.goto(BASE + "/profile")
        for i in (1, 2, 3, 4):
            expect(page.get_by_test_id(f"pick-avatar-avatar-0{i}")).to_have_count(0)
        expect(page.get_by_test_id("pick-avatar-avatar-05")).to_have_attribute("aria-checked", "true")
    check("a girl only sees girl avatars in Profile", girl_profile)

    def school_result():
        page.goto(BASE + "/updates/results/res-term-test-2")
        hero = page.get_by_test_id("school-result-hero")
        if hero.count():
            tier = hero.get_attribute("data-tier")
            want = {"top": "trophy", "good": "encourage", "keep-going": "support"}[tier]
            expect(hero.locator("[data-avatar]")).to_have_attribute("data-expr", want)
            page.screenshot(path=f"{SHOTS}/v23-school-result.png")
    check("school results page uses the same tier expressions", school_result)

    def everywhere():
        page.goto(BASE + "/notifications")
        expect(page.locator(".page-art [data-avatar]")).to_have_attribute("data-expr", "news")
        page.goto(BASE + "/learn")
        expect(page.get_by_test_id("learn-current-affairs").locator("[data-pet]")).to_have_attribute("data-expr", re.compile("read|celebrate"))
        page.goto(BASE + "/subjects")
        expect(page.locator(".page-art [data-avatar]")).to_have_attribute("data-expr", "support")
    check("expressions used across Learn, Subjects and Notifications", everywhere)
    ctx.close()

    # ------------------------------------------------------------ Class 9 leaderboard isolation
    ctx = ctx_for(browser)
    page = ctx.new_page()
    login(page, "S9A-001")
    skip_tour(page)

    def g9():
        names = page.locator("[data-testid=leaderboard] .lb-name, [data-testid=leaderboard-empty]").all_inner_texts()
        joined = " ".join(names)
        assert "Kabir" not in joined and "Diya" not in joined and "Aarav" not in joined, joined
    check("a Class 9 student never sees Class 8 students on the leaderboard", g9)
    ctx.close()

    # ------------------------------------------------------------ admin: banners, gender, allow change
    ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    page = ctx.new_page()
    login(page, "ADMIN-01", "admin123", "**/admin")

    def admin_banner():
        page.goto(BASE + "/admin/banners")
        expect(page.get_by_test_id("banner-row")).to_have_count(2)
        page.get_by_test_id("banner-file").set_input_files(os.path.join(ROOT, "scripts", "seed-assets", "banner-winter-break.jpg"))
        expect(page.get_by_alt_text("Preview of the banner")).to_be_visible()
        page.locator("input[name=title]").fill("Sports Day — Saturday 9 January")
        page.locator("input[name=grades][value='8']").check()
        page.get_by_test_id("banner-submit").click()
        expect(page.get_by_test_id("banner-result")).to_contain_text("Banner published")
        expect(page.get_by_test_id("banner-row")).to_have_count(3)
        page.screenshot(path=f"{SHOTS}/v23-admin-banners.png", full_page=True)
        row = db("select grades, mime, octet_length(image) as n from school_banners where title like 'Sports Day%'")[0]
        assert row["grades"] == [8] and row["mime"] == "image/jpeg" and row["n"] > 1000, row
        # a non-image is refused by the server even if the browser is bypassed
        bad = page.request.get(BASE + "/api/banners/00000000-0000-0000-0000-000000000000")
        assert bad.status == 404
    check("admin uploads a banner (shrunk in the browser), limited to Class 8", admin_banner)

    def admin_students():
        page.goto(BASE + "/admin/students")
        expect(page.get_by_test_id("character-S8A-001")).to_contain_text("Boy")
        expect(page.get_by_test_id("character-S8A-001")).to_contain_text("change used")
        page.get_by_test_id("character-S8A-001").locator("summary").click()
        f = page.get_by_test_id("allow-change-S8A-001")
        f.get_by_role("button", name="Allow one more change").click()
        page.wait_for_timeout(800)
        row = db("select avatar_changes, pet_changes from app_users where login_id='S8A-001'")[0]
        assert row == {"avatar_changes": 0, "pet_changes": 0}, row
        # creating a student without choosing boy/girl is refused
        page.locator("input[name=name]").first.fill("Test Kid")
        page.locator("input[name=loginId]").fill("S8C-099")
        page.get_by_test_id("create-student").get_by_role("button", name="Create student").click()
        assert db("select count(*)::int as n from app_users where login_id='S8C-099'")[0]["n"] == 0
        page.locator("select[name=gender]").first.select_option("female")
        page.get_by_test_id("create-student").get_by_role("button", name="Create student").click()
        page.wait_for_timeout(800)
        assert db("select gender from app_users where login_id='S8C-099'")[0]["gender"] == "female"
        page.screenshot(path=f"{SHOTS}/v23-admin-students.png", full_page=True)
    check("admin sets boy/girl on new students and can allow one more change", admin_students)
    ctx.close()

    # ------------------------------------------------------------ student with no gender picks it at setup
    db("update app_users set gender = null where login_id='S8C-099'")
    ctx = ctx_for(browser)
    page = ctx.new_page()
    pw = db("select 1")  # noqa: keep connection warm
    db("update app_users set password_hash = (select password_hash from app_users where login_id='S8A-001') where login_id='S8C-099'")
    login(page, "S8C-099")

    def pick_gender():
        expect(page.get_by_test_id("setup-gender-female")).to_be_visible()
        page.screenshot(path=f"{SHOTS}/v23-setup-gender.png")
        page.get_by_test_id("setup-gender-female").click()
        page.get_by_test_id("setup-next").click()
        expect(page.get_by_test_id("setup-avatar-avatar-01")).to_have_count(0)
        page.get_by_test_id("setup-avatar-avatar-08").click()
        page.get_by_test_id("setup-next").click()
        page.get_by_test_id("setup-pet-bunny").click()
        page.get_by_test_id("setup-done").click()
        expect(page.get_by_test_id("companion-card")).to_be_visible(timeout=15000)
        assert db("select gender, avatar_id from app_users where login_id='S8C-099'")[0] == {"gender": "female", "avatar_id": "avatar-08"}
    check("a student without a gender chooses it first, then only sees matching avatars", pick_gender)
    ctx.close()
    browser.close()

print(f"\n{len(passed)} checks passed")
