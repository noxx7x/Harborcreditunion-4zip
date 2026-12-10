import crypto from "node:crypto";
import express from "express";
import multer from "multer";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "./db.js";
import {
  pages,
  templates,
  navigationLinks,
  siteSettings,
  activities,
  deployments,
  mediaAssets,
  users,
  pageViews,
} from "../shared/schema.js";
import {
  VALID_ROLES,
  normalizeEmail,
  hashPassword,
  verifyPassword,
  generateTemporaryPassword,
  generateInviteToken,
  verifyInviteToken,
  serializeUser,
  setSessionCookie,
  clearSessionCookie,
  createSession,
  deleteSessionById,
  deleteUserSessions,
  attachAuth,
  requireAuth,
  requireRole,
  parseCookies,
  getSessionSecret,
} from "./auth.js";
import customerAuthRouter from "./customer-auth.js";

const router = express.Router();

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/avif",
  "image/svg+xml",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB
  },
  fileFilter(_req, file, cb) {
    if (ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      const err = new Error(
        "Unsupported file type. Please upload a PNG, JPEG, GIF, WebP, AVIF, or SVG image."
      );
      err.status = 400;
      cb(err);
    }
  },
});

function serializeNav(row) {
  return {
    id: row.id,
    label: row.label,
    href: row.href,
    enabled: row.enabled,
    order: row.sortOrder,
    createdAt: row.createdAt,
  };
}

function serializeMedia(row) {
  return {
    id: row.id,
    name: row.name,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    url: `/api/media/${row.id}/file`,
    createdAt: row.createdAt,
  };
}

function serializeDeployment(row, includeSnapshot = false) {
  const base = {
    id: row.id,
    name: row.name,
    hash: row.hash,
    publishedPagesCount: row.publishedPagesCount,
    createdAt: row.createdAt,
  };
  if (includeSnapshot) {
    base.snapshot = row.snapshot || { pages: [], navigation: [], settings: null };
  }
  return base;
}

function toValidDate(value, fallback) {
  if (!value) return fallback;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? fallback : d;
}

function normalizeSlug(raw) {
  const cleaned = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9/-]+/g, "-")
    .replace(/\/+/g, "/")
    .replace(/^-+|-+$/g, "");
  if (!cleaned || cleaned === "/") return "/";
  const withLeading = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
  return withLeading.replace(/\/+$/, "") || "/";
}

async function ensureUniqueSlug(desiredSlug, excludeId = null) {
  const base = normalizeSlug(desiredSlug);
  const existing = await db.select({ id: pages.id, slug: pages.slug }).from(pages);
  const taken = new Set(
    existing.filter((p) => p.id !== excludeId).map((p) => p.slug)
  );
  if (!taken.has(base)) return base;
  let counter = 2;
  while (taken.has(`${base}-${counter}`)) {
    counter += 1;
  }
  return `${base}-${counter}`;
}

const VISITOR_COOKIE_NAME = "cashplus_vid";
const VISITOR_COOKIE_MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30 days
const VIEW_COOLDOWN_MS = 30 * 60 * 1000; // 30 minutes

function hashVisitorValue(prefix, raw) {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(`${prefix}:${String(raw || "")}`)
    .digest("hex");
}

function isSecureCookieRequest(req) {
  if (process.env.NODE_ENV === "production") return true;
  const proto = req.headers?.["x-forwarded-proto"];
  if (typeof proto === "string" && proto.split(",")[0].trim() === "https") {
    return true;
  }
  return Boolean(req.secure);
}

function setVisitorCookie(req, res, rawToken) {
  const parts = [
    `${VISITOR_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${VISITOR_COOKIE_MAX_AGE_SEC}`,
  ];
  if (isSecureCookieRequest(req)) {
    parts.push("Secure");
  }
  res.append("Set-Cookie", parts.join("; "));
}

function buildRecentViewHistory(viewRows, days = 7) {
  const countsByDate = new Map();
  for (const row of viewRows) {
    if (!row?.createdAt) continue;
    const key = new Date(row.createdAt).toISOString().slice(0, 10);
    countsByDate.set(key, (countsByDate.get(key) || 0) + 1);
  }

  const history = [];
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 24 * 60 * 60 * 1000);
    const dateKey = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      timeZone: "UTC",
    });
    history.push({
      date: dateKey,
      label,
      views: countsByDate.get(dateKey) || 0,
    });
  }
  return history;
}

