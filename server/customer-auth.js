import crypto from "node:crypto";
import express from "express";
import { eq } from "drizzle-orm";
import { db } from "./db.js";
import { sessions, users } from "../shared/schema.js";
import {
  createSession,
  hashPassword,
  normalizeEmail,
  serializeUser,
  setSessionCookie,
  verifyPassword,
} from "./auth.js";

const router = express.Router();
const CUSTOMER_ROLE = "Customer";
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_FAILURES = 10;
const loginFailures = new Map();

function getLoginBucket(req, email) {
  const key = `${req.ip || req.socket?.remoteAddress || "unknown"}:${email}`;
  const now = Date.now();
  const current = loginFailures.get(key);
  if (!current || current.expiresAt <= now) {
    const fresh = { count: 0, expiresAt: now + LOGIN_WINDOW_MS };
    loginFailures.set(key, fresh);
    return fresh;
  }
  return current;
}

function validEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post("/register", async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");

    if (!name || name.length > 100) {
      return res.status(400).json({ error: "Enter a name between 1 and 100 characters." });
    }
    if (!validEmail(email)) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: "Password must be between 8 and 128 characters." });
    }

    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing) {
      return res.status(409).json({ error: "An account with that email already exists. Sign in instead." });
    }

    const id = `customer-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const { user, rawToken, expiresAt } = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(users)
        .values({
          id,
          name,
          email,
          passwordHash: hashPassword(password),
          role: CUSTOMER_ROLE,
          status: "Active",
        })
        .returning();
      const session = await createSession(created.id, false, tx);
      return { user: created, ...session };
    });

    setSessionCookie(req, res, rawToken, expiresAt);
    res.status(201).json({ user: serializeUser(user) });
  } catch (err) {
    if (err?.code === "23505") {
      return res.status(409).json({ error: "An account with that email already exists. Sign in instead." });
    }
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    if (!validEmail(email) || !password || password.length > 128) {
      return res.status(400).json({ error: "Enter your email address and password." });
    }

    const bucket = getLoginBucket(req, email);
    if (bucket.count >= MAX_LOGIN_FAILURES) {
      const retryAfterSec = Math.max(1, Math.ceil((bucket.expiresAt - Date.now()) / 1000));
      res.setHeader("Retry-After", String(retryAfterSec));
      return res.status(429).json({ error: "Too many sign-in attempts. Try again in a few minutes." });
    }

    const [userRow] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (
      !userRow ||
      userRow.role !== CUSTOMER_ROLE ||
      userRow.status !== "Active" ||
      !verifyPassword(password, userRow.passwordHash)
    ) {
      bucket.count += 1;
      return res.status(401).json({ error: "Invalid email or password." });
    }

    loginFailures.delete(`${req.ip || req.socket?.remoteAddress || "unknown"}:${email}`);

    if (req.sessionId) {
      await db.delete(sessions).where(eq(sessions.id, req.sessionId));
    }

    const { rawToken, expiresAt } = await createSession(userRow.id);
    setSessionCookie(req, res, rawToken, expiresAt);
    res.json({ user: serializeUser(userRow) });
  } catch (err) {
    next(err);
  }
});

export default router;
