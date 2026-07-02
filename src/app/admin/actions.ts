"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { eq, ne, and } from "drizzle-orm";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";
import { requireAdmin } from "@/lib/auth/current-user";
import { ensureCoachProfile } from "@/lib/coach/template";
import { runDailyTick } from "@/lib/coach/reminders";

export type AdminResult = { ok: boolean; error?: string };

const MIN_PASSWORD = 8;

async function adminCount(): Promise<number> {
  const rows = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  return rows.length;
}

/** Readable, unambiguous temp password (no 0/O/1/l). */
function tempPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(12);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function createUser(data: {
  email: string;
  name: string;
  role: "admin" | "user";
  password: string;
}): Promise<AdminResult> {
  await requireAdmin();
  const email = data.email.trim().toLowerCase();
  if (!email || !data.password) return { ok: false, error: "Email and password are required." };
  if (data.password.length < MIN_PASSWORD)
    return { ok: false, error: `Password must be at least ${MIN_PASSWORD} characters.` };

  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) return { ok: false, error: "A user with that email already exists." };

  const [u] = await db
    .insert(users)
    .values({
      email,
      name: data.name.trim(),
      role: data.role === "admin" ? "admin" : "user",
      passwordHash: await hashPassword(data.password),
      mustChangePassword: true, // admin-set passwords are temporary
    })
    .returning();
  await ensureCoachProfile(u.id); // give them their own coach up front
  revalidatePath("/admin");
  return { ok: true };
}

export async function setUserRole(
  userId: number,
  role: "admin" | "user",
): Promise<AdminResult> {
  const me = await requireAdmin();
  if (userId === me.id && role !== "admin") {
    return { ok: false, error: "You can't remove your own admin role." };
  }
  // don't allow demoting the last admin
  if (role !== "admin") {
    const [target] = await db.select().from(users).where(eq(users.id, userId));
    if (target?.role === "admin" && (await adminCount()) <= 1) {
      return { ok: false, error: "There must be at least one admin." };
    }
    // a demoted admin shouldn't keep an admin-era session alive
    await db.delete(sessions).where(eq(sessions.userId, userId));
  }
  await db.update(users).set({ role }).where(eq(users.id, userId));
  revalidatePath("/admin");
  return { ok: true };
}

/** Set (or generate) a temporary password. Invalidates the user's sessions and
 *  forces a change at next login. Returns the password so the admin can share
 *  it once — it isn't stored in plain text anywhere. */
export async function resetPassword(
  userId: number,
  newPassword?: string,
): Promise<AdminResult & { password?: string }> {
  await requireAdmin();
  const password = newPassword?.trim() || tempPassword();
  if (password.length < MIN_PASSWORD) {
    return { ok: false, error: `Password must be at least ${MIN_PASSWORD} characters.` };
  }
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (!target) return { ok: false, error: "User not found." };

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(password), mustChangePassword: true })
    .where(eq(users.id, userId));
  // log out any existing sessions (a reset usually means the old ones are suspect)
  await db.delete(sessions).where(eq(sessions.userId, userId));
  revalidatePath("/admin");
  return { ok: true, password };
}

export async function deleteUser(userId: number): Promise<AdminResult> {
  const me = await requireAdmin();
  if (userId === me.id) return { ok: false, error: "You can't delete your own account." };
  const [target] = await db.select().from(users).where(eq(users.id, userId));
  if (target?.role === "admin" && (await adminCount()) <= 1) {
    return { ok: false, error: "There must be at least one admin." };
  }
  // cascades to the user's workouts, coach, etc. via FK onDelete: cascade
  await db.delete(users).where(and(eq(users.id, userId), ne(users.id, me.id)));
  revalidatePath("/admin");
  return { ok: true };
}

export type TickSummary = {
  ok: boolean;
  users: number;
  digestsSent: number;
  remindersSent: number;
  failures: number;
  notes: string[];
};

/** Manual "run the daily check now" (catch-up semantics — dedupe still applies,
 *  so this never double-sends). */
export async function runTickNow(): Promise<TickSummary> {
  await requireAdmin();
  const r = await runDailyTick();
  const reports = r.reports;
  return {
    ok: true,
    users: r.users,
    digestsSent: reports.filter((x) => x.digest === "sent" || x.digest === "partial").length,
    remindersSent: reports.reduce((n, x) => n + x.reminders.sent, 0),
    failures:
      reports.filter((x) => x.digest === "failed").length +
      reports.reduce((n, x) => n + x.reminders.failed, 0),
    notes: reports.flatMap((x) => x.notes.map((note) => `#${x.userId}: ${note}`)),
  };
}
