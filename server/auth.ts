import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { Express, Request, RequestHandler, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { and, eq, gt, lte } from "drizzle-orm";
import { api } from "@shared/routes";
import { authSessions, users, type User } from "@shared/schema";
import { db } from "./db";
import { storage } from "./storage";

declare global {
  namespace Express {
    interface Request {
      authUser?: User;
    }
  }
}

const sessionCookie = "chore_session";
const sessionDuration = 12 * 60 * 60 * 1000;

export function publicUser({ password: _password, ...profile }: User) {
  return profile;
}

export function requestOrigin(req: Request) {
  const host = req.get("host");
  if (!host || !/^(?:[a-z0-9.-]+|\[[0-9a-f:]+\])(?::\d+)?$/i.test(host)) return undefined;
  try {
    return new URL(`${req.protocol}://${host}`);
  } catch {
    return undefined;
  }
}

export function readToken(req: Request, name: string) {
  const match = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${name}=([a-f0-9]{64})(?:;|$)`));
  return match?.[1];
}

export const newToken = () => randomBytes(32).toString("hex");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
export const cookieOptions = (req: Request) => ({
  httpOnly: true,
  sameSite: "strict" as const,
  secure: req.secure,
  path: "/",
});

async function revokeSession(req: Request) {
  const token = readToken(req, sessionCookie);
  if (token) await db.delete(authSessions).where(eq(authSessions.tokenHash, hashToken(token)));
}

export async function signIn(req: Request, res: Response, user: User) {
  await revokeSession(req);
  await db.delete(authSessions).where(lte(authSessions.expiresAt, new Date()));
  const token = newToken();
  await db.insert(authSessions).values({
    tokenHash: hashToken(token),
    userId: user.id,
    expiresAt: new Date(Date.now() + sessionDuration),
  });
  res.cookie(sessionCookie, token, { ...cookieOptions(req), maxAge: sessionDuration });
  res.json(publicUser(user));
}

export const requireParent: RequestHandler = (req, res, next) => {
  if (req.authUser?.role !== "parent") {
    res.status(403).json({ message: "Unlock the parent dashboard first." });
    return;
  }
  next();
};

export function registerAuth(app: Express) {
  app.use("/api", async (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const origin = req.get("origin");
    if (req.method !== "GET" && req.method !== "HEAD" && origin && origin !== requestOrigin(req)?.origin) {
      return res.status(403).json({ message: "Request must come from Chore-rency." });
    }
    const token = readToken(req, sessionCookie);
    if (token) {
      const [session] = await db.select({ user: users }).from(authSessions)
        .innerJoin(users, eq(users.id, authSessions.userId))
        .where(and(eq(authSessions.tokenHash, hashToken(token)), gt(authSessions.expiresAt, new Date())));
      req.authUser = session?.user;
    }
    next();
  });

  const limitPin = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { message: "Too many attempts. Try again in 15 minutes or use a passkey." },
  });

  app.post(api.auth.login.path, limitPin, async (req, res) => {
    const input = api.auth.login.input.safeParse(req.body);
    if (!input.success) return res.status(400).json({ message: "Invalid profile or PIN." });
    const { username, password } = input.data;
    const user = await storage.getUserByUsername(username);
    if (!user) return res.status(401).json({ message: "Invalid profile or PIN." });
    if (user.role === "parent") {
      const expected = Buffer.from(user.password ?? "");
      const actual = Buffer.from(password ?? "");
      if (!expected.length || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        return res.status(401).json({ message: "Incorrect PIN." });
      }
    }
    await signIn(req, res, user);
  });

  app.get(api.auth.session.path, (req, res) => {
    res.json(req.authUser ? publicUser(req.authUser) : null);
  });

  app.post(api.auth.logout.path, async (req, res) => {
    await revokeSession(req);
    res.clearCookie(sessionCookie, cookieOptions(req)).sendStatus(204);
  });

  app.get(api.auth.users.path, async (_req, res) => {
    res.json((await storage.getUsers()).map(publicUser));
  });
}
