import "server-only";
import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { sessions, type Session } from "@/db/schema";

export const SESSION_COOKIE = "sc_session";
const SESSION_DAYS = 30;

export async function createSession(userId: number): Promise<Session> {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const [s] = await db
    .insert(sessions)
    .values({ id: token, userId, expiresAt })
    .returning();
  return s;
}

export async function validateSessionToken(
  token: string,
): Promise<Session | null> {
  const [s] = await db.select().from(sessions).where(eq(sessions.id, token));
  if (!s) return null;
  if (s.expiresAt.getTime() < Date.now()) {
    await db.delete(sessions).where(eq(sessions.id, token));
    return null;
  }
  return s;
}

export async function invalidateSession(token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.id, token));
}

// ---- cookie helpers ----
export async function getSessionToken(): Promise<string | null> {
  const c = await cookies();
  return c.get(SESSION_COOKIE)?.value ?? null;
}

// Secure cookies never reach the server over plain HTTP — a production deploy
// without TLS (e.g. LAN-only) must set COOKIE_SECURE=0 or login silently fails.
function secureCookies(): boolean {
  if (process.env.COOKIE_SECURE != null && process.env.COOKIE_SECURE !== "")
    return process.env.COOKIE_SECURE !== "0";
  return process.env.NODE_ENV === "production";
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const c = await cookies();
  c.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureCookies(),
    expires: expiresAt,
    path: "/",
  });
}

export async function clearSessionCookie() {
  const c = await cookies();
  c.delete(SESSION_COOKIE);
}
