# System Architecture

## 1. Purpose and Scope

This document defines the overall software architecture for the **Secure Team-Based Survey, Project, Cost & Task Management Application** ("SiteOps" / internal workspace). The system supports an internal organization managing location surveys, technical inspections, research findings, decimal-accurate cost estimations, multi-stage negotiations, task follow-ups, milestone timelines, centralized audit logging, and automated management reporting with strict confidentiality controls.

The platform is built for deployment on **Vercel** with **PostgreSQL** (via **Prisma ORM**) and private object storage.

---

## 2. Architectural Principles

1. **Server-Enforced Security by Default (Deny-by-Default):** Every read, mutation, search result, file download, and report export passes through centralized server-side authorization. Frontend role checks control UI ergonomics only and are never treated as security boundaries.
2. **Modular Domain Architecture:** Business logic lives in isolated, testable domain service modules (`src/modules/<domain>/*`), completely decoupled from React UI components and Next.js transport wrappers.
3. **Database-Level Integrity & Auditability:** PostgreSQL constraints, Prisma transactions, `Decimal` arithmetic for financial fields, soft-deletion for historical retention, and an append-only `ActivityLog` ensure complete accountability.
4. **Confidentiality First:** Every sensitive entity carries a `ConfidentialityLevel` (`GENERAL`, `INTERNAL`, `CONFIDENTIAL`, `HIGHLY_CONFIDENTIAL`) and optional explicit `ConfidentialAccessGrant` records. Unauthorized users receive uniform `404`/`403` responses without metadata leakage in URLs, search results, exports, or email previews.
5. **Serverless-Ready Stateless Design:** No reliance on local filesystem storage or in-memory session state. Sessions reside in PostgreSQL (or Redis-backed store if configured), uploaded files reside in private object storage, and scheduled tasks execute via authenticated Vercel Cron endpoints.

---

## 3. High-Level System Architecture

```mermaid
flowchart TB
    User["Internal Team Browser (React 19 + Tailwind + shadcn/ui)"]

    subgraph Vercel["Vercel Serverless / Next.js App Router"]
        MW["Middleware (Security Headers, Session Cookie Presence, Request ID)"]
        RSC["Server Components (Authorized SSR Data Fetching)"]
        SA["Server Actions (Form Mutations & Workflow Transitions)"]
        API["Route Handlers (/api/auth, /api/attachments, /api/search, /api/reports, /api/cron)"]

        subgraph Core["Cross-Cutting Core Layer (src/lib)"]
            Auth["Auth Service (Argon2id + DB Sessions + Throttling)"]
            Authz["Centralized Authz Engine (RBAC + Overrides + Confidentiality ACL)"]
            Valid["Zod Input Validation & DTO Sanitizers"]
            Audit["Append-Only ActivityLog Service"]
            Storage["Private Object Storage Client (Presigned / Proxied)"]
            Export["Export Engine (PDF / ExcelJS / docx)"]
        end

        subgraph Modules["Domain Service Modules (src/modules)"]
            MUsers["users & admin"]
            MSurveys["surveys & checklists & findings"]
            MCosts["costs & approvals"]
            MNeg["negotiations"]
            MTasks["tasks & milestones"]
            MNotif["notifications & reminders"]
            MRep["reports & dashboard & search"]
        end
    end

    DB[("PostgreSQL (Pooled via PgBouncer / Prisma Accelerate)")]
    ObjStore[("Private Object Storage (Vercel Blob Private / S3-Compatible)")]
    Email["Resend Transactional Email API"]
    Cron["Vercel Cron Scheduler"]

    User --> MW
    MW --> RSC
    MW --> SA
    MW --> API

    RSC --> Authz
    SA --> Valid --> Authz
    API --> Valid --> Authz

    Authz --> Modules
    Auth --> DB
    Modules --> Audit
    Modules --> DB
    Audit --> DB
    Storage --> ObjStore
    MNotif --> Email
    Cron --> API
```

---

## 4. Module Decomposition and Dependencies

