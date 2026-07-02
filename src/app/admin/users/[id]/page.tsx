import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import { db } from "@/db";
import { users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/current-user";
import { buildCoachSettingsProps } from "@/lib/coach/settings-props";
import CoachSettings from "@/components/CoachSettings";

export const dynamic = "force-dynamic";

export default async function AdminUserCoachPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const userId = Number(id);
  if (!Number.isFinite(userId)) notFound();

  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) notFound();

  const data = await buildCoachSettingsProps(userId);

  return (
    <div className="mx-auto max-w-2xl px-4 pt-4">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink"
      >
        <ArrowLeft size={16} /> Back to users
      </Link>
      <div className="mt-2 rounded-xl bg-brand-50 px-4 py-2 text-sm text-brand-700">
        Editing the coach for{" "}
        <span className="font-semibold">{target.name || target.email}</span>.
      </div>
      <CoachSettings
        targetUserId={userId}
        profile={data.profile}
        channels={data.channels}
        channelStates={data.channelStates}
        accountEmail={data.accountEmail}
        events={data.events}
        memories={data.memories}
        blackouts={data.blackouts}
      />
    </div>
  );
}