// Disable caching on JSON API routes (media binary route sets its own immutable cache header)
router.use((req, res, next) => {
  if (!req.path.endsWith("/file")) {
    res.setHeader("Cache-Control", "no-store");
  }
  next();
});

router.use(attachAuth);
const requireTeam = requireRole(...VALID_ROLES);
const isTeamUser = (user) => Boolean(user && VALID_ROLES.has(user.role));
router.use("/customer-auth", customerAuthRouter);

// Authentication
router.get("/auth/me", (req, res) => {
  res.json({ user: req.user || null });
});

router.post("/auth/login", async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    const rememberMe = Boolean(req.body?.rememberMe);

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." });
    }

    const [userRow] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!userRow || !VALID_ROLES.has(userRow.role) || userRow.status !== "Active" || !verifyPassword(password, userRow.passwordHash)) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    if (req.sessionId) {
      await deleteSessionById(req.sessionId);
    }

    const { rawToken, expiresAt } = await createSession(userRow.id, rememberMe);
    setSessionCookie(req, res, rawToken, expiresAt);

    res.json({ user: serializeUser(userRow) });
  } catch (err) {
    next(err);
  }
});

router.post("/auth/register", async (req, res, next) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || "");
    const inviteToken = String(req.body?.inviteToken || "").trim();

    if (!name) {
      return res.status(400).json({ error: "Full name is required." });
    }
    if (!email || !email.includes("@")) {
      return res.status(400).json({ error: "A valid email address is required." });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters." });
    }
    if (!inviteToken) {
      return res.status(403).json({
        error: "An invitation code from an Administrator is required to create an Admin Studio account.",
      });
    }

    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const now = new Date();

    const isValidInvite =
      existing &&
      existing.status === "Invited" &&
      existing.inviteTokenHash &&
      existing.inviteExpiresAt &&
      new Date(existing.inviteExpiresAt) > now &&
      verifyInviteToken(inviteToken, existing.inviteTokenHash);

    if (!isValidInvite) {
      return res.status(403).json({
        error: "Invalid or expired invitation code. Ask an Administrator for a new invite link.",
      });
    }

    // Activate invited account, preserving the invited role and consuming the single-use token
    const [userRow] = await db
      .update(users)
      .set({
        name,
        passwordHash: hashPassword(password),
        status: "Active",
        inviteTokenHash: null,
        inviteExpiresAt: null,
        updatedAt: now,
      })
      .where(eq(users.id, existing.id))
      .returning();

    if (req.sessionId) {
      await deleteSessionById(req.sessionId);
    }

    const { rawToken, expiresAt } = await createSession(userRow.id, false);
    setSessionCookie(req, res, rawToken, expiresAt);

    res.status(201).json({ user: serializeUser(userRow) });
  } catch (err) {
    next(err);
  }
});

router.post("/auth/logout", async (req, res, next) => {
  try {
    if (req.sessionId) {
      await deleteSessionById(req.sessionId);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post("/auth/change-password", requireAuth, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || "");
    const newPassword = String(req.body?.newPassword || "");

    if (!currentPassword) {
      return res.status(400).json({ error: "Current password is required." });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters." });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({ error: "New password must be different from your current password." });
    }

    const [userRow] = await db.select().from(users).where(eq(users.id, req.user.id)).limit(1);
    if (!userRow || userRow.status !== "Active" || !verifyPassword(currentPassword, userRow.passwordHash)) {
      return res.status(400).json({ error: "Current password is incorrect." });
    }

    const now = new Date();
    const { updated, rawToken, expiresAt } = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(users)
        .set({
          passwordHash: hashPassword(newPassword),
          updatedAt: now,
        })
        .where(eq(users.id, userRow.id))
        .returning();

      await deleteUserSessions(userRow.id, tx);
      const session = await createSession(userRow.id, false, tx);
      return { updated: row, ...session };
    });

    setSessionCookie(req, res, rawToken, expiresAt);
    res.json({ ok: true, user: serializeUser(updated) });
  } catch (err) {
    next(err);
  }
});

// Workspace user management (Administrator only)
router.get("/users", requireRole("Administrator"), async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(users)
      .where(inArray(users.role, [...VALID_ROLES]))
      .orderBy(asc(users.createdAt));
    res.json(rows.map(serializeUser));
  } catch (err) {
    next(err);
  }
});

