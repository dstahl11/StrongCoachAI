# StrongCoach — Improvement Handoff

You are picking up **StrongCoach**, a self-hosted strength-training web app with an
AI coach. It works today. Your job is to make it *excellent* — across aesthetics,
reliability, and operability — and to find and fix the things I don't yet know to
ask about. Treat this as "make this the best version of itself," not "implement a
fixed spec."

---

## What it is

A responsive Next.js web app where a user plans and logs lifts set-by-set, tracks
PRs / estimated-1RM / tonnage / consistency, and trains alongside an AI coach
("Hank") that knows their history, respects injuries and weight caps, programs
Starting-Strength sessions, honors travel blackout days, and emails a morning
digest + missed-workout reminders. It's **multi-user with an admin area** and
**per-user coaches** (each cloned from a shared Hank template).

Deploy target is a **Docker container with a Postgres container alongside it** —
NOT Vercel, NOT Neon. Self-hosted is a first-class requirement.

## Stack

- **Next.js 16** (App Router, React 19, Server Components + Server Actions,
  `middleware.ts` on the edge runtime, `instrumentation.ts` for the cron boot),
  TypeScript 5, Tailwind CSS v4.
- **Drizzle ORM** on **Postgres** via the standard `node-postgres` (`pg`) driver —
  runs against any Postgres. Schema in `src/db/schema.ts`; push workflow
  (`npm run db:push`), no committed migration files.
- **Claude via Portkey** gateway for the coach. **Resend** for email.
  **node-cron** for the daily tick. **bcryptjs** + DB sessions for auth.
- Recharts, lucide-react, date-fns, react-markdown.

## Architecture

Server Components fetch through `src/lib/queries.ts`; mutations are Server Actions
in `src/app/actions.ts` and `src/app/coach/actions.ts`; interactive bits (logging,
charts, chat, modals) are Client Components. Auth lives in `src/lib/auth/*`
(`getCurrentUser` cached per request, `requireUser`, `requireAdmin`). The coach
lives in `src/lib/coach/*` (client, context, tools, chat, program, reminders,
email, blackouts, template). Everything is scoped by `userId`; exercises are a
shared global catalog. Admin area at `/admin`.

---

## ⚠️ Non-obvious constraints — read before writing code

1. **This is not the Next.js in your training data.** The repo pins a version with
   breaking changes to APIs, conventions, and file structure. **Read the relevant
   guide in `node_modules/next/dist/docs/` before writing Next-specific code**, and
   heed deprecation notices. (This is also stated in `AGENTS.md`.)
2. **Node ≥ 20.9 required** (system default may be 18). Use `nvm use` (`.nvmrc`
   pins 22.14.0) or `export PATH="$HOME/.nvm/versions/node/v22.14.0/bin:$PATH"`.
3. **Portkey model format:** the org blocks inline providers, so models must be
   addressed as `@<PORTKEY_INTEGRATION>/<model>` (e.g.
   `@david-stahl/claude-sonnet-4-6`). Do **not** pass a virtual key or inline
   `anthropic` provider — that returns "keys are not valid: anthropic".
4. **Run scripts with `tsx --env-file=.env.local`** (or the provided npm scripts).
   ESM hoisting means a plain `dotenv.config()` runs too late for modules that
   import the db client at top level — hence `--env-file`.
5. **"Today":** `todayISO()` in `src/lib/dates.ts` returns the real date, but
   `TODAY_OVERRIDE` can pin it. The seeded demo history is dated around mid-2026,
   so with a real clock the demo data will look "in the past" — keep that in mind
   when judging the calendar/dashboard.
6. **DB internal names are still `stronglog`** (db name, user, container
   `stronglog-db`). Don't rename them — it would orphan the volume/data. The app's
   brand name is StrongCoach.
7. **Secrets:** `.env.local` and any creds are gitignored and must stay out of
   commits. Grep before committing. Repo is on GitHub at
   `github.com/dstahl11/StrongCoachAI`.
8. **Push workflow, not migrations:** schema changes go through `db:push`. Adding a
   unique/NOT-NULL constraint to a populated table can trip drizzle-kit's
   interactive prompt in a non-TTY — plan for that.

---

## Priorities (in order)

### 1. Aesthetics & UX polish — make it genuinely beautiful
Go through every screen (login, calendar month + list, day/logging view, exercise
library + detail, dashboard/charts, coach chat, coach settings, admin users, admin
per-user coach editor) and raise the visual and interaction quality:
- Consistent spacing, typography scale, color system, and component styling; a
  coherent design language rather than screen-by-screen drift.
- Real **loading / empty / error states** everywhere (skeletons, empty-calendar and
  empty-dashboard states, form validation feedback, plus optimistic UI where it helps).
- **Mobile-first responsiveness** — this is used on a phone at the gym. Tap targets,
  the set-logging flow, and the calendar must feel great one-handed.
