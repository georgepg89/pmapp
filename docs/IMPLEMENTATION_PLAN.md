# Incremental Implementation Roadmap

Development proceeds in 6 structured phases. Each phase concludes with automated unit, integration, and security/RBAC tests before moving to the next phase.

---

## Phase 1: Foundation, Database, Auth, RBAC & App Shell
**Goal:** Establish a secure, testable Next.js + PostgreSQL + Prisma foundation with full user/role/permission administration.

1. **Project Initialization:**
   - Initialize Next.js (App Router, TypeScript strict mode), Tailwind CSS, shadcn/ui, Zod, React Hook Form, Vitest, Playwright.
   - Configure `.env.example` (no hardcoded credentials), ESLint, Prettier, security headers in `next.config.ts`.
2. **Database & Migrations:**
   - Author full `prisma/schema.prisma` (or modular core + domain models ready for incremental migrations) and run initial migration.
   - Create `prisma/seed.ts` seeding the 6 initial roles, granular permissions, default cost categories, and initial `SUPER_ADMIN` bootstrap script.
3. **Authentication & Security Core:**
   - `src/lib/auth`: Argon2id hashing, constant-time anti-enumeration login, DB sessions, idle/absolute timeouts, brute-force lockouts, `/api/auth/login`, `/api/auth/logout`.
   - `src/lib/authz`: Centralized `authorize()` and `scopeQuery()` supporting roles, `UserPermissionOverride`, and `ConfidentialAccessGrant`.
   - `src/lib/audit`: Append-only `ActivityLog` writer with automatic secret redaction.
4. **Core UI Shell & Admin Module:**
   - Responsive enterprise layout (Left Sidebar + Top Navigation + Breadcrumbs + User Menu).
   - Login page, Profile / Change Password page, Admin User Management, Role & Permission Matrix editor, System Config page, Activity Log viewer.
5. **Phase 1 Verification:**
   - Unit tests for Argon2id, session expiration, permission resolution, explicit deny overrides.
   - Security tests: deactivated user session rejection, non-admin blocked from `/admin/*`, login throttling & anti-enumeration.

---

## Phase 2: Location Survey Management, Checklists, Observations & Private Files
**Goal:** Complete end-to-end Location Survey profiles and private document storage.

1. **Private Storage Layer (`src/lib/storage`):**
   - Private S3-compatible / Vercel Blob adapter, magic-byte validation, SHA-256 hashing, `/api/attachments/upload` and `/api/attachments/[id]/download` with ACL checks & versioning.
2. **Survey Core (`src/modules/surveys`):**
   - Survey CRUD (`SRV-YYYY-NNNN`), assignment management, `ConfidentialAccessGrant` UI & API, Survey Profile tabbed workspace (Sections A–K shell).
3. **Configurable Checklists (`src/modules/checklists`):**
   - Admin Checklist Template builder supporting all 8 response types (`YES_NO`, `PASS_FAIL`, `SATISFACTORY_UNSATISFACTORY`, `NUMERIC`, `TEXT`, `DROPDOWN`, `DATE`, `NOT_APPLICABLE`).
   - Template application to surveys with snapshot preservation and attachment support.
4. **Pros/Cons & Research Findings:**
   - `SurveyObservation` (Advantages, Disadvantages, Opportunities, Risks, Observations) and `ResearchFinding` with per-item confidentiality levels.
5. **Phase 2 Verification:**
   - Integration & security tests: IDOR checks on confidential surveys, unauthorized download attempts returning 404/403, checklist mandatory validation, audit trail on confidential access changes.

---

## Phase 3: Cost Estimator & Negotiation Tracking
**Goal:** Financial estimation with strict decimal precision, version history, approvals, and auditable negotiation logs.