router.post("/users", requireRole("Administrator"), async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const rawName = String(req.body?.name || "").trim();
    const role = VALID_ROLES.has(req.body?.role) ? req.body.role : "Editor";

    if (!email || !email.includes("@")) {
      return res.status(400).json({ error: "A valid email address is required." });
    }

    const name = rawName || email.split("@")[0];
    const [existing] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing) {
      return res.status(409).json({ error: "A workspace user with this email already exists." });
    }

    const id = `usr-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const { rawToken, tokenHash, expiresAt } = generateInviteToken();
    const [created] = await db
      .insert(users)
      .values({
        id,
        name,
        email,
        passwordHash: null,
        role,
        status: "Invited",
        inviteTokenHash: tokenHash,
        inviteExpiresAt: expiresAt,
      })
      .returning();

    res.status(201).json({
      ...serializeUser(created),
      inviteToken: rawToken,
      inviteExpiresAt: expiresAt,
      invitePath: `/register?invite=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(email)}`,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/users/:id/reinvite", requireRole("Administrator"), async (req, res, next) => {
  try {
    const { id } = req.params;
    const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "User not found." });
    }
    if (target.status !== "Invited") {
      return res.status(400).json({ error: "Only invited users can receive a new invitation code." });
    }

    const { rawToken, tokenHash, expiresAt } = generateInviteToken();
    const [updated] = await db
      .update(users)
      .set({
        inviteTokenHash: tokenHash,
        inviteExpiresAt: expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();

    res.json({
      ...serializeUser(updated),
      inviteToken: rawToken,
      inviteExpiresAt: expiresAt,
      invitePath: `/register?invite=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(updated.email)}`,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/users/:id/reset-password", requireRole("Administrator"), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      return res.status(400).json({
        error: "Use the Change password form in Settings to update your own password.",
      });
    }

    const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "User not found." });
    }
    if (target.status !== "Active") {
      return res.status(400).json({
        error: "Only active team members can have their password reset. Generate a new invite link instead.",
      });
    }

    const temporaryPassword = generateTemporaryPassword();
    const now = new Date();

    const { updated, sessionsRevoked } = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(users)
        .set({
          passwordHash: hashPassword(temporaryPassword),
          updatedAt: now,
        })
        .where(eq(users.id, id))
        .returning();

      const revoked = await deleteUserSessions(id, tx);
      return { updated: row, sessionsRevoked: revoked };
    });

    res.json({
      ...serializeUser(updated),
      temporaryPassword,
      sessionsRevoked,
    });
  } catch (err) {
    next(err);
  }
});

router.patch("/users/:id", requireRole("Administrator"), async (req, res, next) => {
  try {
    const { id } = req.params;
    const role = req.body?.role;
    if (!VALID_ROLES.has(role)) {
      return res.status(400).json({ error: "Role must be Administrator or Editor." });
    }

    const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "User not found." });
    }

    if (target.id === req.user.id && role !== "Administrator") {
      return res.status(400).json({ error: "You cannot demote your own administrator account." });
    }

    if (target.role === "Administrator" && target.status === "Active" && role !== "Administrator") {
      const allUsers = await db.select().from(users);
      const activeAdmins = allUsers.filter(
        (u) => u.role === "Administrator" && u.status === "Active"
      );
      if (activeAdmins.length <= 1) {
        return res.status(400).json({ error: "At least one active administrator is required." });
      }
    }

    const [updated] = await db
      .update(users)
      .set({ role, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    res.json(serializeUser(updated));
  } catch (err) {
    next(err);
  }
});

router.delete("/users/:id", requireRole("Administrator"), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (id === req.user.id) {
      return res.status(400).json({ error: "You cannot remove your own account." });
    }

    const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!target) {
      return res.status(404).json({ error: "User not found." });
    }

    if (target.role === "Administrator" && target.status === "Active") {
      const allUsers = await db.select().from(users);
      const activeAdmins = allUsers.filter(
        (u) => u.role === "Administrator" && u.status === "Active"
      );
      if (activeAdmins.length <= 1) {
        return res.status(400).json({ error: "At least one active administrator is required." });
      }
    }

    await db.delete(users).where(eq(users.id, id));
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

// Full CMS state bootstrap (public visitors receive published pages, navigation, and settings only)
router.get("/cms", async (req, res, next) => {
  try {
    const isAuthed = isTeamUser(req.user);

    const [pageRows, navRows, settingsRows] = await Promise.all([
      db.select().from(pages).orderBy(asc(pages.sortOrder), asc(pages.createdAt)),
      db
        .select()
        .from(navigationLinks)
        .orderBy(asc(navigationLinks.sortOrder), asc(navigationLinks.createdAt)),
      db.select().from(siteSettings).where(eq(siteSettings.id, "default")).limit(1),
    ]);

    let templateRows = [];
    let activityRows = [];
    let deploymentRows = [];
    let viewHistory = [];

    if (isAuthed) {
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setUTCHours(0, 0, 0, 0);
      sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

      let recentViewRows = [];
      [templateRows, activityRows, deploymentRows, recentViewRows] = await Promise.all([
        db.select().from(templates).orderBy(asc(templates.sortOrder), asc(templates.createdAt)),
        db.select().from(activities).orderBy(desc(activities.createdAt)).limit(20),
        db
          .select({
            id: deployments.id,
            name: deployments.name,
            hash: deployments.hash,
            publishedPagesCount: deployments.publishedPagesCount,
            createdAt: deployments.createdAt,
          })
          .from(deployments)
          .orderBy(desc(deployments.createdAt))
          .limit(50),
        db
          .select({ createdAt: pageViews.createdAt })
          .from(pageViews)
          .where(gte(pageViews.createdAt, sevenDaysAgo)),
      ]);
      viewHistory = buildRecentViewHistory(recentViewRows, 7);
    }

    const settings = settingsRows[0] || {
      id: "default",
      siteName: "CashPlus",
      accent: "#4f46e5",
      description: "Everyday money, made clearer.",
    };

    const visiblePages = isAuthed
      ? pageRows
      : pageRows.filter((p) => p.status === "Published");

    res.json({
      user: req.user || null,
      pages: visiblePages,
      templates: templateRows,
      navigation: navRows.map(serializeNav),
      settings: {
        siteName: settings.siteName,
        accent: settings.accent,
        description: settings.description,
      },
      activities: activityRows,
      deployments: deploymentRows.map(serializeDeployment),
      viewHistory,
    });
  } catch (err) {
    next(err);
  }
});

// Pages
router.post("/pages/view", async (req, res, next) => {
  try {
    // Do not count visits from authenticated Admin Studio users previewing the site
    if (isTeamUser(req.user)) {
      return res.json({ counted: false, reason: "authenticated_admin" });
    }

    const rawSlug = req.body?.slug;
    const rawPageId = req.body?.pageId;

    if (!rawSlug && !rawPageId) {
      return res.status(400).json({ error: "Page slug or pageId is required." });
    }

    let matchedPage = null;
    if (rawPageId) {
      const [row] = await db
        .select({ id: pages.id, slug: pages.slug, status: pages.status, views: pages.views })
        .from(pages)
        .where(eq(pages.id, String(rawPageId)))
        .limit(1);
      matchedPage = row || null;
    } else {
      const slug = normalizeSlug(rawSlug);
      const [row] = await db
        .select({ id: pages.id, slug: pages.slug, status: pages.status, views: pages.views })
        .from(pages)
        .where(eq(pages.slug, slug))
        .limit(1);
      matchedPage = row || null;
    }

    if (!matchedPage || matchedPage.status !== "Published") {
      return res.json({ counted: false, reason: "not_published" });
    }

    const cookies = parseCookies(req);
    const cookieToken = cookies[VISITOR_COOKIE_NAME];
    const hasValidCookie = typeof cookieToken === "string" && cookieToken.length >= 8 && cookieToken.length <= 128;

    const ip = req.ip || req.socket?.remoteAddress || "unknown";
    const ua = String(req.headers["user-agent"] || "unknown").slice(0, 256);
    const fpKey = hashVisitorValue("fp", `${ip}|${ua}`);

    let lookupKeys;
    let storeKey;
    if (hasValidCookie) {
      const vidKey = hashVisitorValue("vid", cookieToken);
      lookupKeys = [vidKey, fpKey];
      storeKey = vidKey;
    } else {
      const newToken = crypto.randomBytes(16).toString("hex");
      setVisitorCookie(req, res, newToken);
      lookupKeys = [fpKey];
      storeKey = fpKey;
    }

    const cutoff = new Date(Date.now() - VIEW_COOLDOWN_MS);
    const recent = await db
      .select({ id: pageViews.id })
      .from(pageViews)
      .where(
        and(
          eq(pageViews.pageId, matchedPage.id),
          inArray(pageViews.visitorKey, lookupKeys),
          gte(pageViews.createdAt, cutoff)
        )
      )
      .limit(1);

    if (recent.length > 0) {
      return res.json({
        counted: false,
        reason: "recent_view",
        pageId: matchedPage.id,
        slug: matchedPage.slug,
        views: matchedPage.views,
      });
    }

    const updated = await db.transaction(async (tx) => {
      await tx.insert(pageViews).values({
        id: `pv-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
        pageId: matchedPage.id,
        visitorKey: storeKey,
      });

      const [row] = await tx
        .update(pages)
        .set({ views: sql`${pages.views} + 1` })
        .where(eq(pages.id, matchedPage.id))
        .returning({ id: pages.id, slug: pages.slug, views: pages.views });

      return row;
    });

    res.json({
      counted: true,
      pageId: updated.id,
      slug: updated.slug,
      views: updated.views,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/pages", async (req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(pages)
      .orderBy(asc(pages.sortOrder), asc(pages.createdAt));
    res.json(isTeamUser(req.user) ? rows : rows.filter((p) => p.status === "Published"));
  } catch (err) {
    next(err);
  }
});

