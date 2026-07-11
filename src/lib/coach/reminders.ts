import "server-only";
import { and, asc, desc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  workouts,
  workoutExercises,
  setGroups,
  coachEvents,
  coachProfile,
  type CoachProfile,
} from "@/db/schema";
import { todayISO, zonedTodayISO, zonedHour, fmt, shiftISO } from "@/lib/dates";
import { fmtWeight } from "@/lib/strength";
import { portkey, coachModel, coachConfigured } from "./client";
import { getCoachProfile, getMemories, memoriesToText } from "./context";
import { emailShell } from "./email";
import { getBlackouts, blackoutFor } from "./blackouts";
import { ensureScheduled } from "./program";
import {
  activeChannels,
  channelSettings,
  inQuietHours,
  notifyTarget,
  sendVia,
  type ChannelId,
  type NotifyMessage,
} from "@/lib/notify";

const num = (v: string | number | null) =>
  v === null ? 0 : typeof v === "number" ? v : parseFloat(v);

export { getBlackouts };

/** Give a transient failure a few more hourly-ish chances, then stop. */
const MAX_SEND_ATTEMPTS = 4;

// ---- event log / delivery state (per user, per channel) ----

/** Delivery state for a dedupe key: whether any attempt succeeded and how
 *  many attempts were made. `legacyKeys` lets new per-channel keys honor
 *  events written before channels existed (e.g. plain "digest:<date>"). */
async function deliveryState(
  userId: number,
  key: string,
  legacyKeys: string[] = [],
): Promise<{ sent: boolean; attempts: number }> {
  const keys = [key, ...legacyKeys];
  const rows = await db
    .select({ status: coachEvents.status, dedupeKey: coachEvents.dedupeKey })
    .from(coachEvents)
    .where(and(inArray(coachEvents.dedupeKey, keys), eq(coachEvents.userId, userId)));
  return {
    sent: rows.some((r) => r.status === "sent"),
    attempts: rows.filter((r) => r.dedupeKey === key).length,
  };
}

async function logEvent(e: {
  userId: number;
  type: string;
  status: string;
  channel?: string;
  subject?: string;
  body?: string;
  dedupeKey?: string;
  meta?: unknown;
}) {
  await db.insert(coachEvents).values({
    userId: e.userId,
    type: e.type,
    channel: e.channel ?? "system",
    status: e.status,
    subject: e.subject ?? null,
    body: e.body ?? null,
    dedupeKey: e.dedupeKey ?? null,
    meta: (e.meta as object) ?? null,
  });
}

/** Recent notification/event log for a user (settings + admin views). */
export async function getRecentEvents(userId: number, limit = 15) {
  return db
    .select()
    .from(coachEvents)
    .where(eq(coachEvents.userId, userId))
    .orderBy(desc(coachEvents.createdAt))
    .limit(limit);
}

// ---- workout line helper (workout is already user-owned) ----
async function planLines(workoutId: number): Promise<string[]> {
  const wes = await db.query.workoutExercises.findMany({
    where: eq(workoutExercises.workoutId, workoutId),
    orderBy: asc(workoutExercises.position),
    with: { exercise: true, setGroups: { orderBy: asc(setGroups.position) } },
  });
  return wes
    .filter((w) => !w.skipped)
    .map((w) => {
      const g = w.setGroups[0];
      return g
        ? `${w.exercise.name}: ${g.sets} × ${g.reps} @ ${fmtWeight(num(g.weight))} lb`
        : w.exercise.name;
    });
}

export type Miss = { date: string; lines: string[] };

/** Past planned workouts not completed (and not on a blackout day). */
export async function detectMisses(
  profile: CoachProfile,
  today: string = todayISO(),
): Promise<Miss[]> {
  const userId = profile.userId;
  if (userId == null) return [];
  const ranges = await getBlackouts(userId);
  const rows = await db
    .select({ id: workouts.id, date: workouts.date })
    .from(workouts)
    .where(
      and(
        lt(workouts.date, today),
        ne(workouts.status, "complete"),
        eq(workouts.userId, userId),
      ),
    )
    .orderBy(desc(workouts.date))
    .limit(10);

  const out: Miss[] = [];
  for (const w of rows) {
    if (blackoutFor(w.date, ranges)) continue;
    out.push({ date: w.date, lines: await planLines(w.id) });
  }
  const cutoff = shiftISO(today, -(profile.missedGraceDays + 14));
  return out.filter((m) => m.date >= cutoff);
}

