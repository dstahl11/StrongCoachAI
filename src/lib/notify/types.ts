/**
 * Pluggable notification channels. A channel = a Notifier implementation plus
 * per-user config stored in `coach_profile.channels` (jsonb, ChannelSettings).
 *
 * To add a new backend (Pushover, Telegram, webhook, …):
 *   1. add its config type + a key on ChannelSettings,
 *   2. implement Notifier in src/lib/notify/<id>.ts,
 *   3. register it in src/lib/notify/index.ts (NOTIFIERS),
 *   4. add a settings card in CoachSettings.
 * Everything else (dedupe, retries, test sends, logging) picks it up.
 */

export type ChannelId = "email" | "ntfy";

export type NotifyKind = "digest" | "reminder" | "test";

/** One notification, channel-agnostic. Channels pick the richest form they support. */
export type NotifyMessage = {
  kind: NotifyKind;
  /** Subject line / push title. */
  title: string;
  /** Concise plain text (push channels). */
  text: string;
  /** Rich HTML body (email); channels fall back to `text` when absent. */
  html?: string;
  /** Suggested emoji tags for channels that support them (ntfy). */
  tags?: string[];
  /** Suggested priority 1 (min) … 5 (max); channel/user config may override. */
  priority?: 1 | 2 | 3 | 4 | 5;
};

export type EmailChannelConfig = {
  enabled?: boolean;
  /** Recipient; falls back to coach reminderEmail, then the account email. */
  to?: string;
};

export type NtfyChannelConfig = {
  enabled?: boolean;
  /** Server base URL; falls back to NTFY_SERVER env, then https://ntfy.sh */
  server?: string;
  topic?: string;
  /** Access token for protected topics (sent as Bearer). */
  token?: string;
  /** Default priority override (1-5). */
  priority?: number;
};

/** Local-time window (hours, 0-23) during which nothing is sent. start===end disables. */
export type QuietHours = { start: number; end: number };

export type ChannelSettings = {
  email?: EmailChannelConfig;
  ntfy?: NtfyChannelConfig;
  quietHours?: QuietHours | null;
};

export type SendOutcome = { ok: boolean; id?: string; error?: string };

/** Who we're notifying — resolved once per user by the caller. */
export type NotifyTarget = {
  userId: number;
  /** The account (login) email, used as the final email fallback. */
  accountEmail: string | null;
  /** Legacy per-coach reminder email. */
  reminderEmail: string | null;
};

export interface Notifier {
  id: ChannelId;
  label: string;
  /** Why the channel can't send right now, or null when it's ready. */
  unconfiguredReason(cfg: ChannelSettings, target: NotifyTarget): string | null;
  send(
    cfg: ChannelSettings,
    target: NotifyTarget,
    msg: NotifyMessage,
  ): Promise<SendOutcome>;
}
