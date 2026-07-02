import "server-only";
import type { Notifier, ChannelSettings } from "./types";

const DEFAULT_SERVER = "https://ntfy.sh";

function serverUrl(cfg: ChannelSettings): string {
  const url = cfg.ntfy?.server?.trim() || process.env.NTFY_SERVER || DEFAULT_SERVER;
  return url.replace(/\/+$/, "");
}

export const ntfyNotifier: Notifier = {
  id: "ntfy",
  label: "ntfy push",

  unconfiguredReason(cfg) {
    if (!cfg.ntfy?.topic?.trim()) return "No ntfy topic set.";
    return null;
  },

  async send(cfg, _target, msg) {
    const topic = cfg.ntfy?.topic?.trim();
    if (!topic) return { ok: false, error: "No ntfy topic set." };
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const token = cfg.ntfy?.token?.trim();
    if (token) headers.Authorization = `Bearer ${token}`;

    const priority =
      cfg.ntfy?.priority && cfg.ntfy.priority >= 1 && cfg.ntfy.priority <= 5
        ? cfg.ntfy.priority
        : (msg.priority ?? 3);

    try {
      // JSON publishing (POST to the server root) keeps non-ASCII titles intact.
      const res = await fetch(serverUrl(cfg), {
        method: "POST",
        headers,
        body: JSON.stringify({
          topic,
          title: msg.title,
          message: msg.text,
          priority,
          tags: msg.tags ?? [],
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return { ok: false, error: `ntfy ${res.status}: ${body.slice(0, 200) || res.statusText}` };
      }
      const data = (await res.json().catch(() => null)) as { id?: string } | null;
      return { ok: true, id: data?.id };
    } catch (e) {
      return {
        ok: false,
        error: e instanceof Error ? e.message : "ntfy publish failed",
      };
    }
  },
};
