# Project Kochi — Secure Event Venue, Hotel, Activity, Cost & Task Management Platform

**Project Kochi** is a secure, internal, team-based web application designed to plan, evaluate, negotiate, budget, and coordinate the **10,000-attendee Kochi event** — including Indoor & Outdoor venue site surveys, **1,000-guest hotel accommodation blocks**, Kochi tourist attractions & attendee activities, decimal-accurate GST cost estimations, commercial negotiations, team task tracking, unified progress timelines, and executive management reporting.

Built with **Next.js (App Router)**, **TypeScript**, **PostgreSQL (Supabase)**, **Prisma ORM**, **Tailwind CSS**, **Zod**, **Recharts**, **@react-pdf/renderer**, **ExcelJS**, **docx**, and **Resend**, hosted on **Vercel**.

---

## Event Planning Scope

| Target Metric | Configured Value | Configurable Under |
| :--- | :--- | :--- |
| **Total Event Attendance (Venue Capacity Target)** | **10,000 attendees** | Admin → Settings (`event.targetAttendees`) |
| **Hotel Stay Target (Team-Arranged Accommodation)** | **1,000 guests** *(remaining 9,000 self-arranged)* | Admin → Settings (`event.stayTargetAttendees`) |
| **Primary Location** | **Kochi, Kerala, India** | Defaulted across Venues, Hotels & Tours |
| **Primary Currency & Tax** | **INR (₹) + GST (%)** *(USD, AED, EUR supported)* | Cost Estimator & Hotel Room Blocks |

---

## Complete Feature Guide

### 1. Role-Aware Event Readiness Dashboard (`/`)
- **Project Kochi Event Readiness Banner:** Live progress across **Indoor / Outdoor / Hybrid Venues**, **Hotel Stay Coverage (`X / 1,000 stay pax`)** with visual progress bar, and **Confirmed vs. Planned Attendee Activities & Tours**.
- **Role-Tailored KPIs:** Automatically adapts views for **ADMIN**, **Coordinators (`ICC`, `ICCA`, `CN`, `RC`)**, and **Assistant / Team Members (`CNA`, `RCA`)** showing active venues, total/my/due-today/overdue tasks, pending cost approvals, and delayed milestones.
- **Multi-Currency Cost Overview:** Aggregates latest authorized cost estimates grouped by currency.
- **Interactive Analytics Charts (Recharts):** Survey Pipeline by Status and Task Distribution by Status.
- **Recent Team Activity Panel:** Live feed of the latest append-only audit events (for authorized roles).

---

### 2. Kochi Venues & Site Surveys (`/surveys`, `/surveys/[id]`)
- **Venue Comparison Matrix (`/surveys`):**
  - Filterable by **Venue Type** (`Indoor`, `Outdoor`, `Hybrid`), **Status**, and keyword search.
  - Compares candidate venues side by side on **Seating Capacity** (highlighted green with `✓` when ≥ 10,000 pax), **Parking Capacity**, **Distance from Kochi Airport (km)**, **Latest Cost Estimate**, and **Negotiation Stage**.
  - Assigns atomic reference numbers (`SRV-YYYY-NNNN`) and defaults new venues to **Kochi, Kerala, India**.
- **11-Section Venue Profile (`/surveys/[id]`):**
  - **A. Overview:** Full location details, GPS coordinates, Indoor/Outdoor/Hybrid type, seating & parking capacity, airport distance, owner, team assignments, status workflow, overall evaluation, and **Confidentiality Access Control** (grant/revoke explicit access to specific users or roles).
  - **B. Inspection Checklist:** Apply reusable checklist templates (including the pre-seeded **`Kochi Event Venue Inspection (10,000 Pax)`** template) with 8 dynamic response types (`Yes/No`, `Pass/Fail`, `Satisfactory/Unsatisfactory`, `Numeric`, `Text`, `Dropdown`, `Date`, `Not Applicable`). Enforces mandatory checklist completion before moving a venue to `Under Review`, `Approved`, or `Completed`.
  - **C. Pros & Cons:** Structured Advantages, Disadvantages, Opportunities, and Risks with author, timestamp, and per-item confidentiality.
  - **D. General Notes:** Site visit observations with per-note confidentiality controls.
  - **E. Research & Reference Findings:** External links (strictly `http://` / `https://` validated), sources, categories, and confidentiality classifications.
  - **F. Documents & Attachments:** Private uploads (PDF, DOCX, XLSX, JPEG, PNG), version tracking, and authorized downloads.
  - **G. Cost Estimation (Inline):** Full cost estimator embedded directly inside each venue profile (Hall Rent, Parking, Audio/Video, Bio Toilets, GST %, live totals, approval & Excel/PDF exports).
  - **H. Negotiation History:** Linked commercial negotiation threads and current stage.
  - **I. Tasks & Follow-Ups:** Linked venue tasks with direct navigation.
  - **J. Timeline & Milestones:** Linked venue milestones and deadlines.
  - **K. Activity History:** Venue-scoped append-only audit log.

