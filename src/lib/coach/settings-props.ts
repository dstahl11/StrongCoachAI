import "server-only";
import { getCoachProfile, getMemories } from "@/lib/coach/context";
import { getBlackouts } from "@/lib/coach/blackouts";
import { getRecentEvents } from "@/lib/coach/reminders";
import { channelSettings, channelStates, notifyTarget } from "@/lib/notify";

type ProgramConfig = {
  daysOfWeek?: number[];
  caps?: Record<string, number>;
  excluded?: string[];
};

/** Everything the CoachSettings client component needs, built once —
 *  shared by /coach/settings and /admin/users/[id]. */
export async function buildCoachSettingsProps(userId: number) {
  const profile = await getCoachProfile(userId);
  const [memories, blackouts, events, target] = await Promise.all([
    getMemories(userId),
    getBlackouts(userId),
    getRecentEvents(userId, 12),
    notifyTarget(profile),
  ]);
  const pc = (profile.programConfig as ProgramConfig) ?? {};

  return {
    profile: {
      name: profile.name,
      persona: profile.persona,
      model: profile.model,
      reminderEmail: profile.reminderEmail ?? "",
      remindersEnabled: profile.remindersEnabled,
      digestEnabled: profile.digestEnabled,
      digestHour: profile.digestHour,
      timezone: profile.timezone,
      inactivityDays: profile.inactivityDays,
      autonomousProgramming: profile.autonomousProgramming,
      daysOfWeek: pc.daysOfWeek ?? [1, 3, 5],
      caps: pc.caps ?? {},
      excluded: pc.excluded ?? [],
    },
    channels: channelSettings(profile),
    channelStates: channelStates(profile, target),
    accountEmail: target.accountEmail ?? "",
    events: events.map((e) => ({
      id: e.id,
      type: e.type,
      channel: e.channel,
      status: e.status,
      subject: e.subject,
      createdAt: e.createdAt.toISOString(),
    })),
    memories: memories.map((m) => ({
      id: m.id,
      kind: m.kind,
      content: m.content,
      pinned: m.pinned,
    })),
    blackouts: blackouts.map((b) => ({
      id: b.id,
      startDate: b.startDate,
      endDate: b.endDate,
      reason: b.reason,
    })),
  };
}

export type CoachSettingsData = Awaited<ReturnType<typeof buildCoachSettingsProps>>;