router.post("/pages", requireTeam, async (req, res, next) => {
  try {
    const { title, slug, template, status, content } = req.body || {};
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle) {
      return res.status(400).json({ error: "Page title is required." });
    }

    const id = `p${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const rawSlug =
      slug ||
      "/" +
        cleanTitle
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
    const uniqueSlug = await ensureUniqueSlug(rawSlug || `/page-${Date.now()}`);

    const existing = await db.select({ sortOrder: pages.sortOrder }).from(pages);
    const maxOrder = existing.reduce((m, r) => Math.max(m, r.sortOrder || 0), 0);

    const newPage = {
      id,
      slug: uniqueSlug,
      title: cleanTitle,
      status: status === "Published" ? "Published" : "Draft",
      template: String(template || "Editorial landing"),
      views: 0,
      sortOrder: maxOrder + 1,
      content: content || {
        headline: cleanTitle,
        description: "Add a short page description in the visual builder.",
        sections: [],
      },
      updatedAt: new Date(),
    };

    const [created] = await db.insert(pages).values(newPage).returning();
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch("/pages/:id", requireTeam, async (req, res, next) => {
  try {
    const { id } = req.params;
    const [existing] = await db.select().from(pages).where(eq(pages.id, id)).limit(1);
    if (!existing) {
      return res.status(404).json({ error: "Page not found." });
    }

    const updates = { updatedAt: new Date() };
    if (req.body.title !== undefined) {
      const cleanTitle = String(req.body.title).trim();
      if (!cleanTitle) {
        return res.status(400).json({ error: "Page title cannot be empty." });
      }
      updates.title = cleanTitle;
    }
    if (req.body.slug !== undefined && id !== "home") {
      updates.slug = await ensureUniqueSlug(req.body.slug, id);
    }
    if (req.body.status !== undefined) {
      updates.status = req.body.status === "Published" ? "Published" : "Draft";
    }
    if (req.body.template !== undefined) {
      updates.template = String(req.body.template);
    }
    if (req.body.content !== undefined && typeof req.body.content === "object") {
      updates.content = req.body.content;
    }

    const [updated] = await db
      .update(pages)
      .set(updates)
      .where(eq(pages.id, id))
      .returning();

    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.delete("/pages/:id", requireRole("Administrator"), async (req, res, next) => {
  try {
    const { id } = req.params;
    if (id === "home") {
      return res.status(400).json({ error: "The Home page cannot be deleted." });
    }
    const deleted = await db
      .delete(pages)
      .where(eq(pages.id, id))
      .returning({ id: pages.id });
    if (deleted.length === 0) {
      return res.status(404).json({ error: "Page not found." });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

// Templates
router.get("/templates", requireTeam, async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(templates)
      .orderBy(asc(templates.sortOrder), asc(templates.createdAt));
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Navigation links
router.get("/navigation", async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(navigationLinks)
      .orderBy(asc(navigationLinks.sortOrder), asc(navigationLinks.createdAt));
    res.json(rows.map(serializeNav));
  } catch (err) {
    next(err);
  }
});

router.post("/navigation", requireTeam, async (req, res, next) => {
  try {
    const label = String(req.body?.label || "").trim();
    const href = String(req.body?.href || "/about").trim() || "/about";
    if (!label) {
      return res.status(400).json({ error: "Navigation label is required." });
    }

    const existing = await db
      .select({ sortOrder: navigationLinks.sortOrder })
      .from(navigationLinks);
    const maxOrder = existing.reduce((m, r) => Math.max(m, r.sortOrder || 0), -1);

    const [created] = await db
      .insert(navigationLinks)
      .values({
        id: `nav-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
        label,
        href,
        enabled: req.body?.enabled !== false,
        sortOrder: maxOrder + 1,
      })
      .returning();

    res.status(201).json(serializeNav(created));
  } catch (err) {
    next(err);
  }
});

