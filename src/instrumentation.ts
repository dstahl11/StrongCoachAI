/**
 * Starts the coach's heartbeat (node-cron) inside the long-lived Node server.
 * Fires every 15 minutes; `runDailyTick` uses catch-up semantics (a user fires
 * once their local hour reaches their digest hour and today's sends aren't
 * done), so missed fires from restarts/sleep are recovered on the next tick.
 * A catch-up run also fires shortly after boot.
 *
 * Enabled in production (or in dev with COACH_CRON=1). Set COACH_CRON=0 to
 * disable the in-process scheduler entirely — e.g. when an external cron hits
 * POST /api/coach/tick instead.
 */
let started = false;

/** Friendly startup report: what's configured, what's dormant, what's wrong. */
function printEnvSummary() {
  const lines: string[] = [];
  if (!process.env.DATABASE_URL) {
    lines.push("✗ DATABASE_URL is MISSING — the app cannot reach Postgres.");
  } else {
    lines.push("✓ database configured");
  }
  if (process.env.PORTKEY_API_KEY) {
    lines.push("✓ AI coach configured (Portkey)");
  } else {
    lines.push("· AI coach dormant — set PORTKEY_API_KEY to enable chat + personalized notifications");
  }
  if (process.env.RESEND_API_KEY) {
    lines.push(
      process.env.COACH_FROM_EMAIL
        ? "✓ email notifications configured (Resend)"
        : "✓ email configured (Resend) — set COACH_FROM_EMAIL to send from your own domain",
    );
  } else {
    lines.push("· email channel dormant — set RESEND_API_KEY to enable");
  }
  lines.push("· ntfy channel is per-user (Settings → Notifications); NTFY_SERVER overrides the default server");
  if (process.env.NODE_ENV === "production" && !process.env.CRON_SECRET) {
    lines.push("⚠ CRON_SECRET is unset — POST /api/coach/tick stays disabled (the in-process scheduler still runs)");
  }
  console.log(`[strongcoach] startup:\n  ${lines.join("\n  ")}`);
}

export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (started) return;
  printEnvSummary();
  if (process.env.COACH_CRON === "0") {
    console.log("[coach] in-process scheduler disabled (COACH_CRON=0)");
    return;
  }
  const enabled =
    process.env.NODE_ENV === "production" || process.env.COACH_CRON === "1";
  if (!enabled) return;
  started = true;

  const cron = (await import("node-cron")).default;
  const { runDailyTick } = await import("@/lib/coach/reminders");

  const tick = async (label: string) => {
    try {
      const report = await runDailyTick();
      if (report.users) console.log(`[coach] ${label}:`, JSON.stringify(report));
    } catch (e) {
      console.error(`[coach] ${label} error`, e);
    }
  };

  // every 15 min; per-user catch-up + dedupe make frequent fires safe
  cron.schedule("*/15 * * * *", () => tick("tick"));

  // catch up shortly after boot (covers restarts across a send window)
  setTimeout(() => tick("boot catch-up"), 15_000);

  console.log("[coach] scheduler started (every 15 min + boot catch-up)");
}
