# Livora Study (v2.3: avatars everywhere, grade leaderboard, school banners)

A mobile-first study app with three roles that all sign in on one School Login (school code + user ID + password):

- **Admin:** creates teachers and students, assigns each teacher's classes and subjects, creates subjects, watches the automatic daily AI sets, and publishes notices, exams and events.
- **Teacher:** sees only the class + subject pairs the admin assigned. Each has a **question bank of 30** grouped by topic (AI-generated or hand-written; questions can be deleted after use), and a builder for **daily 5-question quizzes**, choosing questions by topic.
- **Student:** Home, Learn, Subjects and Profile as before. The daily Aptitude and Current Affairs sets are now generated automatically for each class, and teacher subject quizzes appear in Learn.

## What's new in v2.3

- **Twelve expressions** for each of the 8 avatars (4 boys, 4 girls) and 5 pets, in `public/characters/expr/<expression>/`. They're used across the app:
  - **Home, no badges:** waving hello. **Home, with badges:** holding the star trophy, badges listed in the card. **All daily quizzes done:** big cheer.
  - **During a quiz:** the pet holds a puzzle piece (Aptitude), reads the paper (Current Affairs) or thinks (others), and reacts with a thumbs up or encouragement while reviewing answers.
  - **Results** (quiz results and school results), each with its own encouraging message:
    - above 90%: trophy;
    - above 50% up to 90%: thumbs up;
    - 50% and below: supportive (book).
  - **Elsewhere:** Notifications (reading the news), Subjects (book), Learn (per activity), Profile (proud), the tour, rewards and the new-badge celebration.
- **Boy or girl** is set by the admin when creating a student. If it's empty, the student chooses it on first sign-in. Students only see avatars of their gender.
- **First sign-in:** the student chooses an avatar and a pet. After that they can **change each once** in Profile, with a confirm step. Admins can allow one more change from *Students*.
- **Avatar and pet are stored on the server**, so they follow the student to any device and classmates can see them.
- **Real leaderboard:** each quiz the server grades is recorded. Home ranks this week's stars **for the student's own class (grade) only**, across all sections, with a small avatar next to each name (first name + initial).
- **Home banners:** under *Admin → Home banners*, the school uploads pictures for events or announcements. Pictures are shrunk in the browser and stored in the database (no extra storage setup). They appear as a swipeable strip just below the avatar card, optionally only for some classes and until an end date.
- Demo data adds six Class 8 classmates (S8A-003…S8B-003), one Class 9 student (S9A-001, never on the Class 8 board), this week's sample scores and two banners. All passwords are `learn123`.

**Existing Supabase database?** Run `npm run db:setup` once. It applies the new migration and adds the demo classmates and banners; existing users are kept. Re-running `npm run db:seed` before a demo refreshes the classmates' scores for the current week.

**Gemini model fallback (v2.3.1):** `GEMINI_MODEL` can list several models, separated by commas. If Google says a model is retired or not offered to your key (404), or it's out of quota (429), the app moves on to the next one. It remembers the model that worked and tries it first next time. Without `GEMINI_MODEL`, it uses `gemini-3.5-flash`, then `gemini-3.5-flash-lite`, then `gemini-2.5-flash`. The admin page shows the model in use and the backups.

**OpenAI / GPT (v2.3.2):** set `OPENAI_API_KEY` and `AI_PROVIDER=openai`. This uses OpenAI's Responses API:
- Current Affairs research uses OpenAI's `web_search` tool, and its sources are kept on the set.
- Questions come back as structured JSON, then pass through the same rule checks as the other providers.

`OPENAI_MODEL` can list several models, separated by commas; the default is `gpt-6.2-astra`, then `gpt-5.5`. The app uses the same automatic model fallback as Gemini. If more than one key is set, `AI_PROVIDER` decides which provider is used.

## Publish to Vercel (for a client demo)

You'll get a link like `livora-study.vercel.app` that uses the same Supabase database you already set up.

