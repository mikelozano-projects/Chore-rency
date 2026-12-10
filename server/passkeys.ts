import type { Express, Request, Response } from "express";
import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse,
  type AuthenticationResponseJSON, type RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { and, eq, lte } from "drizzle-orm";
import { rateLimit } from "express-rate-limit";
import { api } from "@shared/routes";
import { passkeyChallenges, passkeys, type User } from "@shared/schema";
import { cookieOptions, hashToken, newToken, readToken, requestOrigin, requireParent, signIn } from "./auth";
import { db } from "./db";
import { storage } from "./storage";

const challengeCookie = "chore_passkey";
const challengeDuration = 5 * 60 * 1000;
type Purpose = "register" | "authenticate";

function relyingParty(req: Request) {
  const url = requestOrigin(req);
  if (!url || (url.protocol !== "https:" && url.hostname !== "localhost")) return undefined;
  return { rpID: url.hostname, origin: url.origin };
}

async function issueChallenge(
  req: Request, res: Response, purpose: Purpose, user: User, origin: string, challenge: string,
) {
  await db.delete(passkeyChallenges).where(lte(passkeyChallenges.expiresAt, new Date()));
  const token = newToken();
  await db.insert(passkeyChallenges).values({
    tokenHash: hashToken(token), challenge, purpose, userId: user.id, origin,
    expiresAt: new Date(Date.now() + challengeDuration),
  });
  res.cookie(challengeCookie, token, { ...cookieOptions(req), maxAge: challengeDuration });
}

async function consumeChallenge(req: Request, res: Response, purpose: Purpose, origin: string) {
  const token = readToken(req, challengeCookie);
  if (!token) return undefined;
  res.clearCookie(challengeCookie, cookieOptions(req));
  // DELETE … RETURNING makes verification single-use across requests and processes.
  const [entry] = await db.delete(passkeyChallenges)
    .where(eq(passkeyChallenges.tokenHash, hashToken(token))).returning();
  if (entry?.purpose === purpose && entry.origin === origin && entry.expiresAt > new Date()) return entry;
}

function parentCredentials(userId: number, rpID: string) {
  return db.select().from(passkeys).where(and(eq(passkeys.userId, userId), eq(passkeys.rpId, rpID)));
}

export function registerPasskeyRoutes(app: Express) {
  const paths = api.auth.passkeys;
  const limitOptions = rateLimit({ windowMs: 60_000, limit: 30 });

  app.post(paths.registerOptions, requireParent, limitOptions, async (req, res) => {
    const rp = relyingParty(req);
    if (!rp) return res.status(400).json({ message: "Passkeys need HTTPS or localhost." });
    const user = req.authUser!;
    const credentials = await parentCredentials(user.id, rp.rpID);
    const options = await generateRegistrationOptions({
      rpName: "Chore-rency", rpID: rp.rpID,
      userName: user.username, userID: new TextEncoder().encode(String(user.id)),
      attestationType: "none",
      excludeCredentials: credentials.map(({ id }) => ({ id })),
      authenticatorSelection: {
        authenticatorAttachment: "platform", residentKey: "preferred", userVerification: "required",
      },
    });
    await issueChallenge(req, res, "register", user, rp.origin, options.challenge);
    res.json(options);
  });

  app.post(paths.registerVerify, requireParent, async (req, res) => {
    const rp = relyingParty(req);
    if (!rp) return res.status(400).json({ message: "Passkeys need HTTPS or localhost." });
    const entry = await consumeChallenge(req, res, "register", rp.origin);
    if (entry?.userId !== req.authUser!.id) {
      return res.status(400).json({ message: "Registration expired. Start again." });
    }

    let result;
    try {
      result = await verifyRegistrationResponse({
        response: req.body as RegistrationResponseJSON, expectedChallenge: entry.challenge,
        expectedRPID: rp.rpID, expectedOrigin: rp.origin, requireUserVerification: true,
      });
    } catch {
      return res.status(400).json({ message: "Could not verify this passkey." });
    }
    if (!result.verified) return res.status(400).json({ message: "Could not verify this passkey." });
    const { id, publicKey, counter } = result.registrationInfo.credential;
    const [saved] = await db.insert(passkeys).values({
      id, userId: entry.userId, rpId: rp.rpID, publicKey: Buffer.from(publicKey).toString("base64url"), counter,
    }).onConflictDoNothing().returning({ id: passkeys.id });
    if (!saved) return res.status(409).json({ message: "This passkey is already registered." });
    res.status(201).json({ registered: true });
  });

  app.post(paths.unlockOptions, limitOptions, async (req, res) => {
    const rp = relyingParty(req);
    if (!rp) return res.status(400).json({ message: "Passkeys need HTTPS or localhost." });
    const username = req.body?.username;
    const user = typeof username === "string" ? await storage.getUserByUsername(username) : undefined;
    if (user?.role !== "parent") return res.status(404).json({ message: "Parent profile unavailable." });
    const credentials = await parentCredentials(user.id, rp.rpID);
    if (!credentials.length) {
      return res.status(404).json({ message: "No passkey is registered here. Enter your PIN to add one." });
    }
    const options = await generateAuthenticationOptions({
      rpID: rp.rpID, allowCredentials: credentials.map(({ id }) => ({ id })), userVerification: "required",
    });
    await issueChallenge(req, res, "authenticate", user, rp.origin, options.challenge);
    res.json(options);
  });

  app.post(paths.unlockVerify, async (req, res) => {
    const rp = relyingParty(req);
    if (!rp) return res.status(400).json({ message: "Passkeys need HTTPS or localhost." });
    const entry = await consumeChallenge(req, res, "authenticate", rp.origin);
    if (!entry) return res.status(400).json({ message: "Unlock expired. Start again or use your PIN." });
    const response = req.body as AuthenticationResponseJSON;
    const user = await storage.getUser(entry.userId);
    const [key] = typeof response?.id === "string" ? await db.select().from(passkeys)
      .where(and(eq(passkeys.id, response.id), eq(passkeys.userId, entry.userId), eq(passkeys.rpId, rp.rpID))) : [];
    if (user?.role !== "parent" || !key) return res.status(401).json({ message: "Passkey unavailable. Use your PIN." });

    let result;
    try {
      result = await verifyAuthenticationResponse({
        response, expectedChallenge: entry.challenge, expectedRPID: rp.rpID, expectedOrigin: rp.origin,
        credential: { id: key.id, publicKey: Buffer.from(key.publicKey, "base64url"), counter: key.counter },
        requireUserVerification: true,
      });
    } catch {
      return res.status(401).json({ message: "Passkey could not be verified. Use your PIN." });
    }
    if (!result.verified) return res.status(401).json({ message: "Passkey could not be verified. Use your PIN." });
    const [updated] = await db.update(passkeys).set({ counter: result.authenticationInfo.newCounter })
      .where(and(eq(passkeys.id, key.id), eq(passkeys.counter, key.counter))).returning({ id: passkeys.id });
    if (!updated) return res.status(409).json({ message: "Passkey changed. Try again." });
    await signIn(req, res, user);
  });
}
