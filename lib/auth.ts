import { authSecret } from "./env";
import type { NextAuthOptions } from "next-auth";
import { getServerSession } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { Role } from "@prisma/client";
import { prisma } from "./db";
import { rateLimit, clientIp } from "./ratelimit";
import { verifyCode } from "./otp";
import { demoMode } from "./env";

/**
 * Database and other internal errors must never reach the sign-in URL: NextAuth puts a thrown error's message in
 * /api/auth/error?error=..., which used to show the raw Prisma error (database host and user) to anyone.
 */
const safe = <A extends unknown[], R>(fn: (...a: A) => Promise<R>) => async (...a: A): Promise<R> => {
  try { return await fn(...a); }
  catch (e) {
    if ((e as Error)?.message === "RATE_LIMIT") throw e;
    console.error("sign-in failed", e);
    throw new Error("UNAVAILABLE");
  }
};

export const authOptions: NextAuthOptions = {
  secret: authSecret(),
  session: { strategy: "jwt", maxAge: 60 * 60 * 12 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      // Demo site only (DEMO_MODE): one tap, no password. An email alone opens any active account.
      // There are no passwords anywhere in the app; real sign-in is the one-time code below.
      name: "Demo sign-in",
      credentials: { email: { label: "Email", type: "email" } },
      authorize: safe(async (creds, req) => {
        if (!demoMode()) return null;
        const email = creds?.email?.toLowerCase().trim();
        if (!email) return null;
        const ip = clientIp(req?.headers as any);
        const [a, b] = await Promise.all([rateLimit(`pw:${email}`, 60, 900), rateLimit(`pw-ip:${ip}`, 200, 900)]);
        if (!a.ok || !b.ok) throw new Error("RATE_LIMIT");
        const user = await prisma.user.findUnique({ where: { email } });
        if (!user || !user.active) return null;
        await prisma.auditLog.create({ data: { userId: user.id, action: "login", detail: "demo, one tap" } });
        return { id: user.id, email: user.email, name: user.name, role: user.role, buildingId: user.buildingId } as any;
      }),
    }),
    Credentials({
      id: "otp",
      name: "One-time code",
      credentials: { identifier: { label: "Email or mobile", type: "text" }, code: { label: "Code", type: "text" } },
      authorize: safe(async (creds, req) => {
        const identifier = creds?.identifier?.trim().toLowerCase();
        const code = creds?.code?.replace(/\D/g, "");
        if (!identifier || !code) return null;
        const ip = clientIp(req?.headers as any);
        const [a, b] = await Promise.all([rateLimit(`otp-v:${identifier}`, 10, 900), rateLimit(`otp-v-ip:${ip}`, 40, 900)]);
        if (!a.ok || !b.ok) throw new Error("RATE_LIMIT");
        const user = await verifyCode(identifier, code);
        if (!user) return null;
        await prisma.auditLog.create({ data: { userId: user.id, action: "login", detail: "one-time code" } });
        return { id: user.id, email: user.email, name: user.name, role: user.role, buildingId: user.buildingId } as any;
      }),
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) { token.role = (user as any).role; token.buildingId = (user as any).buildingId; token.uid = user.id; }
      return token;
    },
    async session({ session, token }) {
      (session.user as any).id = token.uid; (session.user as any).role = token.role; (session.user as any).buildingId = token.buildingId;
      return session;
    },
  },
};

export type SessionUser = { id: string; name: string; email: string; role: Role; buildingId: string; consented?: boolean };

export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const s = await getServerSession(authOptions);
  const u = (s?.user as SessionUser) ?? null;
  if (!u?.id) return null;
  // A disabled or deleted account loses access at once, not when its 12-hour session runs out.
  const db = await prisma.user.findUnique({ where: { id: u.id }, select: { active: true, role: true, name: true, consentAt: true } });
  if (!db || !db.active) return null;
  return { ...u, role: db.role, name: db.name, consented: Boolean(db.consentAt) };
});

/** For pages and server actions: redirects to /login, or home if the role is not allowed. */
export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (roles.length && !roles.includes(u.role)) redirect("/");
  return u;
}

/** Read-only demo viewers. They see one summary page each and can't change anything. */
export const VIEWERS: Role[] = ["INVESTOR", "LANDLORD", "CLIENT"];
/** Everyone who uses the building day to day (all roles except the read-only viewers). */
export const PEOPLE: Role[] = ["OWNER", "BOARD", "MANAGER", "ADMIN", "GUARD"];

export const homeFor = (role: Role) =>
  role === "OWNER" ? "/home" : role === "BOARD" ? "/board" : role === "GUARD" ? "/frontdesk" : role === "INVESTOR" ? "/investor" : role === "LANDLORD" ? "/building-owner" : role === "CLIENT" ? "/green" : "/today";

/**
 * Demo site: anyone can open Admin with one tap, so the one-tap demo accounts (*.test) and every admin account
 * (Marc's included) can't be switched off or erased there. Otherwise one visitor could lock everyone else out.
 */
export const demoProtected = (u: { role: Role; email: string }) => demoMode() && (u.role === "ADMIN" || /\.test$/i.test(u.email));

export async function audit(userId: string | null, action: string, detail?: string) {
  await prisma.auditLog.create({ data: { userId, action, detail } });
}
