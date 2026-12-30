# Proposora Backend

Standalone backend workspace for Proposora: an Express API, PostgreSQL with Prisma migrations, and shared Nodemailer email helpers. Paddle environment variables remain placeholders. Stripe is not used.

## Contents

- `api/` — Express API for waitlist signups, pricing intent, and health checks.
- `db/` — PostgreSQL Prisma schema, client generation, and migrations.
- `email/` — SMTP welcome and launch reminder helpers.
- `render.yaml` — Render Blueprint for the API web service.

## Local setup

Use Node.js 22.12 or newer. From this `backend/` directory, create your local environment file:

```powershell
Copy-Item .env.example .env
```

Set `DATABASE_URL` to a PostgreSQL URL in `.env`. Local PostgreSQL can use `localhost:5432`; Vercel and Render cannot connect to a database running on your computer, so use a hosted PostgreSQL URL for deployment. Keep `.env` private.

Install dependencies, generate Prisma, and apply committed migrations:

```powershell
npm.cmd ci
npm.cmd run db:generate
npm.cmd run db:migrate:deploy
```

To create a development migration after changing `db/prisma/schema.prisma`:

```powershell
npm.cmd run db:migrate:dev -- --name describe_the_change
```

Open Prisma Studio from this directory:

```powershell
npm.cmd run db:studio
```

## Run the API

Start the API from this directory:

```powershell
npm.cmd run dev:api
```

The API listens on Render's `PORT` value, or port `4000` locally. The API loads `backend/.env` for local starts. If the frontend should use the split API locally, set these values in `.env`:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000
CORS_ORIGINS=http://localhost:3000
```

With `NEXT_PUBLIC_API_URL` empty, the frontend uses its own Next.js API routes. In Render, set `CORS_ORIGINS` to the Vercel frontend origin. Multiple allowed origins can be comma-separated.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Health check |
| `POST` | `/api/waitlist` | Validates and saves a signup, then attempts a welcome email |
| `POST` | `/api/pricing-intent` | Records plan and billing-cycle selection |

The waitlist endpoint returns `201` on signup, `400` for invalid input, `409` for a duplicate email, and `429` when rate limited. Email is best effort: SMTP failure does not undo the database signup. Successful welcome delivery is tracked in `welcomeEmailSent`.

## Database models

`db/prisma/schema.prisma` defines `WaitlistEntry`, `PlanSelection`, `WaitlistSignup`, and `AuditLog`. Committed PostgreSQL migrations are in `db/prisma/migrations/`.

Run production migrations against the hosted database with:

```powershell
npm.cmd run db:migrate:deploy
```

## Automated email

For Render's free web service, use Brevo's HTTPS transactional email API because outbound SMTP ports are blocked. In Brevo, create an API key and verify the sender address, then add these Render environment variables:

```text
EMAIL_PROVIDER=brevo
EMAIL_API_KEY=<Brevo API key>
EMAIL_FROM=Proposora <verified-sender@your-domain.com>
```

The sender address must be authorized in Brevo. Keep the API key in Render's environment settings and out of Git. The sender posts the existing Proposora welcome email to Brevo's `/v3/smtp/email` endpoint over HTTPS. SMTP remains available by setting `EMAIL_PROVIDER=smtp` and configuring `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, and `SMTP_PASS`; Gmail SMTP is not suitable for Render's free service because Render blocks outbound SMTP ports. If a delivery provider is unavailable, signup remains saved and the service logs the email failure.

The launch reminder job is in the frontend workspace. From the monorepo root, run `npm.cmd run waitlist:launch-email`. It processes entries whose `launchNotifiedAt` is empty and records successful sends to avoid duplicate reminders.

## Deploy on Render

Connect the `proposora-backend` Git repository. Because this repository contains the backend files at its root, leave Render's **Root Directory** empty. Set:

```text
Build Command: npm ci --include=dev && npm run build:api
Start Command: npm run start:api
Health Check Path: /api/health
```

The `build:api` script generates Prisma, applies pending committed migrations (including `waitlist_entries`), and then compiles the API. Set `DATABASE_URL` in Render before deploying.

Set `DATABASE_URL` to your hosted PostgreSQL connection URL and `CORS_ORIGINS` to the exact Vercel frontend URL. Render supplies `PORT`. Configure the Brevo variables above to send welcome and launch emails.

The Blueprint file is `render.yaml` at the root of the `proposora-backend` repository. A dashboard-created Web Service uses the same commands above.

For Vercel, custom-domain, and hosted database setup, see the monorepo's [deployment guide](../frontend/DEPLOYMENT.md).