- Delight in the coach chat: message states, streaming if feasible, markdown
  rendering, "coach is thinking," clearly-rendered tool actions ("scheduled
  Wed/Fri," "noted: back spasm").
- Dark mode if it's low-cost and fits.
Show before/after screenshots of the screens you change.

### 2. Admin & coach features — make them work great and feel trustworthy
- **Admin area:** audit user CRUD (create / role / reset password / delete) for
  correctness, guard rails (can't delete last admin, can't self-delete), clear
  confirmations, and good feedback. Consider: resend/rotate a temp password,
  show per-user coach status, last-login, workout counts, and a way to log in "as"
  or at least inspect a user's data safely.
- **Per-user coaches:** the admin coach editor (`/admin/users/[id]`) and the user's
  own coach settings should be robust — persona, model, program config (days, caps,
  excluded lifts), memories, blackout days, digest/reminder toggles.
- **Self-service:** let a regular user change their own password and edit their own
  coach/notification settings.
- (Notification delivery — email + ntfy + the daily tick — is its own priority
  below; see §3.)

### 3. Notifications & scheduling — the digest and reminders must actually go out
This is currently the weakest link and a top priority. Today a `node-cron` "daily
tick" is supposed to fire the morning digest and missed-workout reminders, but it
needs to be made **reliable, observable, and channel-agnostic**.

- **Scheduling that survives Docker:** the tick must fire dependably in the
  deployed container — across restarts, without duplicate sends, and at each user's
  configured local send time (mind timezones). An in-process `node-cron` can miss
  fires if the container sleeps/restarts; evaluate that vs. a system cron / external
  scheduler hitting the existing `CRON_SECRET`-protected `/api/coach/tick` endpoint,
  and pick the most robust option for a single self-hosted container. Persist
  last-sent state so a restart doesn't re-send or skip. Add a manual "run tick now"
  admin trigger and a log/record of what was sent.
- **Pluggable notification channels — not just email.** Refactor delivery behind a
  small **notifier interface** (`send(user, message)`) with multiple backends the
  user can enable per-user:
  - **Email** via Resend (already present).
  - **ntfy** (self-hosted or ntfy.sh) — publish to a per-user topic; support a
    custom server URL, topic, optional auth token, priority, and tags/emoji. This
    is explicitly wanted.
  - Design the interface so **Pushover, Telegram, Discord/Slack webhooks, or a
    generic webhook** can be added later with minimal work — even if you only fully
    implement email + ntfy now, leave clean seams.
- **Configuration & UX:** per-user channel settings in coach/notification settings
  (enable/disable each channel, ntfy topic/server, quiet hours), a **"send test
  notification" button per channel** that surfaces success/failure clearly, and
  graceful dormancy when a channel isn't configured (no crashes).
- **Content:** the digest (today's programmed session, recent progress, coach note)
  and the missed-workout reminder should render well in each channel's format
  (rich-ish email, concise text for ntfy).

### 4. Effortless Docker setup — one command to a running app
Right now setup is several manual steps (docker compose up, copy env, db:push,
db:seed, create-admin, dev). Make first-run **turnkey**:
- A single documented path (a `Makefile`, a `./setup.sh`, or a top-level
  `docker compose up` that brings up **both** Postgres and the app) that goes from
  clean checkout to a login page with an admin account created.
- A production-style **multi-stage Dockerfile** for the Next app + a compose file
  wiring app ↔ db, healthchecks, and volume persistence.
- **Automatic, idempotent schema apply + optional seed on boot** (via
  `instrumentation.ts` or an entrypoint) so a fresh container just works.
- **Env handling:** a clear `.env.example`, sane defaults, and startup validation
  that prints a friendly message for missing/optional keys (Portkey, Resend, ntfy)
  rather than failing obscurely. Document exactly which env vars are required vs
  optional, including the notification-channel and `CRON_SECRET` settings.
- Update the README's "Getting started" to match the new one-command flow.

### 5. Find what I don't know to ask for
I explicitly want you to surface improvements I haven't thought of. Look for:
- Correctness bugs (date-range filters, timezone handling, 1RM/tonnage math,
  cross-user data leakage — verify isolation holds).
- Security (auth/session hardening, rate limiting on login, cookie flags, admin
  authz on every action and API route, secret handling).
- Performance (query N+1s, big-list rendering, the CSV import path).
- Reliability (error boundaries, coach/LLM failure handling, email failure
  handling, cron resilience across restarts).
- Accessibility, tests, and a basic CI check.
Propose a prioritized list before doing large/risky work.

---

## How to work

- **Explore first.** Read `AGENTS.md`, `src/db/schema.ts`, `src/lib/queries.ts`,
  `src/lib/auth/*`, `src/lib/coach/*`, `src/app/**`, and `src/components/**` before
  changing anything. Understand the `userId` scoping pattern and match it.
- **Match the existing code style** — naming, Tailwind conventions, Server
  Component vs Client Component boundaries.
- **Verify as you go:** `npm run build` (build + typecheck) must pass. Run the app
  and check your changes in a browser (Playwright is available). For anything
  touching data isolation, prove a second user can't see the first user's data.
- **Small, reviewable commits** with clear messages. Don't commit secrets. Branch
  rather than committing straight to main for anything substantial.
- **When you hit a genuine fork** (a product decision, a destructive migration, a
  design direction I'd have an opinion on), pause and ask — but use sensible
  defaults for the countless small choices and keep moving.
- **Report honestly.** If something is half-done, flaky, or unverified, say so.

## Definition of done
The app looks polished and consistent on mobile and desktop; admin + per-user coach
features work and are verifiable; the daily tick reliably delivers the digest and
missed-workout reminders in the Docker deployment, over **both email and ntfy**,
with a working per-channel "send test" button and no duplicate sends across
restarts; a fresh machine goes from `git clone` to a working login with an admin
account via essentially one command; the README reflects it; `npm run build`
passes; and you've handed me a prioritized list of the deeper issues you found with
the ones you fixed marked off.