// ---- LLM text (persona-flavored) with template fallback ----
async function personaWrite(
  task: string,
  facts: string,
  model: string,
  userId: number,
): Promise<string | null> {
  if (!coachConfigured()) return null;
  try {
    const profile = await getCoachProfile(userId);
    const memories = await getMemories(userId);
    const sys = `${profile.persona || "You are an encouraging strength coach."}

You are ${profile.name}. Write a SHORT message body (2-4 sentences, warm, in your voice).
Plain text only — no subject line, no greeting headers, no markdown. Reference the facts given.
Remember about the athlete:
${memoriesToText(memories)}`;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const res: any = await portkey().chat.completions.create({
      model,
      max_tokens: 300,
      messages: [
        { role: "system", content: sys },
        { role: "user", content: `${task}\n\nFacts:\n${facts}` },
      ],
    });
    const text = res.choices?.[0]?.message?.content;
    return typeof text === "string" ? text.trim() : null;
  } catch {
    return null;
  }
}

// ---- digest ----
export async function composeDigest(
  profile: CoachProfile,
  today: string = todayISO(),
): Promise<NotifyMessage & { kind: "digest" }> {
  const userId = profile.userId!;
  const ranges = await getBlackouts(userId);
  const away = blackoutFor(today, ranges);

  const todays = await db.query.workouts.findFirst({
    where: and(eq(workouts.date, today), eq(workouts.userId, userId)),
  });
  const lines = todays ? await planLines(todays.id) : [];

  let day: "workout" | "rest" | "away" = "rest";
  let facts = "";
  if (away) {
    day = "away";
    facts = `The athlete is away today (${away.reason ?? "out of town"}). It's a rest/travel day.`;
  } else if (todays && lines.length && todays.status !== "complete") {
    day = "workout";
    facts = `Today's session:\n${lines.join("\n")}`;
  } else if (todays && todays.status === "complete") {
    day = "rest";
    facts = "Today's workout is already done. Nice. Encourage recovery.";
  } else {
    day = "rest";
    facts = "No workout is programmed for today — a rest day.";
  }

  const written = await personaWrite(
    "Write this morning's training digest.",
    facts,
    coachModel(profile.model),
    userId,
  );

  const intro =
    written ??
    (day === "away"
      ? `You're away today (${away?.reason ?? "out of town"}). Rest up — we'll pick it back up when you're home.`
      : day === "workout"
        ? `Good morning. Here's what's on deck today. Warm up well and hit your work sets.`
        : `Good morning. No session programmed today — recover, eat, and be ready for the next one.`);

  const subject =
    day === "workout"
      ? `Today's training — ${fmt.dayShort(today)}`
      : day === "away"
        ? `Rest day (away) — ${fmt.dayShort(today)}`
        : `Rest day — ${fmt.dayShort(today)}`;

  const planHtml =
    day === "workout"
      ? `<div style="margin-top:12px;padding:12px;background:#eff5ff;border-radius:10px">
           <div style="font-weight:600;margin-bottom:6px">Today's session</div>
           ${lines.map((l) => `<div>• ${escapeHtml(l)}</div>`).join("")}
         </div>`
      : "";

  const text =
    day === "workout"
      ? `${intro}\n\nToday's session:\n${lines.map((l) => `• ${l}`).join("\n")}`
      : intro;

  return {
    kind: "digest",
    title: subject,
    text,
    html: emailShell(subject, `<p style="margin:0">${escapeHtml(intro)}</p>${planHtml}`),
    tags: day === "workout" ? ["muscle"] : day === "away" ? ["airplane"] : ["zzz"],
    priority: 3,
  };
}

export async function composeReminder(
  profile: CoachProfile,
  miss: Miss,
): Promise<NotifyMessage & { kind: "reminder" }> {
  const facts = `Missed/incomplete session on ${fmt.dayShort(miss.date)}:\n${
    miss.lines.join("\n") || "(planned training)"
  }`;
  const written = await personaWrite(
    "Write a short accountability nudge about this missed session — firm but encouraging, and invite them to get it in or reschedule.",
    facts,
    coachModel(profile.model),
    profile.userId!,
  );
  const intro =
    written ??
    `Looks like ${fmt.dayShort(miss.date)} got away from you. No guilt — just get the next one in. Want me to reschedule it?`;
  const planHtml = miss.lines.length
    ? `<div style="margin-top:12px;padding:12px;background:#fef2f2;border-radius:10px">
         ${miss.lines.map((l) => `<div>• ${escapeHtml(l)}</div>`).join("")}
       </div>`
    : "";
  const subject = `You missed ${fmt.dayShort(miss.date)} — let's get back on track`;
  const text = miss.lines.length
    ? `${intro}\n\nThe plan was:\n${miss.lines.map((l) => `• ${l}`).join("\n")}`
    : intro;
  return {
    kind: "reminder",
    title: subject,
    text,
    html: emailShell(subject, `<p style="margin:0">${escapeHtml(intro)}</p>${planHtml}`),
    tags: ["warning"],
    priority: 4,
  };
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br/>");
}

