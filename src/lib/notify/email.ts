import "server-only";
import { sendEmail, emailConfigured, emailShell } from "@/lib/coach/email";
import type { Notifier, ChannelSettings, NotifyTarget } from "./types";

function recipient(cfg: ChannelSettings, target: NotifyTarget): string {
  return (
    cfg.email?.to?.trim() ||
    target.reminderEmail ||
    target.accountEmail ||
    process.env.COACH_REMINDER_TO ||
    ""
  );
}

export const emailNotifier: Notifier = {
  id: "email",
  label: "Email",

  unconfiguredReason(cfg, target) {
    if (!emailConfigured()) return "Email is not configured on the server (RESEND_API_KEY).";
    if (!recipient(cfg, target)) return "No recipient email set.";
    return null;
  },

  async send(cfg, target, msg) {
    const to = recipient(cfg, target);
    if (!to) return { ok: false, error: "No recipient email set." };
    return sendEmail({
      to,
      subject: msg.title,
      html: msg.html ?? emailShell(msg.title, `<p style="margin:0">${msg.text}</p>`),
    });
  },
};
