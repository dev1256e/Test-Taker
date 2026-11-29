# Test Taker

An online test platform for a private tutor. The tutor builds tests (MCQ + LeetCode-style coding questions), splits them into timed sections, assigns them to students, and grades the coding answers. MCQs are scored automatically.

- **Tutor (admin):** the account whose email equals `TUTOR_EMAIL` (devasati256@gmail.com)
- **Students:** everyone else who creates an account

Stack: Next.js 16 (App Router) · Auth.js v5 (email + password) · Neon Postgres + Drizzle ORM · Tailwind CSS 4 · Monaco editor. Deployed on Vercel.

Theme: Forest `#1E3B2F` · Sage `#7F8C6A` · Sand `#C8B48A` · Cream `#F5F0E6` (see `src/app/globals.css`). Logo: `public/logo.png`, favicon `src/app/icon.png`.

---

## 1. Setup (local)

### a) Environment variables
`.env.local` needs three values (see `.env.example`):

```
DATABASE_URL=postgresql://...neon.tech/neondb?sslmode=require&channel_binding=require
AUTH_SECRET=...            # any long random string (npx auth secret)
TUTOR_EMAIL=devasati256@gmail.com
```

> 🔐 **Rotate the Neon password.** It was shared in plain text while planning. In the Neon console → *Roles* → reset `neondb_owner`, then update `DATABASE_URL` here and on Vercel.

### b) Install, create tables, run
```bash
npm install
npm run db:migrate      # applies drizzle/*.sql to Neon (already done once)
npm run dev             # http://localhost:3000
npm test                # unit tests (scoring, timing, passwords)
```

### c) Create the tutor account first
Open the site → **Create an account** → sign up with **devasati256@gmail.com**. That account automatically becomes the tutor.
Do this **before** you share the link with students. The tutor email can only be registered once.