```mermaid
flowchart LR
    %% Core
    db["lib/db (Prisma Client)"]
    config["lib/config (Env & SystemConfig)"]
    auth["lib/auth (Sessions, Argon2id, Rate Limit)"]
    authz["lib/authz (RBAC + Resource ACL)"]
    audit["lib/audit (ActivityLog)"]
    storage["lib/storage (Private File Store)"]

    %% Domains
    users["modules/users"]
    surveys["modules/surveys"]
    checklists["modules/checklists"]
    costs["modules/costs"]
    negotiations["modules/negotiations"]
    tasks["modules/tasks"]
    milestones["modules/milestones"]
    notifications["modules/notifications"]
    reports["modules/reports"]
    search["modules/search"]
    dashboard["modules/dashboard"]

    auth --> db
    authz --> db
    audit --> db
    users --> auth
    users --> authz
    users --> audit

    surveys --> authz
    surveys --> audit
    surveys --> storage

    checklists --> surveys
    checklists --> storage

    costs --> surveys
    costs --> notifications

    negotiations --> surveys
    negotiations --> storage
    negotiations --> notifications

    tasks --> surveys
    tasks --> storage
    tasks --> notifications

    milestones --> surveys
    milestones --> tasks

    notifications --> config
    notifications --> audit

    reports --> surveys
    reports --> costs
    reports --> negotiations
    reports --> tasks
    reports --> milestones

    search --> authz
    dashboard --> authz
```

### Module Responsibilities

