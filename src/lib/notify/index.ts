import "server-only";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, type CoachProfile } from "@/db/schema";
import { emailNotifier } from "./email";
import { ntfyNotifier } from "./ntfy";
import type {
  ChannelId,
  ChannelSettings,
  Notifier,
  NotifyMessage,
  NotifyTarget,
  SendOutcome,
} from "./types";

export * from "./types";

/** Registry — add new backends here (see types.ts for the checklist). */
export const NOTIFIERS: Notifier[] = [emailNotifier, ntfyNotifier];

/** Parse the jsonb channel settings with back-compat defaults:
 *  legacy profiles (no `channels` row) keep email-on behavior. */
export function channelSettings(profile: CoachProfile): ChannelSettings {
  const raw = (profile.channels ?? {}) as ChannelSettings;
  return {
    email: { enabled: raw.email?.enabled ?? true, ...raw.email },
    ntfy: { enabled: raw.ntfy?.enabled ?? false, ...raw.ntfy },
    quietHours: raw.quietHours ?? null,
  };
}

export async function notifyTarget(profile: CoachProfile): Promise<NotifyTarget> {
  let accountEmail: string | null = null;
  if (profile.userId != null) {
    const [u] = await db
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, profile.userId));
    accountEmail = u?.email ?? null;
  }
  return {
    userId: profile.userId!,
    accountEmail,
    reminderEmail: profile.reminderEmail,
  };
}

export type ChannelState = {
  id: ChannelId;
  label: string;
  enabled: boolean;
  configured: boolean;
  /** Human-readable reason when not configured. */
  reason: string | null;
};

/** Per-channel readiness — drives the settings UI and graceful dormancy. */
export function channelStates(
  profile: CoachProfile,
  target: NotifyTarget,
): ChannelState[] {
  const cfg = channelSettings(profile);
  return NOTIFIERS.map((n) => {
    const enabled = Boolean(cfg[n.id]?.enabled);
    const reason = n.unconfiguredReason(cfg, target);
    return { id: n.id, label: n.label, enabled, configured: reason === null, reason };
  });
}

/** Channels that are both enabled and configured (ready to send). */
export function activeChannels(
  profile: CoachProfile,
  target: NotifyTarget,
): { id: ChannelId; label: string; send: (msg: NotifyMessage) => Promise<SendOutcome> }[] {
  const cfg = channelSettings(profile);
  return NOTIFIERS.filter(
    (n) => cfg[n.id]?.enabled && n.unconfiguredReason(cfg, target) === null,
  ).map((n) => ({
    id: n.id,
    label: n.label,
    send: (msg: NotifyMessage) => n.send(cfg, target, msg),
  }));
}

/** Send via ONE channel regardless of its enabled flag (for "send test" buttons). */
export async function sendVia(
  channel: ChannelId,
  profile: CoachProfile,
  target: NotifyTarget,
  msg: NotifyMessage,
): Promise<SendOutcome> {
  const notifier = NOTIFIERS.find((n) => n.id === channel);
  if (!notifier) return { ok: false, error: `Unknown channel "${channel}".` };
  const cfg = channelSettings(profile);
  const reason = notifier.unconfiguredReason(cfg, target);
  if (reason) return { ok: false, error: reason };
  return notifier.send(cfg, target, msg);
}

/** True when `hour` (user-local) falls inside the quiet window. Handles wrap-around
 *  (e.g. 21 → 6). start === end means quiet hours are off. */
export function inQuietHours(hour: number, quiet: ChannelSettings["quietHours"]): boolean {
  if (!quiet || quiet.start === quiet.end) return false;
  const { start, end } = quiet;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}
