import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq } from "drizzle-orm";
import * as schema from "../shared/schema.js";
import { hashPassword } from "./auth.js";
import {
  seedPages,
  seedTemplates,
  seedNavigation,
  seedSettings,
  seedActivities,
} from "../shared/seedData.js";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is not set");
}

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

export const db = drizzle(pool, { schema });

export async function seedUsersIfEmpty() {
  const existingUsers = await db.select({ id: schema.users.id }).from(schema.users).limit(1);
  if (existingUsers.length > 0) {
    return;
  }

  const defaultUsers = [
    {
      id: "usr-maya",
      name: "Maya Chen",
      email: "maya@cashplus.demo",
      passwordHash: hashPassword("AdminPassword123!"),
      role: "Administrator",
      status: "Active",
    },
    {
      id: "usr-jordan",
      name: "Jordan Lee",
      email: "jordan@cashplus.demo",
      passwordHash: hashPassword("EditorPassword123!"),
      role: "Editor",
      status: "Active",
    },
    {
      id: "usr-priya",
      name: "Priya Patel",
      email: "priya@cashplus.demo",
      passwordHash: null,
      role: "Editor",
      status: "Invited",
    },
  ];

  for (const user of defaultUsers) {
    await db.insert(schema.users).values(user).onConflictDoNothing();
  }
}

export async function seedDatabaseIfEmpty() {
  await seedUsersIfEmpty();

  const existingSettings = await db
    .select()
    .from(schema.siteSettings)
    .where(eq(schema.siteSettings.id, "default"))
    .limit(1);

  if (existingSettings.length > 0) {
    return;
  }

  await db.transaction(async (tx) => {
    const check = await tx
      .select()
      .from(schema.siteSettings)
      .where(eq(schema.siteSettings.id, "default"))
      .limit(1);

    if (check.length > 0) {
      return;
    }

    await tx.insert(schema.siteSettings).values(seedSettings).onConflictDoNothing();

    for (const page of seedPages) {
      await tx.insert(schema.pages).values(page).onConflictDoNothing();
    }

    for (const tpl of seedTemplates) {
      await tx.insert(schema.templates).values(tpl).onConflictDoNothing();
    }

    for (const nav of seedNavigation) {
      await tx.insert(schema.navigationLinks).values(nav).onConflictDoNothing();
    }

    const now = Date.now();
    for (let i = 0; i < seedActivities.length; i++) {
      const act = seedActivities[i];
      await tx
        .insert(schema.activities)
        .values({
          ...act,
          createdAt: new Date(now - i * 3600 * 1000 * 12),
        })
        .onConflictDoNothing();
    }
  });
}