(Alternative from the terminal: `npm run set-password -- devasati256@gmail.com` creates the tutor account if it doesn't exist.)

---

## 2. Deploy to Vercel
1. Push this folder to a **private** GitHub repository.
2. On <https://vercel.com/new> import it (framework: Next.js, defaults are fine).
3. **Settings → Environment Variables**: add `DATABASE_URL`, `AUTH_SECRET`, `TUTOR_EMAIL`.
4. Deploy. Nothing else needs configuring. There's no Google or email service to set up. `vercel.json` pins the server to `iad1` (Washington, D.C.), the same AWS region as the Neon database, so database calls take ~2 ms instead of ~200 ms.
5. Database migrations are run from your computer (`npm run db:migrate`) against the same Neon database.

---

## 3. Accounts & passwords

| Situation | What to do |
|---|---|
| New student | They open the site → **Create an account** (name, email, password). They then appear on **Students** and can be assigned tests. |
| Student forgot password | Tutor → **Students** → **Reset code** next to the student → read/send them the code (e.g. `K7QM-9XDA`). Student → **Forgot your password?** → email + code + new password. |
| Student typed the wrong password 5 times | Their account locks for 15 minutes. The tutor can click **Unlock** on the Students page. |
| Tutor forgot password | On your computer: `npm run set-password -- devasati256@gmail.com` and type a new password. |

Reset codes work **once**, expire after **30 minutes**, and stop working after **5 wrong tries**. Creating a new code cancels the old one. Changing a password signs the account out everywhere else.
Passwords are stored as salted **scrypt** hashes, and reset codes only as SHA-256 hashes.

---

## 4. How tests work

### Tutor
1. **New test** → choose the type (**Mixed**, **MCQ only** or **Coding only**), the schedule (calendar + time picker, duration presets) and the **instructions**: pick a preset (*Standard exam, MCQ quiz, Coding round, Practice*), tick or untick standard points, and add your own note. Points such as the marking scheme and section rules fill in automatically from your questions, and rules that don't apply (e.g. coding rules in an MCQ quiz) are hidden.
2. **Build**: add questions (only the types the test allows). Use **Split into sections** for multi-part tests, each section optionally with a fixed time. A single-section test has no section UI anywhere.
3. **Preview** → **Students** (assign) → **Publish**. Edit type/schedule/instructions any time before the window opens on the **Settings** tab.
4. You don't need to watch. The test opens, times sections, and auto-submits by itself. **Results & grading** works as an optional live monitor.
5. After the test, open each attempt. MCQs are already scored, so give marks + feedback for coding answers.
6. **Publish results** → students see score, correct answers and feedback. **Export CSV** any time.

### Student
1. Sign in → **My tests** (Live / Upcoming / Completed / Missed).
2. Open a live test → instructions → **Start test** (fullscreen).
3. Sections run in order with their own timers and lock when they end. Answers autosave, and a refresh resumes the attempt.
4. Submit (or time runs out → auto-submit). Results appear once the tutor publishes them.

### Rules (enforced on the server)
- Attempt deadline = `min(start + duration, window end)`. Section deadline = `min(section start + section time, attempt deadline)`.
- MCQ: correct = +marks, wrong = −negative marks, blank = 0. Multiple-correct needs the exact set.
- Empty coding answers count as 0 and need no grading.
- Correct answers never reach a student's browser until results are published.
- Proctoring: tab/window switches, fullscreen exits and blocked pastes are counted and time-stamped.

## 5. Security & anti-cheating

**Accounts and data**
- Passwords: salted **scrypt** hashes. Reset codes: SHA-256 hashes, single-use, 30-minute expiry, burned after 5 wrong tries. Plain passwords are never stored or logged.
- Sessions: an **encrypted** cookie (JWE, A256CBC-HS512 with `AUTH_SECRET`), HttpOnly and SameSite. It's checked against the database on every request, so a password reset signs out every other device.
- Brute force: 5 wrong passwords lock an account for 15 minutes. Per-IP limits: 30 logins per 15 minutes, 10 sign-ups per hour, 15 reset attempts per hour.
- IDs are random UUIDs (`/student/attempts/3f6c…`), with no `user1`, `user2` patterns to guess. Every server action checks the role *and* ownership.
- The answer key and later sections' questions are **never sent to the student's browser** during a test.
- Headers: Content-Security-Policy, X-Frame-Options DENY, nosniff, strict Referrer-Policy, HSTS on Vercel, no `X-Powered-By`.
- Transport: Vercel serves only HTTPS (TLS). The database connection is TLS (`sslmode=require`).

**Anti-cheating** (two layers)
| Layer | What | Can a student turn it off? |
|---|---|---|
| Server (authoritative) | Timers, section locking, deadlines, auto-submit, answer acceptance, answer-key secrecy | **No.** It's enforced on the server. |
| Server (detection) | Second tab/device on the same attempt · page going silent (closed/offline/heartbeat blocked) · large block of code appearing faster than typing | **No.** Shown to the tutor as "integrity flags". |
| Browser (deterrence) | Fullscreen required, tab/window switches logged, copy/paste/drag/right-click blocked | A determined student with developer tools can disable these, but blocking them causes server flags. |

**iPad / iPhone:** Safari leaves fullscreen whenever the on-screen keyboard opens, so fullscreen is **not required** on Apple tablets and phones. Switching apps or tabs (the page going hidden) is still recorded, and paste is still blocked. Phones and tablets get a touch-friendly code editor (CodeMirror); laptops keep the Monaco editor.

No website can stop a student using a second phone or another person in the room. The flags and timestamps help the tutor judge.

## Project layout
```
src/
  app/                     routes (login, signup, reset-password, tutor/*, student/*)
  actions/                 server actions (auth, reset-codes, tests, assignments, attempts, grading)
  auth.ts, auth.config.ts  Auth.js credentials login + lockout
  lib/password.ts          scrypt hashing + reset codes (unit-tested)
  lib/timing.ts            deadline maths (unit-tested)
  lib/scoring.ts           MCQ scoring + totals (unit-tested)
  lib/attempt-engine.ts    lazy section progression, auto-submit, scoring
  components/              UI (auth, test-builder, test-player, review, students)
  db/schema.ts             Drizzle schema
drizzle/                   SQL migrations
scripts/set-password.mjs   set any account's password from the terminal
```
