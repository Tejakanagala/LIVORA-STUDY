"""Admin → teacher → student, end to end, against the real database and a mock Gemini.

Start: mock Gemini (node scripts/mock-gemini.mjs 4010) and the app with
GEMINI_API_KEY=test GEMINI_BASE_URL=http://localhost:4010, on a freshly reset DB.
    python3 scripts/e2e-staff.py [base_url]
"""
import json
import os
import subprocess
import sys
from datetime import datetime, timedelta, timezone

TODAY = (datetime.now(timezone.utc) + timedelta(hours=5, minutes=30)).strftime("%Y-%m-%d")  # school day in India

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:3100"
SHOTS = os.environ.get("E2E_SHOTS", "test-results")
os.makedirs(SHOTS, exist_ok=True)
CHROME = os.environ.get("CHROME", "/usr/bin/google-chrome")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
passed = []
state = {}


def check(name, fn):
    fn()
    passed.append(name)
    print("PASS", name)


def db(query):
    """Run SQL with the app's own postgres client (DATABASE_URL from .env.local)."""
    js = "const p=require('postgres');const s=p(process.env.DATABASE_URL);s.unsafe(process.argv[1]).then(r=>{console.log(JSON.stringify(r));return s.end()})"
    env = dict(os.environ)
    for line in open(os.path.join(ROOT, ".env.local")):
        if "=" in line:
            k, v = line.strip().split("=", 1)
            env.setdefault(k, v)
    out = subprocess.run(["node", "-e", js, query], cwd=ROOT, env=env, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def login(page, uid, pw, expect_path):
    page.goto(BASE + "/login")
    page.locator("#school-code").fill("LIV-DEMO")
    page.locator("#student-id").fill(uid)
    page.locator("#password").fill(pw)
    page.get_by_test_id("sign-in").click()
    page.wait_for_url(f"**{expect_path}")


def sign_out(page):
    page.get_by_test_id("staff-sign-out").click()
    page.wait_for_url("**/login")


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
    ctx = browser.new_context(viewport={"width": 1280, "height": 900}, timezone_id="Asia/Kolkata", locale="en-IN")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))

    # =========================== ADMIN ===========================
    def admin_login_and_overview():
        login(page, "ADMIN-01", "admin123", "/admin")
        expect(page.get_by_test_id("ai-status")).to_contain_text("is connected")
        expect(page.get_by_test_id("count-teachers")).to_contain_text("1")
        page.screenshot(path=f"{SHOTS}/s01-admin-overview.png", full_page=True)

    check("admin signs in on the shared login and lands on the admin overview", admin_login_and_overview)

    def admin_creates_subject_teacher_student():
        page.goto(BASE + "/admin/subjects")
        f = page.get_by_test_id("create-subject")
        f.locator("input[name=name]").fill("Computer Science")
        for g in ["6", "8", "9", "10"]:
            f.locator(f"input[name=grades][value='{g}']").uncheck()
        f.get_by_role("button", name="Create subject").click()
        expect(f.get_by_test_id("action-result")).to_contain_text("Computer Science added for Class 7")

        page.goto(BASE + "/admin/teachers")
        f = page.get_by_test_id("create-teacher")
        f.locator("input[name=name]").fill("Mr. Arjun Das")
        f.locator("input[name=loginId]").fill("t-202")
        f.get_by_role("button", name="Create teacher").click()
        state["t_pw"] = f.get_by_test_id("secret").inner_text()
        assert state["t_pw"], "temporary password shown once"
        f.locator("input[name=name]").fill("Someone Else")
        f.locator("input[name=loginId]").fill("T-202")
        f.get_by_role("button", name="Create teacher").click()
        expect(f.get_by_test_id("action-result")).to_contain_text("already used")

        page.reload()
        page.get_by_test_id("teacher-T-202").get_by_role("link", name="Manage").click()
        a = page.get_by_test_id("assignments-form")
        a.get_by_label("Class 7 Mathematics").check()
        a.get_by_label("Class 7 Computer Science").check()
        a.get_by_role("button", name="Save access").click()
        expect(a.get_by_test_id("action-result")).to_contain_text("access 2 class subjects")
        page.screenshot(path=f"{SHOTS}/s02-admin-assign.png", full_page=True)

        page.goto(BASE + "/admin/students")
        f = page.get_by_test_id("create-student")
        f.locator("input[name=name]").fill("Kiran Rao")
        f.locator("input[name=loginId]").fill("S7B-014")
        f.locator("select[name=grade]").select_option("7")
        f.locator("input[name=section]").fill("B")
        f.locator("select[name=gender]").select_option("male")
        f.get_by_role("button", name="Create student").click()
        expect(f.get_by_test_id("action-result")).to_contain_text("Class 7-B")
        state["s_pw"] = f.get_by_test_id("secret").inner_text()

        page.goto(BASE + "/admin/updates")
        f = page.get_by_test_id("create-notice")
        f.locator("select[name=kind]").select_option("announcement")
        f.locator("input[name=date]").fill(f"{TODAY}")
        f.locator("input[name=title]").fill("Class 7 maths quiz starts today")
        f.locator("textarea[name=body]").fill("Your maths teacher has published today's quiz.")
        f.locator("input[name=grades][value='7']").check()
        f.get_by_role("button", name="Publish notice").click()
        expect(f.get_by_test_id("action-result")).to_contain_text("Notice published")

    check("admin creates a subject, a teacher (temp password, duplicate ID blocked), assigns Class 7 Maths + CS, adds a Class 7 student and a notice", admin_creates_subject_teacher_student)

    def role_guards():
        page.goto(BASE + "/teacher")
        page.wait_for_url("**/admin")
        page.goto(BASE + "/learn")
        page.wait_for_url("**/admin")
        sign_out(page)
        page.goto(BASE + "/admin/teachers")
        page.wait_for_url("**/login")

    check("role guards: admin can't open teacher or student pages; signed-out users go to login", role_guards)

    # =========================== TEACHER ===========================
    def teacher_sees_only_assigned():
        login(page, "T-202", state["t_pw"], "/teacher")
        cards = page.locator("[data-testid^=class-]")
        expect(cards).to_have_count(2)
        expect(page.get_by_test_id("class-Mathematics-7")).to_be_visible()
        expect(page.get_by_test_id("class-Computer Science-7")).to_be_visible()
        math_id = db("select id from subjects where name='Mathematics'")[0]["id"]
        state["math"] = math_id
        r = page.goto(f"{BASE}/teacher/class/{math_id}/8")  # not assigned
        assert r.status == 404, r.status
        page.goto(BASE + "/admin")
        page.wait_for_url("**/teacher")
        page.screenshot(path=f"{SHOTS}/s03-teacher-home.png")

    check("teacher sees only Class 7 Maths + CS; an unassigned class URL is 404; admin pages redirect", teacher_sees_only_assigned)

    def ai_bank():
        page.get_by_test_id("class-Mathematics-7").click()
        page.get_by_test_id("ai-topic").fill("Fractions")
        page.get_by_test_id("ai-generate").click()
        expect(page.get_by_test_id("ai-msg")).to_contain_text("5 draft questions ready")
        drafts = page.get_by_test_id("ai-drafts")
        expect(drafts.locator(".bank-q")).to_have_count(5)
        page.get_by_test_id("draft-4").locator("input[type=checkbox]").uncheck()
        page.get_by_test_id("save-drafts").click()
        expect(page.get_by_test_id("ai-msg")).to_contain_text("4 questions added")
        expect(page.get_by_test_id("bank-meter")).to_contain_text("4 of 30")
        page.get_by_test_id("ai-topic").fill("Decimals")
        page.locator("select").first.select_option("3")
        page.get_by_test_id("ai-generate").click()
        expect(page.get_by_test_id("ai-drafts").locator(".bank-q")).to_have_count(3)
        page.get_by_test_id("save-drafts").click()
        expect(page.get_by_test_id("bank-meter")).to_contain_text("7 of 30")
        page.get_by_test_id("ai-topic").fill("BROKEN topic")
        page.get_by_test_id("ai-generate").click()
        expect(page.get_by_test_id("ai-msg")).to_contain_text("didn't pass the checks")

    check("teacher generates AI drafts, reviews (unticks one), saves; invalid AI output is rejected", ai_bank)

    def manual_and_topics():
        f = page.get_by_test_id("manual-form")
        f.locator("input[name=topic]").fill("Algebra basics")
        f.locator("textarea[name=prompt]").fill("If x + 4 = 9, what is x?")
        for i, t in enumerate(["5", "5", "13", "36"]):
            f.locator(f"input[name=option-{'abcd'[i]}]").fill(t)
        f.locator("input[name=explanation]").fill("Subtract 4 from both sides: x = 5.")
        f.locator("input[name=tags]").fill("equations, algebra")
        page.get_by_test_id("manual-save").click()
        expect(page.get_by_test_id("manual-msg")).to_contain_text("Options are not distinct")
        f.locator("input[name=option-b]").fill("4")
        page.get_by_test_id("manual-save").click()
        expect(page.get_by_test_id("manual-msg")).to_contain_text("1 question added")
        expect(page.get_by_test_id("bank-meter")).to_contain_text("8 of 30")
        heads = [h.split("\n")[0].strip() for h in page.locator(".topic-group h3").all_inner_texts()]
        import re
        assert [re.sub(r"\s*\d+$", "", h) for h in heads] == ["Algebra basics", "Decimals", "Fractions"], heads
        q = page.get_by_test_id("topic-Decimals").locator(".bank-q").first
        q.get_by_test_id("delete-question").click()
        q.get_by_test_id("confirm-delete-question").click()
        expect(page.get_by_test_id("bank-meter")).to_contain_text("7 of 30")
        page.screenshot(path=f"{SHOTS}/s04-teacher-bank.png", full_page=True)

    check("manual question (validated), bank grouped and sorted by topic, delete works", manual_and_topics)

    def build_quiz():
        page.get_by_test_id("ws-tab-quiz").click()
        page.get_by_test_id("quiz-topic-filter").select_option("Fractions")
        boxes = page.get_by_test_id("quiz-pool").locator("input[type=checkbox]")
        expect(boxes).to_have_count(4)
        for i in range(4):
            boxes.nth(i).check()
        expect(page.get_by_test_id("publish-quiz")).to_be_disabled()
        page.get_by_test_id("quiz-topic-filter").select_option("Algebra basics")
        page.get_by_test_id("quiz-pool").locator("input[type=checkbox]").first.check()
        expect(page.get_by_test_id("picked-count")).to_have_text("5 of 5 selected")
        page.get_by_test_id("quiz-date").fill(f"{TODAY}")
        page.get_by_test_id("publish-quiz").click()
        expect(page.get_by_test_id("quiz-msg")).to_contain_text(f"Published to Class 7 students for {TODAY}")
        # used markers
        page.get_by_test_id("ws-tab-bank").click()
        expect(page.locator(".chip", has_text="Used in 1 quiz")).to_have_count(5)
        # one quiz per subject per day
        page.get_by_test_id("ws-tab-quiz").click()
        page.get_by_test_id("quiz-topic-filter").select_option("all")
        boxes = page.get_by_test_id("quiz-pool").locator("input[type=checkbox]")
        for i in range(5):
            boxes.nth(i).check()
        page.get_by_test_id("quiz-date").fill(f"{TODAY}")
        page.get_by_test_id("publish-quiz").click()
        expect(page.get_by_test_id("quiz-msg")).to_contain_text("already a Mathematics quiz")
        page.get_by_test_id("ws-tab-published").click()
        expect(page.get_by_test_id(f"quiz-{TODAY}")).to_contain_text("Fractions")

    check("teacher builds a 5-question quiz by topic and publishes it; used questions marked; one quiz per subject per day", build_quiz)

    def bank_cap():
        db(f"""insert into bank_questions (school_id, subject_id, grade, topic, prompt, options, correct_option_id, explanation, tags, source)
               select school_id, subject_id, grade, 'Filler', 'Filler question ' || g, options, correct_option_id, explanation, tags, 'manual'
               from bank_questions, generate_series(1, 22) g where subject_id = '{state['math']}' and grade = 7 and topic = 'Algebra basics' limit 22""")
        page.reload()
        expect(page.get_by_test_id("bank-meter")).to_contain_text("29 of 30")
        page.get_by_test_id("ai-topic").fill("Ratios")
        page.get_by_test_id("ai-generate").click()
        expect(page.get_by_test_id("ai-drafts").locator(".bank-q")).to_have_count(1)  # only 1 slot left
        page.get_by_test_id("save-drafts").click()
        expect(page.get_by_test_id("bank-meter")).to_contain_text("30 of 30")
        f = page.get_by_test_id("manual-form")
        expect(page.get_by_test_id("manual-save")).to_be_disabled()
        expect(page.get_by_test_id("ai-generate")).to_be_disabled()
        n = db(f"select count(*)::int as n from bank_questions where subject_id='{state['math']}' and grade=7")[0]["n"]
        assert n == 30, n
        sign_out(page)

    check("question bank stops at 30 per class subject", bank_cap)

    # =========================== STUDENT ===========================
    def student_daily_ai_and_subject_quiz():
        sp = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, timezone_id="Asia/Kolkata", locale="en-IN").new_page()
        sp.on("pageerror", lambda e: errors.append(str(e)))
        sp.add_init_script("try{localStorage.setItem('livora:v1:demo-date','%s')}catch(e){}" % TODAY)
        login(sp, "S7B-014", state["s_pw"], "/home")
        # v2.3: a new student picks an avatar (boys only here) and a pet first.
        expect(sp.get_by_test_id("character-setup")).to_be_visible()
        sp.get_by_test_id("setup-avatar-avatar-02").click()
        sp.get_by_test_id("setup-next").click()
        sp.get_by_test_id("setup-pet-gecko").click()
        sp.get_by_test_id("setup-done").click()
        expect(sp.get_by_test_id("companion-card")).to_be_visible(timeout=15000)
        sp.wait_for_timeout(300)
        if sp.get_by_test_id("tour").count():
            sp.get_by_role("button", name="Skip tour").click()
        # automatic daily generation for Class 7 (first visit triggers it; page refreshes itself)
        sp.wait_for_function("() => !document.querySelector('[data-testid=daily-preparing]')", timeout=60000)
        rows = db(f"select kind, status, source, meta->>'model' as model from quiz_sets where grade = 7 and date = '{TODAY}' and school_id is null order by kind")
        assert [(r["kind"], r["status"], r["source"]) for r in rows] == [("aptitude", "published", "ai"), ("current-affairs", "published", "ai")], rows
        expect(sp.get_by_test_id("home-primary")).to_have_text("Start Current Affairs")
        sp.goto(BASE + "/learn")
        sub = sp.get_by_test_id("subject-quizzes")
        expect(sub).to_contain_text("Mathematics")
        sub.get_by_role("link", name="Start Mathematics quiz").click()
        expect(sp.get_by_test_id("subject-intro")).to_contain_text("set by Mr. Arjun Das")
        sp.get_by_test_id("start-questions").click()
        for i in range(5):
            sp.locator(".options .option").first.click()
            if i < 4:
                sp.get_by_test_id("next-question").click()
        sp.get_by_test_id("review-answers").click()
        sp.get_by_test_id("submit").click()
        expect(sp.get_by_test_id("score")).to_be_visible()
        sp.screenshot(path=f"{SHOTS}/s05-student-subject-result.png", full_page=True)
        # aptitude lesson + rules visible to student
        sp.goto(BASE + f"/learn/g7-{TODAY}-aptitude")
        expect(sp.get_by_test_id("concept")).to_contain_text("Averages")
        sp.get_by_test_id("start-questions").click()
        expect(sp.locator(".q-meta")).to_contain_text("Q1 Foundation · from Class 6")
        # Class 7 notice under the bell
        sp.goto(BASE + "/notifications")
        expect(sp.get_by_test_id("notice-list")).to_contain_text("Class 7 maths quiz starts today")
        # a Class 8 quiz is not reachable
        sp.goto(BASE + f"/learn/g8-{TODAY}-aptitude")
        expect(sp.locator("body")).to_contain_text("could not be found")
        assert "Percentages" not in sp.content(), "Class 8 quiz content must not be served"
        sp.context.close()

    check("Class 7 student: daily AI sets generated automatically, takes the teacher's Maths quiz, sees Q1 from Class 6, gets the class notice, can't open Class 8", student_daily_ai_and_subject_quiz)

    # =========================== ADMIN: daily sets ===========================
    def admin_daily_sets():
        login(page, "ADMIN-01", "admin123", "/admin")
        page.goto(BASE + f"/admin/daily?date={TODAY}")
        expect(page.get_by_test_id("daily-7-aptitude")).to_have_attribute("data-status", "published")
        expect(page.get_by_test_id("daily-7-current-affairs")).to_contain_text("AI · v1")
        page.get_by_test_id("daily-7-current-affairs").get_by_role("link", name="View").click()
        expect(page.locator("body")).to_contain_text("Search sources")
        expect(page.locator("body")).to_contain_text("example.org")
        page.goto(BASE + f"/admin/daily?date={TODAY}")
        # Class 9: AI aptitude breaks the rules → rule-based fallback; CA has no sources → failed (never invented)
        row = page.get_by_test_id("daily-9-aptitude")
        row.get_by_role("button", name="Generate now").click()
        page.wait_for_function("() => document.querySelector('[data-testid=daily-9-aptitude]')?.dataset.status === 'published'", timeout=60000)
        expect(page.get_by_test_id("daily-9-aptitude")).to_contain_text("rule-based generator")
        expect(page.get_by_test_id("daily-9-aptitude")).to_contain_text("failed validation")
        expect(page.get_by_test_id("daily-9-current-affairs")).to_have_attribute("data-status", "failed")
        expect(page.get_by_test_id("daily-9-current-affairs")).to_contain_text("No sources")
        # regenerate makes a new version
        r = page.get_by_test_id("daily-7-aptitude")
        r.get_by_role("button", name="Regenerate", exact=True).click()
        expect(r.get_by_role("button", name="Confirm regenerate")).to_be_visible()  # first click only asks
        page.wait_for_timeout(500)
        expect(r).to_contain_text("v1")
        r.get_by_role("button", name="Confirm regenerate").click()
        expect(page.get_by_test_id("daily-7-aptitude")).to_contain_text("v2")
        page.screenshot(path=f"{SHOTS}/s06-admin-daily.png", full_page=True)

    check("admin sees daily sets per class with sources; bad AI output falls back to the rule generator; ungrounded news is never published; regenerate bumps the version", admin_daily_sets)

    def admin_turns_off_teacher():
        page.goto(BASE + "/admin/teachers")
        page.get_by_test_id("teacher-T-202").get_by_role("link", name="Manage").click()
        page.get_by_role("button", name="Turn off sign-in").click()
        page.get_by_role("button", name="Confirm turn off").click()
        expect(page.get_by_test_id("action-result").last).to_contain_text("can no longer sign in")
        sign_out(page)
        page.goto(BASE + "/login")
        page.locator("#school-code").fill("LIV-DEMO")
        page.locator("#student-id").fill("T-202")
        page.locator("#password").fill(state["t_pw"])
        page.get_by_test_id("sign-in").click()
        expect(page.get_by_test_id("login-error")).to_contain_text("turned off")

    check("admin turns a teacher off and that teacher can no longer sign in", admin_turns_off_teacher)

    assert not errors, errors
    browser.close()

print(f"\n{len(passed)} checks passed")
