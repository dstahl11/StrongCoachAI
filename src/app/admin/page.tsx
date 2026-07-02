import { sql, eq, asc } from "drizzle-orm";
import { db } from "@/db";
import { users, workouts, coachProfile } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/current-user";
import { channelSettings } from "@/lib/notify";
import AdminUsers from "@/components/AdminUsers";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const me = await requireAdmin();

  const [rows, profiles] = await Promise.all([
    db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        mustChangePassword: users.mustChangePassword,
        createdAt: users.createdAt,
        lastLoginAt: users.lastLoginAt,
        workouts: sql<number>`count(${workouts.id})`.mapWith(Number),
        completed: sql<number>`count(${workouts.id}) filter (where ${workouts.status} = 'complete')`.mapWith(Number),
      })
      .from(users)
      .leftJoin(workouts, eq(workouts.userId, users.id))
      .groupBy(users.id)
      .orderBy(asc(users.id)),
    db.select().from(coachProfile),
  ]);

  const coachByUser = new Map(profiles.map((p) => [p.userId, p]));

  return (
    <AdminUsers
      meId={me.id}
      users={rows.map((r) => {
        const coach = coachByUser.get(r.id);
        const ch = coach ? channelSettings(coach) : null;
        return {
          id: r.id,
          email: r.email,
          name: r.name,
          role: r.role as "admin" | "user",
          mustChangePassword: r.mustChangePassword,
          createdAt: r.createdAt.toISOString(),
          lastLoginAt: r.lastLoginAt ? r.lastLoginAt.toISOString() : null,
          workouts: r.workouts,
          completed: r.completed,
          coach: coach
            ? {
                name: coach.name,
                digest: coach.digestEnabled,
                reminders: coach.remindersEnabled,
                channels: [
                  ...(ch?.email?.enabled ? ["email"] : []),
                  ...(ch?.ntfy?.enabled && ch.ntfy.topic ? ["ntfy"] : []),
                ],
              }
            : null,
        };
      })}
    />
  );
}