export type TickReport = {
  ranAt: string;
  userId: number;
  digest: "sent" | "partial" | "skipped" | "failed" | "disabled" | "no-channel";
  reminders: { sent: number; skipped: number; failed: number };
  notes: string[];
};

/** Deliver one message over every active channel, with per-channel dedupe and
 *  a bounded retry budget. Returns per-channel outcomes. */
async function deliver(
  profile: CoachProfile,
  msg: NotifyMessage,
  opts: {
    type: "digest" | "reminder";
    dedupeBase: string; // e.g. "digest:2026-07-02" or "miss:2026-06-30"
    force: boolean;
  },
): Promise<{ sent: number; skipped: number; failed: number; notes: string[] }> {
  const userId = profile.userId!;
  const target = await notifyTarget(profile);
  const channels = activeChannels(profile, target);
  const out = { sent: 0, skipped: 0, failed: 0, notes: [] as string[] };

  if (channels.length === 0) {
    out.notes.push("No notification channel is enabled and configured.");
    return out;
  }

  for (const ch of channels) {
    const key = `${opts.dedupeBase}:${ch.id}`;
    if (!opts.force) {
      const state = await deliveryState(userId, key, [opts.dedupeBase]);
      if (state.sent) {
        out.skipped++;
        continue;
      }
      if (state.attempts >= MAX_SEND_ATTEMPTS) {
        out.skipped++;
        out.notes.push(`${ch.label}: gave up after ${state.attempts} attempts (${opts.dedupeBase}).`);
        continue;
      }
    }
    const r = await ch.send(msg);
    await logEvent({
      userId,
      type: opts.type,
      channel: ch.id,
      status: r.ok ? "sent" : "failed",
      subject: msg.title,
      dedupeKey: opts.force ? `${key}:force:${Date.now()}` : key,
      meta: { error: r.error },
    });
    if (r.ok) out.sent++;
    else {
      out.failed++;
      out.notes.push(`${ch.label} failed: ${r.error}`);
    }
  }
  return out;
}

/** Run the daily pipeline for ONE user (digest + miss reminders + autoscheduling). */
export async function runUserTick(
  profile: CoachProfile,
  opts: { force?: boolean; today?: string } = {},
): Promise<TickReport> {
  const userId = profile.userId!;
  const force = Boolean(opts.force);
  const today = opts.today ?? zonedTodayISO(profile.timezone);
  const report: TickReport = {
    ranAt: new Date().toISOString(),
    userId,
    digest: "skipped",
    reminders: { sent: 0, skipped: 0, failed: 0 },
    notes: [],
  };

  // autonomous programming
  let programmed = 0;
  if (profile.autonomousProgramming) {
    try {
      const created = await ensureScheduled(profile, 14);
      programmed = created.length;
      if (created.length) {
        report.notes.push(`Programmed ${created.length} upcoming session(s).`);
        await logEvent({
          userId,
          type: "program_update",
          status: "sent",
          subject: "auto-scheduled sessions",
          meta: { created: created.map((c) => c.date) },
        });
      }
    } catch (e) {
      report.notes.push(
        `Auto-scheduling failed: ${e instanceof Error ? e.message : "error"}`,
      );
    }
  }

  // digest
  if (!profile.digestEnabled && !force) {
    report.digest = "disabled";
  } else {
    const target = await notifyTarget(profile);
    if (activeChannels(profile, target).length === 0) {
      report.digest = "no-channel";
      report.notes.push("No notification channel is enabled and configured.");
    } else {
      // Skip the (LLM) compose work entirely when every channel is done.
      const pending = await digestPending(profile, today, force);
      if (!pending) {
        report.digest = "skipped";
      } else {
        const msg = await composeDigest(profile, today);
        const d = await deliver(profile, msg, {
          type: "digest",
          dedupeBase: `digest:${today}`,
          force,
        });
        report.digest =
          d.sent > 0 && d.failed === 0
            ? "sent"
            : d.sent > 0
              ? "partial"
              : d.failed > 0
                ? "failed"
                : "skipped";
        report.notes.push(...d.notes);
      }
    }
  }

  // miss reminders
  if (profile.remindersEnabled || force) {
    const misses = await detectMisses(profile, today);
    for (const m of misses) {
      const pending = force || (await anyChannelPending(profile, `miss:${m.date}`));
      if (!pending) {
        report.reminders.skipped++;
        continue;
      }
      const msg = await composeReminder(profile, m);
      const d = await deliver(profile, msg, {
        type: "reminder",
        dedupeBase: `miss:${m.date}`,
        force,
      });
      report.reminders.sent += d.sent;
      report.reminders.skipped += d.skipped;
      report.reminders.failed += d.failed;
      report.notes.push(...d.notes);
    }
  } else {
    report.notes.push("Miss reminders disabled.");
  }

  // Only log a check event when something actually happened (keeps the log lean).
  const notable =
    programmed > 0 ||
    report.digest === "sent" ||
    report.digest === "partial" ||
    report.digest === "failed" ||
    report.reminders.sent > 0 ||
    report.reminders.failed > 0;
  if (notable || force) {
    await logEvent({
      userId,
      type: "check",
      status: "sent",
      subject: "daily tick",
      meta: { ...report },
    });
  }
  return report;
}