1. **Put the project on GitHub.** Create an empty private repository on github.com, then run these commands in the project folder:
   ```bash
   git init
   git add .
   git commit -m "Livora Study v2.3"
   git branch -M main
   git remote add origin https://github.com/<you>/livora-study.git
   git push -u origin main
   ```
   `.env.local` is not uploaded (it's in `.gitignore`), so your passwords stay on your PC.
2. **Import it in Vercel.** On vercel.com, sign in with GitHub, then choose **Add New → Project** and import the repository. The framework (Next.js) is detected automatically.
3. **Add environment variables** under *Environment Variables*, before clicking Deploy:

   | Name | Value |
   |---|---|
   | `DATABASE_URL` | the same Supabase **Transaction pooler** string (port 6543) as in your `.env.local` |
   | `AUTH_SECRET` | a **new** long random string (e.g. run `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
   | `ANTHROPIC_API_KEY` or `GEMINI_API_KEY` | optional: turns on AI. Without a key, Aptitude uses the built-in generator and Current Affairs pauses |
   | `AI_PROVIDER` | optional: `claude` or `gemini` |
   | `CRON_SECRET` | optional: any random string. Vercel then calls `/api/cron/daily` each morning (06:00 IST, see `vercel.json`) to prepare the day's sets |

4. **Click Deploy.** After about two minutes you get the `.vercel.app` link. Open it on your phone and sign in with `LIV-DEMO` / `S8A-002` / `learn123`.
5. **Before the meeting,** run `npm run db:seed` on your PC once. This refreshes the classmates' leaderboard scores for the current week.

Changing a variable later requires a redeploy: open *Deployments*, then choose **⋯ → Redeploy**. Each push to GitHub deploys automatically.

## Quick start without Supabase (local database)

```bash
npm install
npm run dev:local      # starts a built-in local Postgres, creates tables + demo school, then the app
```
Open http://localhost:3000 and use school code `LIV-DEMO`. The data is kept in `.livora-db/`. Ctrl+C stops both the app and the database. You don't need `DATABASE_URL` for this.

## AI provider: Claude or Gemini

Add one key to `.env.local` and restart:
- **Claude:** `ANTHROPIC_API_KEY=...` from console.anthropic.com. This is billed separately from a claude.ai subscription. Optional: `ANTHROPIC_MODEL` (default `claude-sonnet-5-5`; `claude-haiku-5-5` is cheaper and faster).
- **Gemini:** `GEMINI_API_KEY=...`. Optional: `GEMINI_MODEL`.
- If both keys are set, Gemini is used unless you add `AI_PROVIDER=claude`.

Both providers use the same validation and fallbacks. Current Affairs uses web search (Claude) or Google Search grounding (Gemini) and is only published when it has sources.

## Setup (Supabase + Gemini)

1. **Create a Supabase project.** In the dashboard, open Connect and copy the **Transaction pooler** connection string.
2. Copy `.env.example` to `.env.local` and fill in:
   - `DATABASE_URL`: the connection string, with your database password in it.
   - `AUTH_SECRET`: a long random string (`openssl rand -base64 32`). Production refuses to start without it.
   - `GEMINI_API_KEY`: **the slot for your token.** Leave it empty until you have it.
   - Optional: `GEMINI_MODEL` (default `gemini-2.5-flash`), `CRON_SECRET`, `SCHOOL_TIMEZONE` (default Asia/Kolkata).
3. Install and set up the database:
   ```bash
   npm install
   npm run db:setup     # creates the tables (supabase/migrations) and the demo school
   npm run dev          # or: npm run build && npm start
   ```
   You can also paste `supabase/migrations/*.sql` into the Supabase SQL editor and then run `npm run db:seed`.
4. **Optional daily schedule.** Call `GET /api/cron/daily` once each morning with the header `Authorization: Bearer <CRON_SECRET>` (Vercel Cron, Supabase pg_cron + pg_net, or any scheduler). Without it, sets are generated the first time a student of that class opens the app that day.

**Demo accounts** (school code `LIV-DEMO`):

| Account | User ID | Password |
|---|---|---|
| Admin | `ADMIN-01` | `admin123` |
| Teacher (Class 8 Maths + Science) | `T-101` | `teach123` |
| New student (Class 8-A) | `S8A-001` | `learn123` |
| Returning student (Class 8-A) | `S8A-002` | `learn123` |

Change these before real use.

## Troubleshooting

Run `npm run doctor`. It checks `.env.local`, the connection string, the database connection, the tables and the seed data, and prints the fix for anything wrong. If sign-in has a setup problem, the login screen and the server log now say what's missing.

| Symptom | Fix |
|---|---|
| `ENOTFOUND missing-DATABASE_URL` / "server has no DATABASE_URL" | Create `.env.local` next to `package.json` (not `.env.local.txt`), add `DATABASE_URL=…`, then **restart** `npm run dev` |
| `password authentication failed` | Wrong DB password, or symbols not URL-encoded (`@` → `%40`, `#` → `%23`) |
| `Tenant or user not found` or `(ENOTFOUND) tenant/user postgres.… not found` | The pooler host doesn't match your project (hosts differ: `aws-0-…` vs `aws-1-…`, and the region). Don't retype it: copy the **whole** Transaction pooler string from Supabase → Connect |
| Doctor says "v2.3 update isn't applied" | Run `npm run db:setup` |
| `relation "app_users" does not exist` | Run `npm run db:setup` |
| `AUTH_SECRET must be set in production` | Add `AUTH_SECRET=…` to `.env.local` (needed for `npm start`) |

## How the AI works (Gemini)

The client in `src/server/ai/gemini.ts` uses Gemini's REST API, with no SDK. Everything the AI writes goes through the same validator as hand-made content (`src/lib/validation.ts`) before anyone sees it.

**Daily Aptitude, every class, every day**
- Q1 Foundation: previous-class maths. Q2 Logical reasoning. Q3 Analytical reasoning. Q4 Quantitative aptitude. Q5 Applied aptitude.
- The set also includes a short lesson paragraph and a worked example.
- Rules enforced:
  - Q1 must come from Class N−1;
  - Q2 and Q3 test reasoning, not memorised formulas;
  - Q4 and Q5 are competitive-style but suited to the age;
  - four distinct options, one correct answer, a short explanation and topic tags on every question;
  - subtopics rotate daily, and the validator rejects a repeat from yesterday.
- If the AI breaks a rule it gets one corrected retry. If that also fails, or there is no key, the **built-in rule-based generator** (`src/lib/aptitude-templates.ts`) produces a valid set.

**Daily Current Affairs, every class, every day**
- Two calls: first a Google-Search-grounded call to find a recent, child-appropriate story with sources, then a second call that writes a 110–170-word lesson for that class and 5 questions using only those facts.
- With no key, or no verifiable sources, that day's Current Affairs is marked unavailable. **News is never invented.**

**Teacher question bank**
- The teacher picks a topic, a number of questions and a difficulty, and gets draft questions. Drafts must be reviewed before saving.
- Drafts that fail the checks are dropped. The bank stops at 30 questions per class subject.

**Admin view.** For every class and date, the admin sees each set's status, source (Gemini, rule-based or reviewed content), validation notes and search sources, with Regenerate (creates a new version).

## Security model
- Passwords are hashed with scrypt. Sessions are signed httpOnly cookies that hold only the user's ID, and the user is re-loaded from the database on every request, so turning a user off or changing a teacher's access takes effect immediately. Sign-in attempts are throttled.
- Every admin and teacher action re-checks the role and school on the server. Teachers are also checked against their assigned class + subject. Students only receive quiz sets for their own class (and school, for teacher quizzes), and answer keys never reach the browser before grading.
- Supabase Row Level Security is switched on with no policies, so the public Supabase API keys can't read these tables. Only the server's database connection can.

## Tests
```bash
npm test                                   # 45 unit tests (rules, generator over 7 classes x 120 days, auth, rewards, analysis, characters)
node scripts/mock-gemini.mjs 4010          # stand-in for Gemini during tests
GEMINI_API_KEY=test GEMINI_BASE_URL=http://localhost:4010 npm start -- -p 3100
npm run db:reset && python3 scripts/e2e-staff.py    # admin → teacher → student, 11 checks
npm run db:reset && python3 scripts/e2e.py          # student Step 1, 17 checks
npm run db:reset && python3 scripts/e2e-home.py     # Home companion flow, 15 checks
npm run db:reset && python3 scripts/e2e-characters.py  # v2.3 avatars, change-once, leaderboard, banners, tiers: 16 checks
python3 scripts/e2e-nokey.py                        # behaviour without a Gemini key
```

## Not built yet
- Changing your own password, and a forced change after a reset.
- Bulk student import (CSV).
- Teacher views of class results. Scores are now recorded on the server (for the leaderboard), but each answer and its review state still live on the device.
- Marks entry for school results (results are still sample data).
- Parent accounts.

---

## Earlier notes (v1)

A mobile-first study app for school students, built with Next.js 16 (App Router), React 19 and TypeScript. It can be installed to a phone's home screen as an app (PWA). Desktop widths also work.

```bash
npm install
npm run dev                      # http://localhost:3000
npm test                         # 26 unit tests
npm run build && npm start -- -p 3100
python3 scripts/e2e.py http://localhost:3100   # 17 end-to-end checks (Playwright + Chrome)
```

To try it on a phone on the same Wi-Fi, run `npm start -- -H 0.0.0.0` and open `http://<computer-ip>:3000`. Then use *Install app* (Android) or *Add to Home Screen* (iPhone).

## Demo accounts (sample data)

| Account | School code | Student ID | Password | Home shows |
|---|---|---|---|---|
| New student (Aarav) | `LIV-DEMO` | `S8A-001` | `learn123` | Picks a boy avatar + pet, then the tour, "earn your first badge" list, three quiz rows with Start |
| Returning student (Diya) | `LIV-DEMO` | `S8A-002` | `learn123` | 4 badges and 4 charms, Hoodie & Scrunchie avatar with the Owl, link to today's quizzes |

The login screen labels these accounts and has *Fill* buttons. Events, results, exam dates, notices and classmates' leaderboard aliases are sample data, labelled as such in the app.

## v1.1: Home companion card

- **One card with two areas.**
  - Scene: the chosen avatar and pet PNGs together.
  - Text: greeting, today's completion, one message from the pet, and one primary button.
  - A compact row shows earned badges (each opens its details) and the equipped charm (opens Profile → wardrobe).
  - The quote and vertical dividers are gone.
- **The primary button and pet follow real state** (`homeAction` in `src/lib/analysis.ts`):
  - a saved draft shows **Resume ⟨activity⟩** and reopens it;
  - otherwise **Start ⟨activity⟩**;
  - when all three are done, **Review today's results** opens the latest result.
  - Tapping the pet hops once (CSS transform inside a fixed, reserved box) and takes the same shortcut.
- **Quiz review:**
  - before submission, only a neutral "Saved · n/5" cue;
  - on review, each answer has *Review answer*: written feedback plus the explanation, one hop for a correct answer and one tilt for a missed one.
- **Rewards:** each newly earned charm is celebrated once, also after an interrupted refresh (Home shows any unseen celebration). Reopening a result never replays it.
- **Accessibility and settings:** keyboard operable, labelled buttons, reduced motion and the hide-pet preference are respected. Animations are silent.
- **Tests:** `scripts/e2e-home.py` runs the full sequence (Home → tap owl → start → leave → resume → submit → review → Home).

## Step 1: what's built

**Login and entry**
- `/` sends a signed-out student to School Login and a student with a valid session straight to Home.
- The form has School code, Student ID and Password (with a Show option), and Sign in with a loading state.
- Wrong details show an inline error, clear the password and let the student retry.
- The session is a signed, httpOnly cookie (`src/lib/auth.ts`, 30 days). Every tab and the grading API check it on the server. Profile has Sign out.

**Header**
- Left: the profile button. It shows the student's photo if they've added one in Profile; otherwise a blank outline icon. Tapping it opens Profile. The photo is separate from the illustrated avatar.
- Centre: the page title.
- Right: a notification bell with an unread count. It opens notices (announcements, an exam date change, results). Opening a notice shows its detail, marks it read, and links on to the related calendar, results or event.

**Home, top to bottom**
1. **Companion card.** The chosen avatar on the left and the chosen pet on the right (with its equipped charm), on a soft lavender card. Between them:
   - with awards: recent badges, the pet's charms, and a "Today's quizzes" link;
   - without awards: "Earn your first badge" with today's three quizzes;
   - in both cases, a quote of the day.

   The avatar rises in once and the pet hops in once; both are skipped under reduced motion. Below 360 px wide, the middle panel moves under the characters so nothing gets squeezed or covered.
2. **Today's quizzes**, shown only when there are no awards: Current Affairs, Aptitude and NCERT Revision, one per row, each with its real state and a Start, Resume or Review button.
3. **Leaderboard | Analysis** tabs inside Home.
   - Leaderboard: a weekly class ranking by quiz stars, with classmates shown by alias. The student's own row is highlighted. There are no photos or exam marks, and there's an empty state before rankings exist.
   - Analysis: daily completion, weekly accuracy, strong topics, topics to practise and one next action, all from submitted attempts. A new student sees an empty state.
4. **Upcoming school events:** an illustrated banner, title, date and time, venue, and View details.
5. **Latest results:** View results renders the signed-in student's own marks on the server (`/updates/results/[id]`).
6. **Exam calendar:** upcoming exams in date order with subject, date, time (or "to be announced") and date-change notes. View calendar opens the full list.

Home scrolls normally, and the bottom padding leaves the last exam-calendar control clear of the fixed bottom nav. The four tabs stay Home, Learn, Subjects and Profile.

**Characters**
- Cropped from your sheets into `public/characters/`: `avatar-01.png` … `avatar-08.png` (reading order) and `pet-gecko`, `pet-owl`, `pet-red-panda`, `pet-bunny` and `pet-turtle` (`.png`).
- Each figure was cut out using its own transparent outline, so whole silhouettes are kept with their transparency. The earlier `student-wave.png` stays available as "Waving Student", the default avatar.
- Profile has an avatar picker and a pet picker with thumbnails and neutral names. The choices are saved in the student's preferences and survive a refresh.
- The same avatar and pet appear on Home, in the tour and on the rewards screen.
- In quizzes, only the small pet appears, beside the progress bar. It stays still while answering, hops when correct answers are revealed, and tilts gently when the student opens an explanation for a mistake. Reduced motion is respected.

**Badges and charms** (`src/lib/rewards.ts`) are earned after a set is submitted and reviewed:
- Aptitude Explorer (Star charm)
- News Reader (Book charm)
- Chapter Reviser (Leaf charm)
- Perfect Five (Sun charm)

Students can equip charms in Profile's pet wardrobe.

## What's demo-only
- The roster and passwords are in `src/content/school/roster.ts`. Set `AUTH_SECRET` in any real deployment.
- Quiz attempts, progress, rewards, preferences and the profile photo are stored on the device, in separate storage for each student.
- School data in `src/content/school/` is sample data, filtered by the student's school and class.

## Next phase (not built yet)
- Real school sign-in with hashed passwords, rate limiting and teacher password reset.
- A server-side datastore for attempts, rewards and leaderboard points (unique per student, quiz and version).
- Teacher and admin publishing of events, results and exam dates.
- Push notifications.
- Offline support.
