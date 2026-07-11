"use server";

import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users, sessions } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { requireUser } from "@/lib/auth/current-user";
import { createSession, setSessionCookie } from "@/lib/auth/session";

const MIN_PASSWORD = 8;

export type AccountResult = { ok: boolean; error?: string };

/** Change the signed-in user's own password. Verifies the current password,
 *  rotates every session (including this one — a fresh cookie is issued). */
export async function changeOwnPassword(data: {
  current: string;
  next: string;
  confirm: string;
}): Promise<AccountResult> {
  const me = await requireUser({ allowPasswordChange: true });

  if (data.next !== data.confirm) {
    return { ok: false, error: "New passwords don't match." };
  }
  if (data.next.length < MIN_PASSWORD) {
    return { ok: false, error: `New password must be at least ${MIN_PASSWORD} characters.` };
  }
  if (!(await verifyPassword(data.current, me.passwordHash))) {
    return { ok: false, error: "Current password is incorrect." };
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(data.next), mustChangePassword: false })
    .where(eq(users.id, me.id));

  // rotate: kill all sessions, then keep this browser signed in on a new one
  await db.delete(sessions).where(eq(sessions.userId, me.id));
  const session = await createSession(me.id);
  await setSessionCookie(session.id, session.expiresAt);

  return { ok: true };
}

/** Update the signed-in user's display name. */
export async function updateOwnName(name: string): Promise<AccountResult> {
  const me = await requireUser();
  await db.update(users).set({ name: name.trim() }).where(eq(users.id, me.id));
  return { ok: true };
}
