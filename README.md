# Proposora Backend

Backend services for Proposora: PostgreSQL persistence, Prisma migrations, SMTP email delivery, and the optional Express API used for split deployments. Paddle configuration is included as billing placeholders.

## Architecture

- `api/` — Express endpoints for waitlist signups, pricing intent, and health checks.
- `db/` — PostgreSQL Prisma schema, generated client, and committed migrations.
- `email/` — shared Nodemailer helpers for welcome and launch reminder messages.
- `../frontend/` — Next.js app with same-origin `/api/waitlist` and `/api/pricing-intent` routes for a single-app deployment.

## Requirements and environment

Use Node.js and npm. Run workspace commands from the repository root (`C:\Users\user\OneDrive\Desktop\proposora`). Create a local environment file from the example:

```powershell
Copy-Item backend/.env.example backend/.env
```

Set `DATABASE_URL` to a PostgreSQL connection string. Local development can use PostgreSQL on `localhost:5432`; Vercel and Render cannot reach a database running on your computer, so deployments need a hosted PostgreSQL URL. Keep `.env` private and do not commit it.

The environment example also includes application/auth settings, optional AI and analytics keys, SMTP settings, waitlist rate limiting, CORS, and Paddle placeholders. Stripe is not used.

## Install and prepare the database

From the repository root:

```powershell
npm.cmd install
npm.cmd run db:generate
npm.cmd run db:migrate:deploy
```

`db:migrate:deploy` applies committed migrations to the configured database. For a schema change during development, create and apply a migration with:

```powershell
npm.cmd run db:migrate:dev -- --name describe_the_change
```

Open Prisma Studio with:

```powershell
npm.cmd run db:studio
```

The command loads `DATABASE_URL` from `backend/.env` and prints the local Studio URL in the terminal.

## Run the API

Start the frontend and API in separate terminals, both from the repository root:

```powershell
npm.cmd run dev
npm.cmd run dev:api
```

The API listens on port `4000` by default. To make the frontend use the split API, set these values in `backend/.env`:

```dotenv
NEXT_PUBLIC_API_URL=http://localhost:4000
CORS_ORIGINS=http://localhost:3000
```

When `NEXT_PUBLIC_API_URL` is empty, the frontend uses its own Next.js API routes. For production split deployments, set `CORS_ORIGINS` to the exact frontend origin or comma-separated allowed origins.

## API endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API health check |
| `POST` | `/api/waitlist` | Validates a signup, saves it to PostgreSQL, then attempts a welcome email |
| `POST` | `/api/pricing-intent` | Records a selected plan and billing cycle |

The waitlist endpoint returns `201` when created, `400` for invalid input, `409` for a duplicate email, and `429` when its rate limit is exceeded. Email delivery is best effort: an SMTP failure does not undo a saved signup. The `welcomeEmailSent` field records successful welcome email delivery.

## Database models

`db/prisma/schema.prisma` currently defines:

- `WaitlistEntry` — early-access signup details, welcome email status, and launch notification timestamp.
- `PlanSelection` — pricing page plan and billing-cycle selections.
- `WaitlistSignup` — a separate product validation signup model with interview, consent, attribution, and pilot fields.
- `AuditLog` — audit events.

The schema uses PostgreSQL. Prisma migrations live in `db/prisma/migrations/`.

## Waitlist email flow

Welcome emails are sent through Nodemailer when SMTP variables are configured. Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, and `EMAIL_FROM` in `backend/.env`. If delivery fails or SMTP is not configured, the signup remains stored and `welcomeEmailSent` remains false.

To send launch reminders to entries that have not yet been notified, run from the repository root:

```powershell
npm.cmd run waitlist:launch-email
```

The script sends reminders in batches and stamps `launchNotifiedAt` after each successful delivery so a later run can retry unsent entries without resending completed ones.

## Deployment

Use hosted PostgreSQL and run `npm.cmd run db:migrate:deploy` against its `DATABASE_URL` before serving traffic. For the recommended single-app deployment, Next.js API routes handle waitlist and pricing requests. For a split deployment, deploy `frontend/` to Vercel and `backend/api/` to Render, then configure `NEXT_PUBLIC_API_URL`, `CORS_ORIGINS`, `DATABASE_URL`, and SMTP settings in the respective environments.

The repository-root `render.yaml` configures the Render API service. In the Render dashboard, connect the repository that contains the root `package.json`, `backend/`, and `render.yaml`; leave **Root Directory** empty because the API depends on the root npm workspace and shared `backend/db` and `backend/email` packages. The service commands are:

```text
Build: npm ci && npm run build:api
Start: npm run start --workspace @proposora/api
Health check: /api/health
```

Set `DATABASE_URL` to the hosted PostgreSQL URL and `CORS_ORIGINS` to your Vercel frontend origin in Render. Render supplies `PORT` automatically. The Blueprint leaves the database URL and allowed origin for manual configuration. Apply schema migrations with `npm run db:migrate:deploy` from the repository root against the hosted database before the API serves traffic.

See [Deployment guide](../frontend/DEPLOYMENT.md) for Vercel, Render, hosted database, CORS, and custom-domain steps.