router.put("/navigation/reorder", requireTeam, async (req, res, next) => {
  try {
    const { orderedIds } = req.body || {};
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return res.status(400).json({ error: "orderedIds array is required." });
    }

    await db.transaction(async (tx) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await tx
          .update(navigationLinks)
          .set({ sortOrder: i })
          .where(eq(navigationLinks.id, String(orderedIds[i])));
      }
    });

    const rows = await db
      .select()
      .from(navigationLinks)
      .orderBy(asc(navigationLinks.sortOrder), asc(navigationLinks.createdAt));
    res.json(rows.map(serializeNav));
  } catch (err) {
    next(err);
  }
});

router.patch("/navigation/:id", requireTeam, async (req, res, next) => {
  try {
    const { id } = req.params;
    const updates = {};
    if (req.body.label !== undefined) updates.label = String(req.body.label).trim();
    if (req.body.href !== undefined) updates.href = String(req.body.href).trim();
    if (req.body.enabled !== undefined) updates.enabled = Boolean(req.body.enabled);
    if (req.body.order !== undefined) updates.sortOrder = Number(req.body.order);

    const [updated] = await db
      .update(navigationLinks)
      .set(updates)
      .where(eq(navigationLinks.id, id))
      .returning();

    if (!updated) {
      return res.status(404).json({ error: "Navigation link not found." });
    }
    res.json(serializeNav(updated));
  } catch (err) {
    next(err);
  }
});

