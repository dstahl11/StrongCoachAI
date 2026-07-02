"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  Check,
  Loader2,
  Mail,
  Play,
  Send,
  Smartphone,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  updateCoachProfile,
  updateNotificationChannels,
  sendTestNotification,
  runCoachTick,
} from "@/app/coach/actions";
import type { ChannelSettings } from "@/lib/notify/types";

type ChannelState = {
  id: "email" | "ntfy";
  label: string;
  enabled: boolean;
  configured: boolean;
  reason: string | null;
};

type EventRow = {
  id: number;
  type: string;
  channel: string | null;
  status: string;
  subject: string | null;
  createdAt: string;
};

const HOURS = Array.from({ length: 24 }, (_, h) => h);

function hourLabel(h: number) {
  const ampm = h < 12 ? "am" : "pm";
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display} ${ampm}`;
}

// Static list (identical on server and client — a dynamic
// Intl.supportedValuesOf list hydration-mismatches across runtimes).
const TIMEZONES = [
  "UTC",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Phoenix",
  "America/Los_Angeles",
  "America/Anchorage",
  "Pacific/Honolulu",
  "America/Toronto",
  "America/Vancouver",
  "America/Mexico_City",
  "America/Sao_Paulo",
  "Europe/London",
  "Europe/Dublin",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "Europe/Amsterdam",
  "Europe/Stockholm",
  "Europe/Warsaw",
  "Europe/Athens",
  "Europe/Kyiv",
  "Africa/Johannesburg",
  "Asia/Dubai",
  "Asia/Kolkata",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Hong_Kong",
  "Asia/Shanghai",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Australia/Perth",
  "Australia/Sydney",
  "Pacific/Auckland",
];

function timezones(current: string): string[] {
  return current && !TIMEZONES.includes(current)
    ? [current, ...TIMEZONES]
    : TIMEZONES;
}

export default function NotificationSettings({
  targetUserId,
  digestEnabled: digestEnabled0,
  remindersEnabled: remindersEnabled0,
  digestHour: digestHour0,
  timezone: timezone0,
  inactivityDays: inactivityDays0,
  channels,
  channelStates,
  accountEmail,
  events,
}: {
  targetUserId?: number;
  digestEnabled: boolean;
  remindersEnabled: boolean;
  digestHour: number;
  timezone: string;
  inactivityDays: number;
  channels: ChannelSettings;
  channelStates: ChannelState[];
  accountEmail: string;
  events: EventRow[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const t = targetUserId;

  // what to send
  const [digestEnabled, setDigestEnabled] = useState(digestEnabled0);
  const [remindersEnabled, setRemindersEnabled] = useState(remindersEnabled0);
  const [digestHour, setDigestHour] = useState(digestHour0);
  const [timezone, setTimezone] = useState(timezone0);
  const [inactivityDays, setInactivityDays] = useState(inactivityDays0);
  const [quietOn, setQuietOn] = useState(Boolean(channels.quietHours));
  const [quietStart, setQuietStart] = useState(channels.quietHours?.start ?? 21);
  const [quietEnd, setQuietEnd] = useState(channels.quietHours?.end ?? 6);

  // channels
  const [emailEnabled, setEmailEnabled] = useState(Boolean(channels.email?.enabled));
  const [emailTo, setEmailTo] = useState(channels.email?.to ?? "");
  const [ntfyEnabled, setNtfyEnabled] = useState(Boolean(channels.ntfy?.enabled));
  const [ntfyServer, setNtfyServer] = useState(channels.ntfy?.server ?? "");
  const [ntfyTopic, setNtfyTopic] = useState(channels.ntfy?.topic ?? "");
  const [ntfyToken, setNtfyToken] = useState(channels.ntfy?.token ?? "");

  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const stateFor = (id: "email" | "ntfy") => channelStates.find((c) => c.id === id);

  function save() {
    startTransition(async () => {
      await updateCoachProfile(
        { digestEnabled, remindersEnabled, digestHour, timezone, inactivityDays },
        t,
      );
      await updateNotificationChannels(
        {
          email: { enabled: emailEnabled, to: emailTo.trim() },
          ntfy: {
            enabled: ntfyEnabled,
            server: ntfyServer.trim(),
            topic: ntfyTopic.trim(),
            token: ntfyToken.trim(),
          },
          quietHours: quietOn ? { start: quietStart, end: quietEnd } : null,
        },
        t,
      );
      setSaved("Saved");
      setTimeout(() => setSaved(null), 1500);
      router.refresh();
    });
  }

  async function doTest(channel: "email" | "ntfy") {
    setBusy(`test-${channel}`);
    setToast(null);
    // persist the current form first so the test uses what's on screen
    await updateNotificationChannels(
      {
        email: { enabled: emailEnabled, to: emailTo.trim() },
        ntfy: {
          enabled: ntfyEnabled,
          server: ntfyServer.trim(),
          topic: ntfyTopic.trim(),
          token: ntfyToken.trim(),
        },
      },
      t,
    );
    const res = await sendTestNotification(channel, "digest", t);
    setBusy(null);
    setToast(
      res.ok
        ? { ok: true, text: `Test sent via ${channel} ✓ — check your ${channel === "email" ? "inbox" : "ntfy app"}.` }
        : { ok: false, text: `${channel} test failed: ${res.error}` },
    );
    setTimeout(() => setToast(null), 6000);
    router.refresh();
  }

  async function doTick() {
    setBusy("tick");
    setToast(null);
    const r = await runCoachTick(t);
    setBusy(null);
    setToast({
      ok: true,
      text:
        `Check ran — digest: ${r.digest}, reminders sent: ${r.reminders.sent}` +
        (r.notes.length ? ` (${r.notes.join("; ")})` : ""),
    });
    setTimeout(() => setToast(null), 8000);
    router.refresh();
  }

  const inputCls =
    "mt-1 w-full rounded-lg border border-line px-3 py-2 text-sm focus:border-brand-500 focus:outline-none";

  return (
    <section className="mb-4 rounded-2xl border border-line bg-card p-5 shadow-sm">
      <h2 className="flex items-center gap-2 font-bold">
        <BellRing size={18} className="text-brand-600" /> Notifications
      </h2>
      <p className="mt-1 text-sm text-muted">
        A morning digest of the day&apos;s plan, plus nudges when you miss a session —
        over email, push (ntfy), or both.
      </p>

      {/* What to send */}
      <div className="mt-3 space-y-2">
        <label className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5">
          <span className="text-sm">
            <span className="font-medium">Morning digest</span>
            <span className="block text-xs text-muted">Today&apos;s programming, every morning.</span>
          </span>
          <input
            type="checkbox"
            checked={digestEnabled}
            onChange={(e) => setDigestEnabled(e.target.checked)}
            className="h-4 w-4"
          />
        </label>
        <label className="flex items-center justify-between rounded-lg border border-line px-3 py-2.5">
          <span className="text-sm">
            <span className="font-medium">Missed-workout reminders</span>
            <span className="block text-xs text-muted">A nudge when a planned session slips.</span>
          </span>
          <input
            type="checkbox"
            checked={remindersEnabled}
            onChange={(e) => setRemindersEnabled(e.target.checked)}
            className="h-4 w-4"
          />
        </label>
      </div>

      {/* When */}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="block text-sm font-medium">
          Send at
          <select
            value={digestHour}
            onChange={(e) => setDigestHour(parseInt(e.target.value))}
            className={inputCls}
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Timezone
          <select
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            className={inputCls}
          >
            <option value="">Server time</option>
            {timezones(timezone0).map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          Nudge after N quiet days
          <input
            type="number"
            min={1}
            value={inactivityDays}
            onChange={(e) => setInactivityDays(parseInt(e.target.value) || 1)}
            className={inputCls}
          />
        </label>
      </div>

      <label className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-line px-3 py-2.5 text-sm">
        <input
          type="checkbox"
          checked={quietOn}
          onChange={(e) => setQuietOn(e.target.checked)}
          className="h-4 w-4"
        />
        <span className="font-medium">Quiet hours</span>
        <span className="text-xs text-muted">no late catch-up sends between</span>
        <select
          value={quietStart}
          onChange={(e) => setQuietStart(parseInt(e.target.value))}
          disabled={!quietOn}
          className="rounded-lg border border-line px-2 py-1 text-sm disabled:opacity-40"
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {hourLabel(h)}
            </option>
          ))}
        </select>
        <span className="text-xs text-muted">and</span>
        <select
          value={quietEnd}
          onChange={(e) => setQuietEnd(parseInt(e.target.value))}
          disabled={!quietOn}
          className="rounded-lg border border-line px-2 py-1 text-sm disabled:opacity-40"
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {hourLabel(h)}
            </option>
          ))}
        </select>
      </label>

      {/* Channels */}
      <div className="mt-4 space-y-3">
        {/* Email */}
        <div
          className={cn(
            "rounded-xl border p-3",
            emailEnabled ? "border-brand-500/40 bg-brand-50/40" : "border-line",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Mail size={15} className="text-brand-600" /> Email
              {stateFor("email") && !stateFor("email")!.configured && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                  {stateFor("email")!.reason}
                </span>
              )}
            </span>
            <input
              type="checkbox"
              checked={emailEnabled}
              onChange={(e) => setEmailEnabled(e.target.checked)}
              className="h-4 w-4"
            />
          </div>
          <div className="mt-2 flex flex-wrap items-end gap-2">
            <label className="min-w-[14rem] flex-1 text-xs font-medium text-muted">
              Send to
              <input
                type="email"
                value={emailTo}
                onChange={(e) => setEmailTo(e.target.value)}
                placeholder={accountEmail || "you@example.com"}
                className={inputCls}
              />
            </label>
            <button
              onClick={() => doTest("email")}
              disabled={busy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium hover:bg-canvas disabled:opacity-50"
            >
              {busy === "test-email" ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={14} />
              )}
              Send test
            </button>
          </div>
          {!emailTo && accountEmail && (
            <p className="mt-1.5 text-xs text-muted">
              Blank = your account email ({accountEmail}).
            </p>
          )}
        </div>

        {/* ntfy */}
        <div
          className={cn(
            "rounded-xl border p-3",
            ntfyEnabled ? "border-brand-500/40 bg-brand-50/40" : "border-line",
          )}
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Smartphone size={15} className="text-brand-600" /> ntfy push
              {stateFor("ntfy") && !stateFor("ntfy")!.configured && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                  {stateFor("ntfy")!.reason}
                </span>
              )}
            </span>
            <input
              type="checkbox"
              checked={ntfyEnabled}
              onChange={(e) => setNtfyEnabled(e.target.checked)}
              className="h-4 w-4"
            />
          </div>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <label className="text-xs font-medium text-muted">
              Topic
              <input
                value={ntfyTopic}
                onChange={(e) => setNtfyTopic(e.target.value)}
                placeholder="e.g. strongcoach-dave-x7k2"
                className={inputCls}
              />
            </label>
            <label className="text-xs font-medium text-muted">
              Server (optional)
              <input
                value={ntfyServer}
                onChange={(e) => setNtfyServer(e.target.value)}
                placeholder="https://ntfy.sh"
                className={inputCls}
              />
            </label>
            <label className="text-xs font-medium text-muted">
              Access token (optional)
              <input
                value={ntfyToken}
                onChange={(e) => setNtfyToken(e.target.value)}
                placeholder="tk_…"
                className={inputCls}
              />
            </label>
            <div className="flex items-end">
              <button
                onClick={() => doTest("ntfy")}
                disabled={busy !== null}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-2 text-sm font-medium hover:bg-canvas disabled:opacity-50"
              >
                {busy === "test-ntfy" ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Send size={14} />
                )}
                Send test
              </button>
            </div>
          </div>
          <p className="mt-1.5 text-xs text-muted">
            Subscribe to your topic in the{" "}
            <a
              href="https://ntfy.sh/app"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-brand-600 hover:underline"
            >
              ntfy app
            </a>{" "}
            — pick something hard to guess; anyone who knows the topic can read it.
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          onClick={save}
          className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
        >
          Save
        </button>
        {saved && (
          <span className="flex items-center gap-1 text-sm text-good">
            <Check size={16} /> {saved}
          </span>
        )}
        <button
          onClick={doTick}
          disabled={busy !== null}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm font-medium hover:bg-canvas disabled:opacity-50"
        >
          {busy === "tick" ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
          Run check now
        </button>
      </div>
      {toast && (
        <p
          className={cn(
            "mt-3 rounded-lg px-3 py-2 text-sm",
            toast.ok ? "bg-good/10 text-ink" : "bg-bad/10 text-bad",
          )}
        >
          {toast.text}
        </p>
      )}

      {/* Recent activity */}
      {events.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Bell size={15} className="text-muted" /> Recent notifications
          </div>
          <ul className="mt-2 space-y-1.5">
            {events.map((e) => (
              <li
                key={e.id}
                className="flex items-center gap-2 rounded-lg px-1 py-0.5 text-xs text-muted"
              >
                <span
                  className={cn(
                    "h-1.5 w-1.5 shrink-0 rounded-full",
                    e.status === "sent" ? "bg-good" : e.status === "failed" ? "bg-bad" : "bg-line",
                  )}
                  aria-hidden
                />
                <span className="shrink-0 tabular-nums">
                  {new Date(e.createdAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
                <span className="shrink-0 rounded-full bg-canvas px-1.5 py-0.5 font-medium capitalize">
                  {e.type}
                  {e.channel && e.channel !== "system" ? ` · ${e.channel}` : ""}
                </span>
                <span className="truncate">{e.subject ?? ""}</span>
                {e.status === "failed" && <span className="shrink-0 font-medium text-bad">failed</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