---

### 3. Kochi Hotels & Stays Management (`/hotels`)
- **1,000-Guest Stay Coverage Tracker:** Live progress bar showing **Blocked Beds / 1,000 Stay Target (`%`)**, **Confirmed Beds**, **Remaining Guests to Place**, **Total Blocked Rooms**, and **Estimated Stay Budget (incl. GST)** — clearly noting the remaining 9,000 self-arranged attendees.
- **Hotel & Room Block Directory:**
  - Tracks **Star Category** (`5-Star`, `4-Star`, `3-Star`, `Resort`, `Service Apartment`, `Budget`), **Kochi Area** (Marine Drive, Bolgatty, Edappally, Kakkanad, Fort Kochi, Airport, etc.), and **Distance to Main Venue (km)**.
  - Tracks **Total Rooms**, **Blocked Rooms**, **Guests per Room**, **Nights**, **Nightly Rate**, **GST (%)**, **Meal Plan** (EP/CP/MAP/AP), and **Hotel Sales Contact**.
  - Server-side `Decimal` calculation of base room-nights cost, GST amount, and total with GST.
  - Inline status workflow: `Shortlisted` → `Site Visited` → `Proposal Received` → `Negotiating` → `Blocked` → `Confirmed` / `Rejected`.

---

### 4. Attendee Activities & Kochi Tourist Attractions (`/activities`)
- **Activity & Excursion Coordination Board:** Plans sightseeing tours, cultural programs, excursions, dining/gala events, VIP hospitality, and hotel-to-venue shuttle loops.
- **1-Click Kochi Quick Presets:**
  - `Fort Kochi Heritage Tour`
  - `Backwater Houseboat Cruise`
  - `Kathakali & Cultural Evening`
  - `Athirappilly Waterfalls Trip`
  - `Hotel ↔ Venue Shuttle Loop`
- **Coordination Tracking:** Tracks scheduled date & time slot, batch capacity, expected attendees, assigned internal **Team Coordinator**, tour vendor name & phone, shuttle/bus transport notes, estimated INR cost, and inline confirmation status (`Planned` → `Vendor Contacted` → `Confirmed` → `In Progress` → `Completed`).

---

### 5. Cost Estimator & GST Engine (`/costs` & Survey Tab `G`)
- **Server-Side Decimal Precision:** Uses PostgreSQL `DECIMAL(18,4)` and `Prisma.Decimal` for all line totals, category subtotals, contingency %, additional charges, **GST / Tax (%)**, and grand totals (zero floating-point drift).
- **15 Default Categories + Custom Categories:** Includes **Hall Rent**, **Parking**, **Audio / Video**, **Bio Toilets**, Utilities, Logistics, Transportation, Infrastructure, Equipment, Installation, Maintenance, Labour, Permits & Licences, Additional Costs, and Miscellaneous — plus admin creation of additional categories.
- **Quick-Fill Presets & Draft Controls:** One-click buttons for Hall Rent, Parking, Audio/Video, Bio Toilets, Generator/Power, and Security & Labour; add or delete draft items; edit GST %, Contingency %, and Additional Charges inline.
- **Immutable Version History & Approvals:**
  - `Draft` → `Submitted` → `Approved` / `Rejected` / `Superseded`.
  - Approved versions are **permanently locked** against silent edits; use **Clone New Revision** to create version `v2`, `v3`, etc. Approving a newer version automatically marks the previous approved version `Superseded`.
  - Version-to-version variance comparison (`compareCostVersions`).
