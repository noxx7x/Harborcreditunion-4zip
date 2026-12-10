import crypto from "node:crypto";
import { eq, gt, and } from "drizzle-orm";
import { db } from "./db.js";
import { users, sessions } from "../shared/schema.js";

export const SESSION_COOKIE_NAME = "cashplus_session";
export const VALID_ROLES = new Set(["Administrator", "Editor"]);

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const REMEMBER_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function getSessionSecret() {
  if (process.env.SESSION_SECRET) {
    return process.env.SESSION_SECRET;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET environment variable must be set in production.");
  }
  return "cashplus-dev-fallback-secret";
}

export function assertAuthConfig() {
  getSessionSecret();
}

export function generateInviteToken() {
  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  return { rawToken, tokenHash, expiresAt };
}

export function hashInviteToken(rawToken) {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(`invite:${String(rawToken || "")}`)
    .digest("hex");
}

export function verifyInviteToken(rawToken, storedHash) {
  if (!rawToken || !storedHash || typeof storedHash !== "string") return false;
  try {
    const computed = Buffer.from(hashInviteToken(rawToken), "hex");
    const expected = Buffer.from(storedHash, "hex");
    if (computed.length !== expected.length) return false;
    return crypto.timingSafeEqual(computed, expected);
  } catch {
    return false;
  }
}

export function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function generateTemporaryPassword() {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;
  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];
  for (let i = chars.length; i < 16; i++) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== "string") return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashSessionToken(rawToken) {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(String(rawToken))
    .digest("hex");
}

export function serializeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: row.createdAt,
  };
}

export function parseCookies(req) {
  const header = req.headers?.cookie;
  if (!header) return {};
  const cookies = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(val);
    } catch {
      cookies[key] = val;
    }
  }
  return cookies;
}

function isSecureRequest(req) {
  if (process.env.NODE_ENV === "production") return true;
  const proto = req.headers?.["x-forwarded-proto"];
  if (typeof proto === "string" && proto.split(",")[0].trim() === "https") {
    return true;
  }
  return Boolean(req.secure);
}

export function setSessionCookie(req, res, rawToken, expiresAt) {
  const maxAgeSec = Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSec}`,
  ];
  if (isSecureRequest(req)) {
    parts.push("Secure");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

export function clearSessionCookie(req, res) {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Max-Age=0",
  ];
  if (isSecureRequest(req)) {
    parts.push("Secure");
  }
  res.setHeader("Set-Cookie", parts.join("; "));
}

export async function createSession(userId, rememberMe = false, executor = db) {
  const rawToken = crypto.randomBytes(32).toString("hex");
  const sessionId = hashSessionToken(rawToken);
  const ttl = rememberMe ? REMEMBER_TTL_MS : DEFAULT_TTL_MS;
  const expiresAt = new Date(Date.now() + ttl);

  await executor.insert(sessions).values({
    id: sessionId,
    userId,
    expiresAt,
  });

  return { rawToken, sessionId, expiresAt };
}

export async function deleteSessionById(sessionId, executor = db) {
  if (!sessionId) return;
  await executor.delete(sessions).where(eq(sessions.id, sessionId));
}

export async function deleteUserSessions(userId, executor = db) {
  if (!userId) return 0;
  const deleted = await executor
    .delete(sessions)
    .where(eq(sessions.userId, userId))
    .returning({ id: sessions.id });
  return deleted.length;
}

export async function attachAuth(req, _res, next) {
  try {
    req.user = null;
    req.sessionId = null;

    const cookies = parseCookies(req);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (!rawToken) return next();

    const sessionId = hashSessionToken(rawToken);
    const now = new Date();
    const rows = await db
      .select({
        sessionId: sessions.id,
        expiresAt: sessions.expiresAt,
        user: users,
      })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, now)))
      .limit(1);

    if (rows.length === 0) {
      return next();
    }

    const row = rows[0];
    if (row.user.status !== "Active") {
      return next();
    }

    req.user = serializeUser(row.user);
    req.sessionId = row.sessionId;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: "Please sign in to access the Admin Studio." });
  }
  return next();
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: "Please sign in to access the Admin Studio." });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: "Administrator access is required for this action.",
      });
    }
    return next();
  };
}
