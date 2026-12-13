import { defineConfig } from "drizzle-kit";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is required for Drizzle Kit");
}

export default defineConfig({
  schema: "./shared/schema.js",
  dialect: "postgresql",
  dbCredentials: {
    _url: process.env.DATABASE_URL,
    get url() {
      return this._url;
    },
    set url(value) {
      this._url = value;
    },
  },
});