async function digestPending(
  profile: CoachProfile,
  today: string,
  force: boolean,
): Promise<boolean> {
  if (force) return true;
  return anyChannelPending(profile, `digest:${today}`);
}

/** True when at least one active channel hasn't successfully sent (and still
 *  has retry budget) for the given dedupe base. */
async function anyChannelPending(
  profile: CoachProfile,
  dedupeBase: string,
): Promise<boolean> {
  const userId = profile.userId!;
  const target = await notifyTarget(profile);
  for (const ch of activeChannels(profile, target)) {
    const state = await deliveryState(userId, `${dedupeBase}:${ch.id}`, [dedupeBase]);
    if (!state.sent && state.attempts < MAX_SEND_ATTEMPTS) return true;
  }
  return false;
}

// In-process mutex: the tick may be triggered by cron, boot catch-up, and the
// admin button at once; overlapping runs would race the dedupe check.
let tickRunning = false;

/** Cron/boot entry point with catch-up semantics: a user fires when their
 *  LOCAL hour has reached digestHour and today's sends aren't done yet — so a
 *  restart or downtime at the exact hour doesn't lose the day. Quiet hours
 *  (user-local) suppress late catch-up sends. */
export async function runDailyTick(
  opts: { force?: boolean } = {},
): Promise<{ users: number; reports: TickReport[]; skipped?: string }> {
  if (tickRunning) return { users: 0, reports: [], skipped: "already-running" };
  tickRunning = true;
  try {
    const profiles = await db.select().from(coachProfile);
    const reports: TickReport[] = [];
    for (const profile of profiles) {
      if (profile.userId == null) continue;
      const hour = zonedHour(profile.timezone);
      if (!opts.force) {
        if (hour < profile.digestHour) continue;
        if (inQuietHours(hour, channelSettings(profile).quietHours)) continue;
      }
      try {
        reports.push(await runUserTick(profile, opts));
      } catch (e) {
        console.error("[coach] user tick failed", profile.userId, e);
      }
    }
    await pruneOldEvents();
    return { users: reports.length, reports };
  } finally {
    tickRunning = false;
  }
}

/** Keep the event log bounded: drop routine check events after 30 days and
 *  everything else after 180. */
async function pruneOldEvents() {
  try {
    await db.execute(sql`
      delete from coach_events
      where (type = 'check' and created_at < now() - interval '30 days')
         or (created_at < now() - interval '180 days')
    `);
  } catch (e) {
    console.error("[coach] event prune failed", e);
  }
}

/** One-off test send over a SINGLE channel (ignores enabled flags + dedupe). */
export async function sendTestVia(
  channel: ChannelId,
  kind: "digest" | "reminder",
  userId: number,
): Promise<{ ok: boolean; error?: string }> {
  const profile = await getCoachProfile(userId);
  const target = await notifyTarget(profile);
  const today = zonedTodayISO(profile.timezone);

  let msg: NotifyMessage;
  if (kind === "digest") {
    msg = await composeDigest(profile, today);
  } else {
    const misses = await detectMisses(profile, today);
    const miss: Miss = misses[0] ?? {
      date: shiftISO(today, -1),
      lines: ["Squat: 3 × 5 @ 170 lb", "Deadlift: 1 × 5 @ 185 lb"],
    };
    msg = await composeReminder(profile, miss);
  }
  msg = { ...msg, kind: "test", title: `[Test] ${msg.title}` };

  const r = await sendVia(channel, profile, target, msg);
  await logEvent({
    userId,
    type: kind,
    channel,
    status: r.ok ? "sent" : "failed",
    subject: msg.title,
    meta: { test: true, error: r.error },
  });
  return { ok: r.ok, error: r.error };
}
