import { requireUser } from "@/lib/auth/current-user";
import { buildCoachSettingsProps } from "@/lib/coach/settings-props";
import CoachSettings from "@/components/CoachSettings";

export const dynamic = "force-dynamic";

export default async function CoachSettingsPage() {
  const user = await requireUser();
  const data = await buildCoachSettingsProps(user.id);

  return (
    <CoachSettings
      profile={data.profile}
      channels={data.channels}
      channelStates={data.channelStates}
      accountEmail={data.accountEmail}
      events={data.events}
      memories={data.memories}
      blackouts={data.blackouts}
    />
  );
}
