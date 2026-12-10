# CashPlus demo

This project is a CashPlus website and publishing studio built with React, Vite, Express, and PostgreSQL.

## Run locally or in Replit

- Install dependencies with `npm install`.
- Push the database schema with `npm run db:push`.
- Start the development server with `npm run dev` (Express + Vite middleware on `0.0.0.0:5000`).
- Create a production build with `npm run build` and run it with `npm start`.

## Architecture & boundaries

- CMS pages, templates, navigation links, site settings, activity logs, deployment snapshots, workspace users, sessions, and uploaded media files persist in PostgreSQL via the Express API (`/api/*`).
- All `/admin` routes and CMS write endpoints are protected by real email/password authentication with HTTP-only PostgreSQL-backed sessions and role checks (`Administrator` vs `Editor`).
- Public website pages (`/`, `/features`, `/rewards`, `/services`, `/faq`, `/contact`, etc.) remain accessible to visitors without signing in.
- Public contact and confirmation screens remain illustrative demo forms and do not connect to live banking services.
