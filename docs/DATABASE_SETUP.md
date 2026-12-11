# Database Setup, Hardening & Backup Runbook

## 1. Local or Managed PostgreSQL Setup

1. Copy `.env.example` to `.env` (never commit `.env` to Git).
2. Set `DATABASE_URL` and `DIRECT_URL` to your PostgreSQL 15+ instance.
3. Set `BOOTSTRAP_ADMIN_LOGIN_ID`, `BOOTSTRAP_ADMIN_EMAIL`, and a strong `BOOTSTRAP_ADMIN_PASSWORD` (at least 12 characters with uppercase, lowercase, number, and symbol).

### Apply Schema, Hardening SQL & Initial Seed

```bash
# 1. Generate Prisma Client
npm run db:generate

# 2. Apply migrations (use db:migrate in development, db:migrate:deploy in staging/production)
npm run db:migrate

# 3. Apply PostgreSQL security constraints & append-only ActivityLog trigger
npx prisma db execute --schema prisma/schema.prisma --file prisma/sql/hardening.sql

# 4. Seed roles, permissions, default cost categories, system config, and initial Super Admin
npm run db:seed
```

---

## 2. Least-Privilege Database Role Strategy (Production)

For production deployments, separate migration credentials from application runtime credentials:

1. **Migration Role (`DIRECT_URL`):** Used only during CI/CD deployments to run `prisma migrate deploy`.
2. **Application Runtime Role (`DATABASE_URL`):** Granted `SELECT`, `INSERT`, `UPDATE`, `DELETE` on business tables — **NO `CREATE`, `ALTER`, `DROP`, or `TRUNCATE` privileges**, and `ActivityLog` mutations are additionally blocked by `trg_activity_log_immutable`.

---

## 3. Backup & Disaster Recovery Strategy

### Recovery Objectives
- **RPO (Recovery Point Objective):** ≤ 15 minutes (via PostgreSQL WAL archiving / managed PITR).
- **RTO (Recovery Time Objective):** ≤ 2 hours.

### Automated Backup Policy
1. **Continuous PITR:** Enable Point-in-Time Recovery on your managed PostgreSQL provider (Neon / AWS RDS / Supabase Pro).
2. **Daily Logical Snapshots:** Schedule encrypted daily `pg_dump --format=custom --no-owner` exports stored in a separate private backup bucket with 30-day retention (90 days for weekly snapshots).
3. **Private Document Storage:** Enable S3/R2 object versioning and server-side encryption (SSE-KMS or SSE-S3).

### Quarterly Restore Verification Drill
1. Restore the latest snapshot into an isolated staging PostgreSQL instance.
2. Verify row counts across `User`, `Survey`, `CostEstimateVersion`, `Task`, and `ActivityLog`.
3. Confirm `trg_activity_log_immutable` remains active by verifying `UPDATE`/`DELETE` on `ActivityLog` raises an exception.
4. Spot-check attachment integrity by verifying downloaded object SHA-256 digests against `Attachment.sha256`.
