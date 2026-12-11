# SiteOps — Secure Team Survey, Project, Cost & Task Management Platform

Production-grade internal web application built with **Next.js (App Router)**, **TypeScript**, **PostgreSQL**, **Prisma ORM**, **Tailwind CSS**, **Zod**, **Recharts**, **@react-pdf/renderer**, **ExcelJS**, **docx**, and **Resend**.

## Key Capabilities

- **Authentication & Administration:** Admin-provisioned User ID + password login (no public signup), Argon2id hashing, DB-backed sessions with idle/absolute expiration, brute-force lockout, instant session revocation on deactivation or password reset, and extensible custom roles + per-user permission overrides.
- **Granular RBAC & Confidentiality ACLs:** Deny-by-default server-side authorization across 48 permissions and 4 confidentiality tiers (`GENERAL`, `INTERNAL`, `CONFIDENTIAL`, `HIGHLY_CONFIDENTIAL`) with explicit `ConfidentialAccessGrant` records and full audit logging.
- **Location Survey Management:** Reference-numbered survey profiles (`SRV-YYYY-NNNN`) with 11 organized tabs (Overview, Configurable Inspection Checklists with 8 response types, Pros/Cons/Opportunities/Risks, General Notes, Research Findings, Private Documents, Costs, Negotiations, Tasks, Timeline, Activity).
- **Cost Estimator:** Server-computed `Prisma.Decimal` line/category/contingency/tax/grand totals, immutable approved versions, revision cloning, approval workflow, and Excel/PDF exports.
- **Negotiation Tracking:** 10-stage chronological logs, commercial counteroffers, threaded discussions, and automatic pre-edit snapshots (`NegotiationEntryRevision`).
- **Task & Timeline Management:** Survey-linked and standalone tasks (`TSK-YYYY-NNNN`), review/reopen with reason, archival retention (no physical deletion), 4 milestone views (Timeline, Calendar, List, Kanban), and deduplicated email/in-app reminders with redacted confidential email previews.
- **Global Search, Dashboards & Weekly Reporting:** Permission-aware search, role-specific dashboards with Recharts analytics, and automated/manual Weekly Management Reports (Sections A–H) exportable to **PDF**, **Excel (.xlsx)**, and **Word (.docx)**.

## Quick Start (Local Development)

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your PostgreSQL DATABASE_URL, DIRECT_URL, and SESSION_SECRET

# 3. Run migrations, DB security hardening, and seed initial roles/admin
npm run db:migrate
npx prisma db execute --schema prisma/schema.prisma --file prisma/sql/hardening.sql
npm run db:seed

# 4. Run development server
npm run dev
```

## Verification Commands

```bash
npm run typecheck   # Strict TypeScript check
npm test            # Unit & RBAC/Confidentiality security test suite (Vitest)
npm run build       # Prisma Client generation + Next.js production build
```

## Technical Documentation

- [System Architecture](docs/ARCHITECTURE.md)
- [Database Schema Specification](docs/DATABASE_SCHEMA.md)
- [Entity Relationship Diagrams](docs/ER_DIAGRAM.md)
- [Role & Permission Matrix](docs/ROLE_PERMISSION_MATRIX.md)
- [Application Security Model](docs/SECURITY.md)
- [API & Business Logic Design](docs/API_DESIGN.md)
- [Implementation Roadmap](docs/IMPLEMENTATION_PLAN.md)
- [Database Setup & Backup Runbook](docs/DATABASE_SETUP.md)
- [Vercel Deployment Guide](docs/DEPLOYMENT.md)