- **Authorized Exports:** Export any authorized cost version to **Excel (.xlsx)** or **PDF** (with GST breakdown) via `/api/surveys/[id]/cost-estimates/[versionId]/export`.

---

### 6. Commercial Negotiation Tracking (`/negotiations`)
- **Chronological Negotiation Threads:** Linked to candidate venues with counterparty name, confidentiality level, and 10 commercial stages (`Not Started`, `Initial Discussion`, `Proposal Submitted`, `Under Negotiation`, `Counteroffer Received`, `Awaiting Approval`, `Agreed`, `Rejected`, `On Hold`, `Closed`).
- **Commercial Position Logging:** Records proposed amounts, counteroffers, currency, commercial details, next actions, and follow-up dates.
- **Preserved Edit History (`NegotiationEntryRevision`):** Editing an entry automatically snapshots the complete pre-edit state and edit reason inside a database transaction — historical offers are never erased.
- **Threaded Discussions:** Nested replies (`NegotiationReply`) preserving original authors, timestamps, and per-reply confidentiality.

---

### 7. Task Management & Follow-Ups (`/tasks`, `/tasks/[id]`)
- **Survey-Linked & Standalone Tasks:** Atomic reference IDs (`TSK-YYYY-NNNN`), priority levels (`Low`, `Medium`, `High`, `Critical`), start/due dates, estimated/actual hours, and multi-user assignments.
- **Lifecycle & Protection:**
  - 8 statuses: `Open`, `Assigned`, `In Progress`, `Awaiting Response`, `Under Review`, `Completed`, `Reopened`, `Cancelled`.
  - Assignees post `%` progress updates and status transitions; managers review and finalize completion.
  - **Completed tasks cannot be modified directly** — reopening requires `task:reopen` permission and a mandatory documented reason.
  - **Archival Retention:** Tasks are archived (`archivedAt`), never physically deleted, preserving complete audit history.
- **Discussions & Clarifications:** Threaded comments with a dedicated **Clarification Request** flag and private task attachments.

---

### 8. Unified Work Progress, Timeline & Individual Tasks (`/timeline`)
- **Overall Work Progress Banner:** Live combined completion `%` across all authorized project milestones and user-assigned tasks, with completed counts and overdue highlights.
- **5 Interactive Views:**
  1. **Timeline:** Unified chronological stream of Milestones + User-Assigned Tasks, each with assignee names, `%` progress bar, latest update summary, and direct links.
  2. **By Person:** Individual team member progress cards showing each person's average completion `%`, completed/overdue counts, and every task & milestone assigned to them.
  3. **Calendar:** Month-by-month deadline overview across milestones and tasks.
  4. **List:** Unified table with progress bars and inline milestone status controls.
  5. **Kanban:** 5-column workflow board (`Not Started / Open`, `In Progress`, `On Hold / Review`, `Delayed / Overdue`, `Completed`).
- **Multi-Criteria Filters:** Filter by **Type** (`Milestones & Tasks`, `Milestones Only`, `Tasks Only`), **Team Member**, **Venue / Survey**, and **Stage**.

---

### 9. Weekly Management Reporting & Multi-Format Exports (`/reports`)
- **8-Section Executive Report (Sections A–H):**
  - **A. Executive Summary** (active/new/completed/awaiting surveys, overall task progress %)
  - **B. Survey Evaluation** (venue-wise evaluation, advantages, disadvantages, risks)
  - **C. Task Summary** (total, completed, pending, overdue)
  - **D. Cost Summary** (survey estimates, category totals, approved vs. pending counts)
  - **E. Negotiation Summary** (stages, proposed/counteroffer positions, follow-ups)
  - **F. Upcoming Activities** (upcoming milestones & deadlines)
  - **G. Team Performance** (assigned, completed, outstanding per member)
  - **H. Management Attention** (critical risks, pending cost approvals, overdue high-priority tasks, delayed milestones)
- **Print-Ready Multi-Format Exports (`/api/reports/[id]/export`):**
  - **PDF** (`@react-pdf/renderer`) — branded header, structured tables, page numbers, footer.
  - **Excel (`.xlsx`)** (`ExcelJS`) — multi-sheet executive workbook (Summary, Surveys, Costs, Negotiations, Team & Attention).
  - **Word (`.docx`)** (`docx`) — formatted management document with headers, footers, tables, and page numbers.
