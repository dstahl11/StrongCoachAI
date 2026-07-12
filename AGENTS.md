<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# StrongCoach — project notes

- **Node ≥ 20.9 required** (system default may be 18). Use `nvm use` (`.nvmrc` pins 22.14.0)
  or prefix: `export PATH="$HOME/.nvm/versions/node/v22.14.0/bin:$PATH"`.
- **DB:** Postgres via Drizzle + standard `node-postgres` (`pg`) driver, so it runs against
  any Postgres. Local dev uses just the db service (`docker compose up -d db`). The full
  self-hosted stack (db + init + app) is `docker compose up -d` — the `init` service pushes
  the schema and bootstraps an admin. Connection string in `.env.local` (gitignored),
  template in `.env.example`. Target deployment is a Docker container (NOT Vercel/Neon).
  Don't rename the `stronglog` db/user/container — it would orphan the data volume.
  - `npm run db:push` — sync schema (`src/db/schema.ts`)
  - `npm run db:seed` — wipe + reseed; uses `--env-file=.env.local` because the seed
    imports the db client (ESM hoisting means `dotenv` config runs too late otherwise).
- **"Today"** is the real date (`todayISO()` in `src/lib/dates.ts`); set `TODAY_OVERRIDE`
  (e.g. `2026-06-27`) to pin it to the seeded demo history. Pages use
  `dynamic = "force-dynamic"` since data is per-request.
- **Architecture:** Server Components fetch via `src/lib/queries.ts`; mutations are Server
  Actions in `src/app/actions.ts`; interactive bits (logging, charts, modal) are Client
  Components. PRs / e1RM / tonnage / charts are all derived from `logged_sets`. Everything
  is scoped by `userId` — new queries/actions must match that pattern.
- **Notifications:** pluggable channels live in `src/lib/notify/` (email + ntfy); the daily
  tick (`src/lib/coach/reminders.ts`) runs via node-cron every 15 min with catch-up + per-
  channel dedupe persisted in `coach_events`. `POST /api/coach/tick` requires `CRON_SECRET`.
- **Theme:** semantic color tokens in `src/app/globals.css` (`canvas/card/ink/muted/line/
  brand/good/bad/warn`) with automatic dark mode — use tokens, never raw hexes/ambers.
- **Design context:** strategy in `PRODUCT.md` (register, users, principles, anti-references),
  visual system in `DESIGN.md` (tokens, named rules, do's/don'ts). Read both before UI work.
