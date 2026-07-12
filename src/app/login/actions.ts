"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword, hashPassword } from "@/lib/auth/password";
import { allowAttempt, clearAttempts } from "@/lib/auth/rate-limit";
import {
  createSession,
  setSessionCookie,
  getSessionToken,
  invalidateSession,
  clearSessionCookie,
} from "@/lib/auth/session";

export type LoginState = { error?: string };

/** Only allow same-origin relative paths (blocks //evil.com and /\evil.com
 *  open redirects — browsers normalize backslashes to forward slashes). */
function safeNext(next: string): string {
  return /^\/(?![/\\])/.test(next) ? next : "/calendar";
}

// Comparing against a real (throwaway) hash keeps unknown-email responses
// the same speed as wrong-password ones — no user enumeration by timing.
const DUMMY_HASH_P = hashPassword("dummy-password-for-timing");

export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/calendar") || "/calendar");

  if (!email || !password) return { error: "Enter your email and password." };

  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!allowAttempt(`login:${ip}`, 20) || !allowAttempt(`login:${email}`, 10)) {
    return { error: "Too many attempts. Try again in a few minutes." };
  }

  const [u] = await db.select().from(users).where(eq(users.email, email));
  const ok = u
    ? await verifyPassword(password, u.passwordHash)
    : (await verifyPassword(password, await DUMMY_HASH_P), false);
  if (!u || !ok) return { error: "Incorrect email or password." };

  clearAttempts(`login:${email}`);
  const session = await createSession(u.id);
  await setSessionCookie(session.id, session.expiresAt);
  await db
    .update(users)
    .set({ lastLoginAt: new Date() })
    .where(eq(users.id, u.id));

  redirect(u.mustChangePassword ? "/account?pw=required" : next);
}

export async function logout() {
  const token = await getSessionToken();
  if (token) await invalidateSession(token);
  await clearSessionCookie();
  redirect("/login");
}