- **Strict Permission Scoping:** Reports only aggregate data the generator is authorized to access, record `maxConfidentiality`, verify authorization on every export download, and log `ReportGenerationHistory`.
- **Scheduled Weekly Generation:** Automated Vercel Cron (`/api/cron/weekly-report`, Fridays 18:00 UTC) capped strictly at `INTERNAL` confidentiality.

---

### 10. Private Document Storage (`/api/attachments/*`)
- **Private S3-Compatible Storage (Supabase Storage):** Files are stored in your private bucket (`Project Kochi Documents`) under `private/<entity>/<id>/<uuid>-<filename>` with public access disabled.
- **Upload Security:** Validates extension allowlist (`PDF`, `DOCX`, `XLSX`, `JPEG`, `PNG`), **binary magic-byte signatures** (`file-type`), configurable max file size (`25 MB`), filename sanitization, SHA-256 checksums, and document versioning.
- **Authorized Download Proxy:** Every download streams through `/api/attachments/[id]/download` after verifying session, `attachment:download` permission, parent entity ACL, and attachment confidentiality, sending `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`, and writing an `ATTACHMENT_DOWNLOADED` audit log.

---

### 11. Permission-Aware Global Search (`/search`, `/api/search`)
- Unified top-bar search across **Venues/Surveys**, **Tasks**, **Negotiations**, **Cost Estimates**, **Research Findings**, and **Team Members**.
- Enforces role permissions and `ConfidentialAccessGrant` rules at query time so restricted records are never exposed in search results.

---

### 12. Notifications & Automated Follow-Up Reminders (`/notifications`, `/api/cron/reminders`)
- **In-App Inbox & Preferences:** Mark read / mark all read, configure in-app & email channels, upcoming due-date lead days, stale-task thresholds, and weekly digests.
- **Automated Daily Reminder Scanner (`/api/cron/reminders`):** Scans tasks due today, upcoming deadlines, overdue tasks, stale tasks without updates, pending cost approvals, and negotiation follow-up dates.
- **Deduplication & Retry Queue:** Unique `dedupeKey` prevents duplicate alerts; `NotificationDeliveryLog` retries failed Resend email deliveries safely.
- **Zero Confidential Leakage in Emails:** Outbound emails for `CONFIDENTIAL` or `HIGHLY_CONFIDENTIAL` records omit all titles, amounts, and notes, sending only a generic alert and authenticated portal link.

---

### 13. Roles, Permissions, Administration & Security (`/admin/*`, `/profile`)
- **User ID + Password Authentication:** No public self-registration; only administrators create accounts. Uses **Argon2id** password hashing, constant-time dummy verification (anti-enumeration), strong 12+ char complexity rules, forced password change on initial login/reset, and per-IP + per-UserID brute-force lockouts.
- **Stateful Single-Query DB Sessions:** Opaque SHA-256 hashed tokens in PostgreSQL `Session` with HTTP-only `SameSite=Lax` cookies, configurable idle & absolute expiration, instant revocation on user deactivation or password change, optimized into a **single SQL round-trip** with `React.cache()`.
- **Roles Configured for Project Kochi:**
  - **`ADMIN`** *(internal `SUPER_ADMIN` — full system, user, role, audit & security governance)*
  - **`ICC`** *(lead coordinator — full operational, venue, hotel, activity, cost, task & reporting permissions)*
  - **`ICCA`** *(assistant lead coordinator)*
  - **`CN`** *(coordinator)*
  - **`CNA`** *(assistant team member)*
  - **`RC`** *(regional coordinator)*
  - **`RCA`** *(regional assistant)*
  - *Extensible:* Administrators can create additional custom roles, toggle any of the **48 granular permissions** in **Roles & Permissions** (`/admin/roles`), and set **per-user Allow / Deny overrides** (explicit Deny always takes precedence) in **Team Management** (`/admin/users/[id]`).
