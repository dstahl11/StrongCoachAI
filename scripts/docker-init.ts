/**
 * One-shot container init: wait for Postgres, apply the schema, make sure an
 * admin account exists, and (optionally) load the demo seed. Idempotent — the
 * compose `init` service runs it on every `docker compose up` and it's a
 * no-op when there's nothing to do.
 *
 *   env: DATABASE_URL   (required)
 *        ADMIN_EMAIL / ADMIN_PASSWORD  (optional; used only when no admin exists.
 *          If unset, a first admin is created as admin@strongcoach.local with a
 *          generated password PRINTED ONCE in this service's logs.)
 *        SEED_DEMO=1    (optional; loads the demo history into an empty database)
 */
import { execSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { Pool } from "pg";
import bcrypt from "bcryptjs";

const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) {
  console.error("✗ DATABASE_URL is not set — cannot initialize.");
  process.exit(1);
}

function generatedPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(14), (b) => alphabet[b % alphabet.length]).join("");
}

async function waitForDb(pool: Pool, attempts = 30): Promise<void> {
  for (let i = 1; i <= attempts; i++) {
    try {
      await pool.query("select 1");
      return;
    } catch {
      console.log(`… waiting for Postgres (${i}/${attempts})`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
  throw new Error("Postgres never became reachable.");
}

async function main() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  await waitForDb(pool);
  console.log("✓ Postgres is up");

  // 1. schema — drizzle-kit push is idempotent; --force answers the
  //    non-interactive prompt drizzle-kit would otherwise hang on.
  console.log("→ applying schema (drizzle-kit push)");
  execSync("npx drizzle-kit push --force", { stdio: "inherit" });
  console.log("✓ schema in sync");

  // 2. demo seed — only into an empty exercise catalog, and only when asked.
  if (process.env.SEED_DEMO === "1") {
    const { rows } = await pool.query("select count(*)::int as n from exercises");
    if (rows[0].n === 0) {
      console.log("→ loading demo seed (SEED_DEMO=1)");
      execSync("npx tsx src/db/seed.ts", { stdio: "inherit" });
      console.log("✓ demo data loaded (history is anchored to 2026-06-27 — set TODAY_OVERRIDE to match)");
    } else {
      console.log("· demo seed skipped — database already has data");
    }
  }

  // 3. admin — create one if none exists, and adopt any unowned demo rows.
  const admins = await pool.query("select id from users where role = 'admin' limit 1");
  if (admins.rows.length === 0) {
    const email = (process.env.ADMIN_EMAIL || "admin@strongcoach.local").toLowerCase();
    const provided = process.env.ADMIN_PASSWORD;
    const password = provided || generatedPassword();
    const hash = await bcrypt.hash(password, 10);
    const {
      rows: [admin],
    } = await pool.query(
      `insert into users (email, password_hash, name, role, must_change_password)
       values ($1, $2, 'Admin', 'admin', true)
       on conflict (email) do update set role = 'admin'
       returning id`,
      [email, hash],
    );
    for (const table of [
      "workouts",
      "coach_profile",
      "coach_memories",
      "chat_messages",
      "blackout_days",
      "coach_events",
    ]) {
      await pool.query(`update ${table} set user_id = $1 where user_id is null`, [admin.id]);
    }
    console.log("──────────────────────────────────────────────────");
    console.log(`✓ admin account created: ${email}`);
    if (!provided) console.log(`  temporary password:    ${password}`);
    console.log("  (you'll be asked to change it at first sign-in)");
    console.log("──────────────────────────────────────────────────");
  } else {
    console.log("· admin exists — skipping bootstrap");
  }

  await pool.end();
  console.log("✓ init complete");
}

main().catch((e) => {
  console.error("✗ init failed:", e);
  process.exit(1);
});
