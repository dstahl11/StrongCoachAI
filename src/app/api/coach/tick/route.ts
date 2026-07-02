import { NextResponse } from "next/server";
import { runDailyTick } from "@/lib/coach/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** Daily coach heartbeat for EXTERNAL schedulers (system cron, uptime pinger).
 *  The in-process scheduler (instrumentation.ts) calls runDailyTick directly.
 *  Fails closed: requires CRON_SECRET to be configured AND presented. */
export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      {
        error:
          "CRON_SECRET is not configured. Set it in the environment and send it as 'Authorization: Bearer <secret>' or 'x-cron-secret: <secret>'.",
      },
      { status: 503 },
    );
  }
  const auth = req.headers.get("authorization");
  const headerSecret = req.headers.get("x-cron-secret");
  const ok = auth === `Bearer ${secret}` || headerSecret === secret;
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const force = url.searchParams.get("force") === "1";
  try {
    const report = await runDailyTick({ force });
    return NextResponse.json({ ok: true, report });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : "tick failed" },
      { status: 500 },
    );
  }
}