- **4 Confidentiality Classifications:** `GENERAL`, `INTERNAL`, `CONFIDENTIAL`, and `HIGHLY_CONFIDENTIAL`, enforced server-side via centralized `src/lib/authz/permissions.ts` and `ConfidentialAccessGrant` records.
- **Append-Only Audit Trail (`/admin/audit`):** Tracks logins, logouts, account changes, permission edits, confidential record accesses, uploads/downloads, cost approvals, negotiation edits, task transitions, and report exports — automatically redacting passwords/tokens/secrets and protected at the PostgreSQL level by trigger `trg_activity_log_immutable`.
- **Admin Workspaces:**
  - `/admin/users` & `/admin/users/[id]` — Create/edit/activate/deactivate users, reset passwords, assign roles, set permission overrides, view assigned tasks.
  - `/admin/roles` — Full 48-permission matrix editor & custom role creator.
  - `/admin/checklists` — Reusable inspection checklist template builder.
  - `/admin/settings` — Live `SystemConfig` editor (session timeouts, lockout thresholds, currency, reminder cadence, `event.targetAttendees`, `event.stayTargetAttendees`).
  - `/admin/audit` — Centralized Activity Log viewer.

---

## Application Route & API Map

| Category | Routes |
| :--- | :--- |
| **Core Workspaces** | `/`, `/surveys`, `/surveys/[id]`, `/hotels`, `/activities`, `/costs`, `/negotiations`, `/tasks`, `/tasks/[id]`, `/timeline`, `/reports`, `/search`, `/notifications`, `/profile`, `/login` |
| **Administration** | `/admin/users`, `/admin/users/[id]`, `/admin/roles`, `/admin/checklists`, `/admin/settings`, `/admin/audit` |
| **API Route Handlers** | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/session`, `POST /api/attachments/upload`, `GET /api/attachments/[id]/download`, `GET /api/search`, `GET /api/reports/[id]/export`, `GET /api/surveys/[id]/cost-estimates/[versionId]/export`, `GET/POST /api/cron/reminders`, `GET/POST /api/cron/weekly-report`, `GET /api/health` |

---

## Technology Stack

- **Framework & Language:** Next.js 15 (App Router, Server Components, Server Actions, Route Handlers), React 19, TypeScript (strict mode)
- **Database & ORM:** PostgreSQL (Supabase), Prisma ORM 6 (3 versioned SQL migrations + DB security hardening trigger)
- **Security & Validation:** `@node-rs/argon2`, Zod, React Hook Form, `file-type` (magic-byte inspection), strict CSP/HSTS/X-Frame-Options headers
- **UI & Charts:** Tailwind CSS, Lucide Icons, Recharts
- **Exports & Storage & Email:** `@react-pdf/renderer` (PDF), `ExcelJS` (Excel), `docx` (Word), `@aws-sdk/client-s3` (Private S3/Supabase Storage), `Resend` (Email)
- **Testing:** Vitest (**11 test suites, 36 unit & security tests**)
- **Hosting:** Vercel (`syd1` Sydney function region co-located with Supabase `ap-southeast-2`, plus Vercel Cron)

---

## Local Development & Verification Commands

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (never commit .env)
cp .env.example .env

# 3. Apply versioned migrations and seed initial roles, categories & admin
npm run db:migrate:deploy
npm run db:seed

# 4. Run local development server
npm run dev

# 5. Verification checks
npm run typecheck   # Strict TypeScript validation
npm test            # 11 test suites / 36 unit & security tests
npm run build       # Prisma Client generation + Next.js production build
```

---

## Architecture & Operations Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Modular domain architecture, request lifecycle, and technology trade-offs
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — Normalized PostgreSQL schema specification, indexing, and transactions
- [docs/ER_DIAGRAM.md](docs/ER_DIAGRAM.md) — Domain Mermaid entity-relationship diagrams
- [docs/ROLE_PERMISSION_MATRIX.md](docs/ROLE_PERMISSION_MATRIX.md) — RBAC permission taxonomy and confidentiality ACL pipeline
- [docs/SECURITY.md](docs/SECURITY.md) — Threat model, Argon2id, session security, IDOR/XSS/CSRF defenses, and audit redaction
- [docs/API_DESIGN.md](docs/API_DESIGN.md) — Server Actions, Route Handlers, Cron security, and error envelopes
- [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md) — 6-phase incremental engineering roadmap
- [docs/DATABASE_SETUP.md](docs/DATABASE_SETUP.md) — PostgreSQL setup, least-privilege roles, and PITR backup/recovery runbook
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel deployment checklist and environment variable reference