1. **Cost Estimator (`src/modules/costs`):**
   - Admin-manageable `CostCategory` (11 default categories seeded).
   - Multi-version `CostEstimateVersion`, line item CRUD, server-side `Prisma.Decimal` calculations (`Line`, `Category`, `Subtotal`, `Contingency %`, `Tax %`, `Additional Charges`, `Grand Total`).
   - Version comparison diff view, submission & approval workflow locking approved versions against silent edits.
   - Cost breakdown export (PDF & XLSX).
2. **Negotiation Tracking (`src/modules/negotiations`):**
   - Chronological `NegotiationThread` & `NegotiationEntry` across all 10 stages (`NOT_STARTED` through `CLOSED`).
   - Immutable `NegotiationEntryRevision` edit history viewer and threaded `NegotiationReply` discussions.
3. **Phase 3 Verification:**
   - Decimal precision unit tests, locked-version mutation rejection tests, negotiation edit revision preservation tests, financial confidentiality isolation tests.

---

## Phase 4: Task Management, Follow-Ups, Timeline & Notifications
**Goal:** Operational task execution, milestone visualization, and automated deduplicated reminders.

1. **Task Management (`src/modules/tasks`):**
   - Survey-linked & standalone tasks (`TSK-YYYY-NNNN`), assignment, progress updates, clarification requests, threaded comments, review/complete/reopen (with mandatory reason), archival without deletion.
2. **Milestones & Multi-View Timeline (`src/modules/milestones`):**
   - `ProjectMilestone` management linked to surveys/tasks.
   - Visual Timeline view, Calendar view, List view, and Kanban progress board with overdue/upcoming highlights and multi-criteria filtering.
3. **Notifications & Reminders (`src/modules/notifications`):**
   - In-app notification bell & preferences, Resend email adapter (with confidential body redaction), `NotificationDeliveryLog` retry logic, `dedupeKey` protection, and `/api/cron/reminders`.
4. **Phase 4 Verification:**
   - Completed task deletion/modification denial tests, reminder deduplication tests, confidential email redaction verification, timeline filtering tests.

---

## Phase 5: Dashboards, Global Search & Weekly Management Reporting
**Goal:** Executive oversight, permission-safe global search, and print-ready PDF/Excel/Word exports.

1. **Permission-Aware Global Search (`src/modules/search`):**
   - Unified search bar across Surveys, Tasks, Negotiations, Costs, Findings, and Team Members strictly scoped to caller permissions & confidentiality grants.
2. **Role-Specific Dashboards (`src/modules/dashboard`):**
   - Tailored widgets and Recharts visualizations for Administrator, Project Manager, Team Member, and Management Viewer.
3. **Weekly Reporting & Exports (`src/modules/reports`, `src/lib/exports`):**
   - Configurable period report generator covering Sections A–H (Executive Summary, Survey Evaluation, Task Summary, Cost Summary, Negotiation Summary, Upcoming Activities, Team Performance, Management Attention).
   - Print-ready **PDF** (`@react-pdf/renderer`), **Excel** (`ExcelJS`), and **Word** (`docx`) exporters with branding placeholder, headers/footers, page numbers, and `ReportGenerationHistory`.
   - Scheduled weekly generation via `/api/cron/weekly-report`.
4. **Phase 5 Verification:**
   - Security tests verifying unauthorized users cannot search or export confidential records; export format validation tests.

---

## Phase 6: Security Hardening, Performance & Vercel Production Readiness
**Goal:** Final audit, load/query optimization, disaster recovery documentation, and deployment readiness.

1. **Comprehensive Security & E2E Suite:**
   - Full OWASP-aligned review, dependency audit (`pnpm audit`), Playwright E2E tests covering critical business flows and all 8 mandatory security scenarios from Section 19.
2. **Database & Performance Tuning:**
   - Query plan review (`EXPLAIN ANALYZE`), index verification, connection pooling verification (`DATABASE_URL` vs `DIRECT_URL`).
3. **Deployment & Operations Documentation:**
   - `vercel.json` (Cron schedules, headers), `docs/DEPLOYMENT.md`, `docs/DATABASE_SETUP.md`, backup & PITR recovery runbook.