router.delete("/navigation/:id", requireTeam, async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await db
      .delete(navigationLinks)
      .where(eq(navigationLinks.id, id))
      .returning({ id: navigationLinks.id });
    if (deleted.length === 0) {
      return res.status(404).json({ error: "Navigation link not found." });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

// Site settings
router.get("/settings", async (_req, res, next) => {
  try {
    const [row] = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.id, "default"))
      .limit(1);
    res.json(
      row
        ? {
            siteName: row.siteName,
            accent: row.accent,
            description: row.description,
          }
        : {
            siteName: "CashPlus",
            accent: "#4f46e5",
            description: "Everyday money, made clearer.",
          }
    );
  } catch (err) {
    next(err);
  }
});

router.put("/settings", requireRole("Administrator"), async (req, res, next) => {
  try {
    const siteName = String(req.body?.siteName || "CashPlus").trim() || "CashPlus";
    const accent = String(req.body?.accent || "#4f46e5").trim() || "#4f46e5";
    const description = String(req.body?.description || "").trim();

    const [saved] = await db
      .insert(siteSettings)
      .values({
        id: "default",
        siteName,
        accent,
        description,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteSettings.id,
        set: {
          siteName,
          accent,
          description,
          updatedAt: new Date(),
        },
      })
      .returning();

    res.json({
      siteName: saved.siteName,
      accent: saved.accent,
      description: saved.description,
    });
  } catch (err) {
    next(err);
  }
});