| Layer / Module | Path | Primary Responsibilities |
| :--- | :--- | :--- |
| **Database** | `src/lib/db` | Singleton Prisma client configured for serverless pooling, transaction helper, soft-delete & query-scoping utilities. |
| **Auth** | `src/lib/auth` | User ID + password verification (Argon2id), brute-force throttling, DB session creation/validation/sliding expiration, CSRF & cookie helpers. |
| **Authorization** | `src/lib/authz` | Centralized permission resolver (`can()`, `authorize()`, `scopeQuery()`), combining Role permissions, User permission overrides, record ownership/assignment, and Confidentiality ACL grants. |
| **Audit** | `src/lib/audit` | Append-only `ActivityLog` writer with automatic secret redaction, previous/new snapshot diffing, and correlation metadata. |
| **Storage** | `src/lib/storage` | Magic-byte MIME verification, SHA-256 checksums, size enforcement, private bucket upload/download proxying (never exposing raw public URLs). |
| **Users & Admin** | `src/modules/users` | User lifecycle (create, edit, activate/deactivate, admin password reset), role definitions, permission overrides, system configuration. |
| **Surveys** | `src/modules/surveys` | Survey CRUD, unique reference numbering (`SRV-YYYY-NNNN`), assignments, Pros & Cons (`SurveyObservation`), Research Findings, Confidentiality grants. |
| **Checklists** | `src/modules/checklists` | Reusable `SurveyChecklistTemplate` builder, typed items (`YES_NO`, `PASS_FAIL`, `SATISFACTORY`, `NUMERIC`, `TEXT`, `DROPDOWN`, `DATE`, `NA`), response evaluation, supporting attachments. |
| **Costs** | `src/modules/costs` | Configurable categories, multi-version `CostEstimateVersion`, server-side `Decimal` calculation (`Line`, `Category`, `Subtotal`, `Contingency`, `Tax`, `Grand Total`), version diffing, approval & locking. |
| **Negotiations** | `src/modules/negotiations` | Survey-scoped `NegotiationThread`, chronological `NegotiationEntry` logs, immutable `NegotiationEntryRevision` edit history, threaded `NegotiationReply` discussions. |
| **Tasks & Milestones** | `src/modules/tasks`, `src/modules/milestones` | Survey-linked or standalone tasks, assignment, progress updates, review/reopen with reason, archival (no physical delete of completed tasks), project milestones, Timeline/Calendar/List/Kanban projections. |
| **Notifications** | `src/modules/notifications` | In-app notifications, Resend email dispatch (redacted previews for confidential items), deduplication keys, delivery logs & retries, scheduled reminder scanner. |
| **Reports & Exports** | `src/modules/reports`, `src/lib/exports` | Configurable weekly report aggregator (respecting creator's exact permissions & confidentiality access), PDF (`@react-pdf/renderer`), Excel (`ExcelJS`), Word (`docx`) generators, generation history. |
| **Search & Dashboard** | `src/modules/search`, `src/modules/dashboard` | Permission-filtered global search across surveys, tasks, negotiations, costs, findings, and users; role-tailored dashboard KPIs and Recharts datasets. |

---

## 5. Proposed Repository Layout

```text
survey-management-platform/
├── docs/                           # Architecture, DB schema, ER, RBAC, Security, API, Plan
├── prisma/
│   ├── schema.prisma               # Normalized PostgreSQL schema
│   ├── migrations/                 # Versioned SQL migrations
│   └── seed.ts                     # Initial roles, permissions, categories, super-admin bootstrap
├── src/
│   ├── app/                        # Next.js App Router pages, layouts, Server Actions, Route Handlers
│   │   ├── (auth)/login/           # Login page (User ID + Password)
│   │   ├── (dashboard)/            # Authenticated shell (Sidebar + Topbar)
│   │   │   ├── page.tsx            # Role-aware Dashboard
│   │   │   ├── surveys/            # Survey list, creation, [id] tabbed profile
│   │   │   ├── tasks/              # Task workspace & detail
│   │   │   ├── timeline/           # Timeline, Calendar, List, Kanban views
│   │   │   ├── costs/              # Cross-survey cost overview & templates
│   │   │   ├── negotiations/       # Active negotiations view
│   │   │   ├── reports/            # Weekly report builder & history
│   │   │   ├── admin/              # Users, Roles/Permissions, Checklist Templates, Audit Logs, Config
│   │   │   └── profile/            # Current user profile, password change, notification prefs
│   │   └── api/                    # Route Handlers (auth, attachments, search, exports, cron, health)
│   ├── components/                 # Reusable UI primitives (shadcn/ui, data tables, badges, charts)
│   ├── lib/                        # Cross-cutting infra (db, auth, authz, audit, storage, exports, email, rate-limit)
│   └── modules/                    # Domain services, Zod schemas, query builders, types
└── tests/
    ├── unit/                       # Decimal math, validation, permission evaluator
    ├── integration/                # Services + real PostgreSQL test DB
    ├── security/                   # RBAC, IDOR, deactivated session, confidential leakage tests
    └── e2e/                        # Playwright critical workflows
```

---

## 6. Request & Data Flow Lifecycle

Every protected operation follows a deterministic 7-step pipeline:

1. **Authenticate:** Extract HTTP-only session token cookie; verify hash in PostgreSQL `Session` table; check session `expiresAt`, `idleExpiresAt`, and `user.isActive === true`.
2. **Validate Input:** Parse request payload with strict Zod schemas; reject unexpected fields and invalid types.
3. **Authorize Action & Scope:** Invoke `authorize(actor, permission, resourceContext)` and apply `ConfidentialityLevel` checks (`ConfidentialAccessGrant`).
4. **Execute Domain Logic:** Run inside `prisma.$transaction()` whenever multiple tables or version histories change. Perform all calculations (e.g., cost totals) on the server using `Prisma.Decimal`.
5. **Append Audit Log:** Record `userId`, `action`, `entityType`, `entityId`, `previousValue`, `newValue`, and `metadata` inside the same transaction (for mutations) or asynchronously/synchronously for sensitive confidential reads/downloads.
6. **Trigger Side Effects:** Enqueue/record notifications (using deduplication keys and sanitized previews that omit confidential bodies).
7. **Serialize Safe DTO:** Return explicitly selected fields so sensitive hashes, internal flags, or restricted sibling records never reach the client.

---

## 7. Key Architectural Decisions & Trade-Offs

| Decision | Choice | Rationale & Trade-Off |
| :--- | :--- | :--- |
| **Auth Implementation** | Custom DB-backed session engine + `@node-rs/argon2` (Node runtime) vs. Auth.js JWT-only | User ID (non-email) login, immediate deactivation revocation, idle timeout policy, brute-force lockouts, and auditability of login/logout require stateful DB sessions. Auth.js Credentials provider defaults to JWT-only unless heavily customized; a dedicated DB session service in `src/lib/auth` is simpler, transparent, and avoids hidden edge cases. |
| **File Storage** | Private S3-compatible / Vercel Blob Private Store + Next.js authorized download proxy | Vercel serverless functions have an ephemeral filesystem and cannot persist uploads locally. Proxying downloads through `/api/attachments/[id]/download` guarantees fresh RBAC + confidentiality checks and download audit logging on every request, even if a user shares a link. |
| **Financial Arithmetic** | PostgreSQL `DECIMAL(18, 4)` + `Prisma.Decimal` (`decimal.js`) | Eliminates IEEE-754 floating-point rounding drift in line items, contingencies, and tax totals. |
| **Database Connection** | Pooled `DATABASE_URL` (PgBouncer/Accelerate) + `DIRECT_URL` for Prisma migrations | Prevents serverless connection exhaustion under Vercel concurrency while allowing schema migrations to run cleanly. |
| **Cron & Background Jobs** | Vercel Cron calling `CRON_SECRET`-protected Route Handlers + DB `NotificationDeliveryLog` | Fits Vercel natively without standing worker servers; DB delivery logs allow idempotent retries on transient Resend failures. |
