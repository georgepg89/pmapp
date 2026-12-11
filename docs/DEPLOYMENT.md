# Vercel Deployment Guide

## 1. Prerequisites

Before deploying **SiteOps Survey, Project, Cost & Task Management Platform** to Vercel, provision the following managed services:

1. **Managed PostgreSQL 15+** (e.g., Neon, Supabase, AWS RDS + PgBouncer, or Vercel Postgres) providing both:
   - A **pooled** connection string (`DATABASE_URL`) for serverless runtime concurrency.
   - A **direct** connection string (`DIRECT_URL`) for running Prisma migrations.
2. **Private Object Storage Bucket** (AWS S3, Cloudflare R2, or S3-compatible private store) with **Block All Public Access** enabled and bucket versioning turned on.
3. **Resend Account** (with verified sending domain) for transactional email reminders.

---

## 2. Environment Variables (Vercel Project Settings)

Configure separate values for **Development**, **Preview (Staging)**, and **Production** in Vercel. Never commit `.env` files to source control.

| Variable | Required | Description |
| :--- | :---: | :--- |
| `DATABASE_URL` | Yes | Pooled PostgreSQL connection URL (`?pgbouncer=true&connection_limit=10`). |
| `DIRECT_URL` | Yes | Direct non-pooled PostgreSQL URL for `prisma migrate deploy`. |
| `NEXT_PUBLIC_APP_URL` | Yes | Public HTTPS base URL (e.g., `https://siteops.yourcompany.com`). |
| `APP_NAME` | No | Organization / application brand displayed in exported PDF/Word/Excel headers. |
| `SESSION_SECRET` | Yes | Minimum 32-character cryptographic secret (`openssl rand -base64 32`). |
| `SESSION_IDLE_MINUTES` | No | Default `30` (can also be updated in Admin → Settings). |
| `SESSION_ABSOLUTE_HOURS` | No | Default `12`. |
| `STORAGE_BUCKET` | Yes | Name of the private S3-compatible bucket. |
| `STORAGE_REGION` | Yes | Bucket region (e.g., `us-east-1` or `auto` for Cloudflare R2). |
| `STORAGE_ENDPOINT` | Optional | Custom S3 endpoint URL (required for Cloudflare R2 / MinIO; leave blank for AWS S3). |
| `STORAGE_ACCESS_KEY_ID` | Yes | Least-privilege IAM key limited to `PutObject` and `GetObject` on the private bucket. |
| `STORAGE_SECRET_ACCESS_KEY` | Yes | Secret key matching the IAM access key. |
| `MAX_UPLOAD_SIZE_MB` | No | Default `25` MB (max `100` MB). |
| `RESEND_API_KEY` | Yes | Resend API key for email reminders. |
| `EMAIL_FROM` | Yes | Verified sender address (e.g., `SiteOps <notifications@yourcompany.com>`). |
| `CRON_SECRET` | Yes | Random Bearer token automatically sent by Vercel Cron to `/api/cron/*`. |

---

## 3. Build & Migration Command Configuration

In Vercel Project Settings:
- **Install Command:** `npm ci`
- **Build Command:** `npx prisma migrate deploy && npm run build`
  *(Runs pending Prisma migrations against `DIRECT_URL`, generates the Prisma Client, and builds Next.js.)*

---

## 4. Scheduled Jobs (Vercel Cron)

`vercel.json` configures two serverless cron jobs:

| Endpoint | Default Schedule | Purpose |
| :--- | :--- | :--- |
| `/api/cron/reminders` | `*/30 * * * *` (every 30 min) | Scans due today, upcoming, overdue, and stale tasks, pending cost approvals, negotiation follow-ups, and retries failed email deliveries. |
| `/api/cron/weekly-report` | `0 18 * * 5` (Fridays 18:00 UTC) | Generates the scheduled weekly management summary (capped at `INTERNAL` confidentiality). |

Both endpoints reject requests unless `Authorization: Bearer <CRON_SECRET>` matches the configured secret.

---

## 5. Production Security Verification Checklist

- [ ] HTTPS enforced by Vercel (enables `Secure` flag on `siteops_session` cookies and HSTS header).
- [ ] `STORAGE_BUCKET` has **Public Access Blocked**; files are only downloadable via `/api/attachments/[id]/download`.
- [ ] `prisma/sql/hardening.sql` executed against production PostgreSQL (enforces `ActivityLog` append-only trigger and `ConfidentialAccessGrant` target constraint).
- [ ] Initial `SUPER_ADMIN` password rotated immediately after first login and `BOOTSTRAP_ADMIN_PASSWORD` removed from environment variables.
- [ ] Health endpoint `GET /api/health` returns `200 OK`.
- [ ] Automated PostgreSQL Point-in-Time Recovery (PITR) and daily encrypted backups verified.