// Activities
router.get("/activities", requireTeam, async (_req, res, next) => {
  try {
    const rows = await db
      .select()
      .from(activities)
      .orderBy(desc(activities.createdAt))
      .limit(20);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post("/activities", requireTeam, async (req, res, next) => {
  try {
    const label = String(req.body?.label || "").trim();
    const actor = req.user?.name || String(req.body?.actor || "You").trim() || "You";
    if (!label) {
      return res.status(400).json({ error: "Activity label is required." });
    }
    const [created] = await db
      .insert(activities)
      .values({
        id: `a-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
        label,
        actor,
      })
      .returning();
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Deployments (snapshots)
router.get("/deployments", requireTeam, async (_req, res, next) => {
  try {
    const rows = await db
      .select({
        id: deployments.id,
        name: deployments.name,
        hash: deployments.hash,
        publishedPagesCount: deployments.publishedPagesCount,
        createdAt: deployments.createdAt,
      })
      .from(deployments)
      .orderBy(desc(deployments.createdAt))
      .limit(50);
    res.json(rows.map(serializeDeployment));
  } catch (err) {
    next(err);
  }
});

router.post("/deployments", requireTeam, async (req, res, next) => {
  try {
    const [pageRows, navRows, settingsRows] = await Promise.all([
      db.select().from(pages).orderBy(asc(pages.sortOrder), asc(pages.createdAt)),
      db
        .select()
        .from(navigationLinks)
        .orderBy(asc(navigationLinks.sortOrder), asc(navigationLinks.createdAt)),
      db.select().from(siteSettings).where(eq(siteSettings.id, "default")).limit(1),
    ]);

    const publishedPages = pageRows.filter((p) => p.status === "Published");
    const hash = `cp-${crypto.randomBytes(3).toString("hex")}`;
    const name =
      String(req.body?.name || "").trim() ||
      `Snapshot · ${new Date().toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })}`;

    const snapshot = {
      pages: publishedPages,
      navigation: navRows.map(serializeNav),
      settings: settingsRows[0] || null,
    };

    const [created] = await db
      .insert(deployments)
      .values({
        id: `dep-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
        name,
        hash,
        publishedPagesCount: publishedPages.length,
        snapshot,
      })
      .returning();

    res.status(201).json(serializeDeployment(created));
  } catch (err) {
    next(err);
  }
});

router.get("/deployments/:id", requireTeam, async (req, res, next) => {
  try {
    const { id } = req.params;
    const [row] = await db
      .select()
      .from(deployments)
      .where(eq(deployments.id, id))
      .limit(1);

    if (!row) {
      return res.status(404).json({ error: "Deployment snapshot not found." });
    }

    res.json(serializeDeployment(row, true));
  } catch (err) {
    next(err);
  }
});

router.post("/deployments/:id/restore", requireTeam, async (req, res, next) => {
  try {
    const { id } = req.params;
    const [deployment] = await db
      .select()
      .from(deployments)
      .where(eq(deployments.id, id))
      .limit(1);

    if (!deployment) {
      return res.status(404).json({ error: "Deployment snapshot not found." });
    }

    const snapshot = deployment.snapshot;
    if (!snapshot || typeof snapshot !== "object") {
      return res.status(400).json({ error: "Snapshot data is missing or invalid." });
    }

    const snapshotPages = Array.isArray(snapshot.pages) ? snapshot.pages : [];
    const snapshotNav = Array.isArray(snapshot.navigation) ? snapshot.navigation : [];
    const snapshotSettings =
      snapshot.settings && typeof snapshot.settings === "object" ? snapshot.settings : null;

    const now = new Date();
    const actor = req.user?.name || "Team";

    const restored = await db.transaction(async (tx) => {
      await tx.delete(pages);
      const seenPageIds = new Set();
      const seenSlugs = new Set();

      for (let i = 0; i < snapshotPages.length; i++) {
        const p = snapshotPages[i] || {};
        let pageId = String(p.id || `p-restored-${i}-${crypto.randomBytes(2).toString("hex")}`);
        if (seenPageIds.has(pageId)) {
          pageId = `${pageId}-${i}`;
        }
        seenPageIds.add(pageId);

        let slug = normalizeSlug(p.slug || `/page-${i + 1}`);
        if (seenSlugs.has(slug)) {
          let suffix = 2;
          while (seenSlugs.has(`${slug}-${suffix}`)) suffix += 1;
          slug = `${slug}-${suffix}`;
        }
        seenSlugs.add(slug);

        const title = String(p.title || "Untitled").trim() || "Untitled";
        const content =
          p.content && typeof p.content === "object"
            ? p.content
            : { headline: title, description: "", sections: [] };

        await tx.insert(pages).values({
          id: pageId,
          slug,
          title,
          status: p.status === "Published" ? "Published" : "Draft",
          template: String(p.template || "Editorial landing"),
          views: Number.isFinite(Number(p.views)) ? Number(p.views) : 0,
          content,
          sortOrder: Number.isFinite(Number(p.sortOrder)) ? Number(p.sortOrder) : i,
          createdAt: toValidDate(p.createdAt, now),
          updatedAt: now,
        });
      }

      await tx.delete(navigationLinks);
      const seenNavIds = new Set();

      for (let i = 0; i < snapshotNav.length; i++) {
        const n = snapshotNav[i] || {};
        let navId = String(n.id || `nav-restored-${i}-${crypto.randomBytes(2).toString("hex")}`);
        if (seenNavIds.has(navId)) {
          navId = `${navId}-${i}`;
        }
        seenNavIds.add(navId);

        const rawOrder = n.order ?? n.sortOrder;
        await tx.insert(navigationLinks).values({
          id: navId,
          label: String(n.label || "Link").trim() || "Link",
          href: String(n.href || "/").trim() || "/",
          enabled: n.enabled !== false,
          sortOrder: Number.isFinite(Number(rawOrder)) ? Number(rawOrder) : i,
          createdAt: toValidDate(n.createdAt, now),
        });
      }

      if (snapshotSettings) {
        const siteName = String(snapshotSettings.siteName || "CashPlus").trim() || "CashPlus";
        const accent = String(snapshotSettings.accent || "#4f46e5").trim() || "#4f46e5";
        const description = String(snapshotSettings.description ?? "").trim();

        await tx
          .insert(siteSettings)
          .values({
            id: "default",
            siteName,
            accent,
            description,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: siteSettings.id,
            set: {
              siteName,
              accent,
              description,
              updatedAt: now,
            },
          });
      }

      const [activityRow] = await tx
        .insert(activities)
        .values({
          id: `a-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
          label: `Restored snapshot ${deployment.name} (${deployment.hash})`,
          actor,
        })
        .returning();

      const [pageRows, navRows, settingsRows, activityRows] = await Promise.all([
        tx.select().from(pages).orderBy(asc(pages.sortOrder), asc(pages.createdAt)),
        tx
          .select()
          .from(navigationLinks)
          .orderBy(asc(navigationLinks.sortOrder), asc(navigationLinks.createdAt)),
        tx.select().from(siteSettings).where(eq(siteSettings.id, "default")).limit(1),
        tx.select().from(activities).orderBy(desc(activities.createdAt)).limit(20),
      ]);

      const activeSettings = settingsRows[0] || {
        siteName: "CashPlus",
        accent: "#4f46e5",
        description: "Everyday money, made clearer.",
      };

      return {
        deployment: serializeDeployment(deployment),
        activity: activityRow,
        pages: pageRows,
        navigation: navRows.map(serializeNav),
        settings: {
          siteName: activeSettings.siteName,
          accent: activeSettings.accent,
          description: activeSettings.description,
        },
        activities: activityRows,
      };
    });

    res.json(restored);
  } catch (err) {
    next(err);
  }
});

// Media library (durable binary storage in PostgreSQL)
router.get("/media", requireTeam, async (_req, res, next) => {
  try {
    const rows = await db
      .select({
        id: mediaAssets.id,
        name: mediaAssets.name,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
        createdAt: mediaAssets.createdAt,
      })
      .from(mediaAssets)
      .orderBy(desc(mediaAssets.createdAt));
    res.json(rows.map(serializeMedia));
  } catch (err) {
    next(err);
  }
});

router.post("/media", requireTeam, upload.single("file"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No file uploaded." });
    }

    const id = `med-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const [created] = await db
      .insert(mediaAssets)
      .values({
        id,
        name: req.file.originalname || "image",
        mimeType: req.file.mimetype || "application/octet-stream",
        sizeBytes: req.file.size,
        data: req.file.buffer,
      })
      .returning({
        id: mediaAssets.id,
        name: mediaAssets.name,
        mimeType: mediaAssets.mimeType,
        sizeBytes: mediaAssets.sizeBytes,
        createdAt: mediaAssets.createdAt,
      });

    res.status(201).json(serializeMedia(created));
  } catch (err) {
    next(err);
  }
});

router.get("/media/:id/file", async (req, res, next) => {
  try {
    const { id } = req.params;
    const [asset] = await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.id, id))
      .limit(1);

    if (!asset) {
      return res.status(404).json({ error: "Media asset not found." });
    }

    res.setHeader("Content-Type", asset.mimeType);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    if (asset.mimeType === "image/svg+xml") {
      res.setHeader("Content-Security-Policy", "sandbox");
    }
    res.send(asset.data);
  } catch (err) {
    next(err);
  }
});

router.delete("/media/:id", requireRole("Administrator"), async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await db
      .delete(mediaAssets)
      .where(eq(mediaAssets.id, id))
      .returning({ id: mediaAssets.id });
    if (deleted.length === 0) {
      return res.status(404).json({ error: "Media asset not found." });
    }
    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

// API error handler
router.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "File exceeds the 10 MB upload limit." });
    }
    return res.status(400).json({ error: err.message });
  }
  const status = err.status || 500;
  console.error("API error:", err);
  res.status(status).json({ error: err.message || "Internal server error" });
});

export default router;
