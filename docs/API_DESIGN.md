# API & Server-Side Business Logic Design

## 1. Transport Architecture

The application uses Next.js App Router with a clear split between **Server Components** (initial authorized reads), **Server Actions** (UI mutations), and **Route Handlers** (binary streaming, auth cookies, search API, exports, and cron jobs).

### Standard Response Envelope

All Server Actions and JSON Route Handlers return a deterministic typed contract:

```ts
export type ActionResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      error: {
        code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION_ERROR" | "CONFLICT" | "RATE_LIMITED" | "INTERNAL_ERROR";
        message: string;
        fieldErrors?: Record<string, string[]>;
      };
    };
```

---

## 2. Route Handlers (`/api/*`)

### 2.1 Authentication
| Method & Path | Purpose | Security Controls |
| :--- | :--- | :--- |
| `POST /api/auth/login` | Authenticate via `loginId` + `password` | Zod validation, IP + LoginID rate limit, Argon2id constant-time check, sets `HttpOnly` session cookie, logs `ActivityLog` |
| `POST /api/auth/logout` | Terminate current session | Revokes DB session row, clears cookie, logs `ActivityLog` |
| `GET /api/auth/session` | Return sanitized current user + effective permission codes | Validates active session & `isActive` |

### 2.2 Attachments (Private Document Management)
| Method & Path | Purpose | Security Controls |
| :--- | :--- | :--- |
| `POST /api/attachments/upload` | Multipart upload linked to `entityType` + `entityId` | Session + upload permission + entity edit permission + magic-byte MIME check + size limit + SHA-256 + private storage write |
| `GET /api/attachments/[id]/download` | Stream file binary to authorized user | Session + download permission + parent entity view + `ConfidentialAccessGrant` check + `Content-Disposition: attachment` + audit log |

### 2.3 Global Search
| Method & Path | Purpose | Security Controls |
| :--- | :--- | :--- |
| `GET /api/search?q=...&type=...&confidentiality=...` | Permission-aware cross-module search | Queries Surveys, Tasks, Negotiations, Costs, Findings, and Users using centralized `scopeQuery(actor)` filters; confidential items excluded unless explicitly granted |

### 2.4 Reports & Exports
| Method & Path | Purpose | Security Controls |
| :--- | :--- | :--- |
| `POST /api/reports/weekly` | Generate & persist weekly report snapshot | `report:generate` + scopes all metrics/tables strictly to `actor` |
| `GET /api/reports/[id]/export?format=pdf\|xlsx\|docx` | Render and stream PDF, Excel, or Word report | `report:export` + validates requester's access to `report.maxConfidentiality` & underlying survey scope + records `ReportGenerationHistory` |
| `GET /api/surveys/[id]/cost-estimates/[versionId]/export?format=pdf\|xlsx` | Export authorized cost breakdown | `cost:export` + survey & cost confidentiality check |

### 2.5 Scheduled Cron Endpoints (Vercel Cron)
| Method & Path | Schedule | Purpose | Security Controls |
| :--- | :--- | :--- | :--- |
| `POST /api/cron/reminders` | Every 15–60 min (configurable) | Scan due today, upcoming, overdue, stale tasks, pending approvals, negotiation follow-ups; dispatch in-app + Resend email with `dedupeKey` & retry backoff | Verifies `Authorization: Bearer ${CRON_SECRET}` |
| `POST /api/cron/weekly-report` | Weekly (e.g., Friday 18:00 / configurable) | Generate scheduled non-confidential executive summary & notify subscribed management users | Verifies `Authorization: Bearer ${CRON_SECRET}` |

### 2.6 Health Check
| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Verifies Next.js runtime + lightweight `SELECT 1` DB connectivity (no secrets/version leaks) |

---

## 3. Domain Service Modules & Server Actions

All Server Actions (`src/modules/<domain>/actions.ts`) remain thin wrappers:
1. Validate input via Zod schema.
2. Obtain verified `actor = await requireSession()`.
3. Delegate to pure domain service (`src/modules/<domain>/service.ts`), which calls `authorize()` and executes Prisma transactions + `auditLog.record()`.

### Key Domain Operations

- **`users` Service:**
  - `createUser`, `updateUser`, `setUserActiveStatus` (revokes sessions on deactivation), `resetUserPassword` (generates temp password / sets `mustChangePassword`), `changeOwnPassword`, `assignUserRoles`, `setUserPermissionOverride`, `createCustomRole`, `updateRolePermissions`.
- **`surveys` Service:**
  - `createSurvey` (auto-generates `SRV-YYYY-NNNN` via `SequenceCounter`), `updateSurvey`, `assignSurveyMembers`, `addObservation` (Pros/Cons/Opportunities/Risks/Observations), `addResearchFinding`, `grantConfidentialAccess` / `revokeConfidentialAccess`.
- **`checklists` Service:**
  - `createChecklistTemplate`, `updateChecklistTemplate`, `applyTemplateToSurvey` (creates snapshot rows so future template edits don't corrupt past inspections), `saveChecklistResponse`.
- **`costs` Service:**
  - `createCostEstimate`, `createEstimateVersion` (clone from previous or blank), `upsertCostLineItem` (server computes `lineTotal = quantity * unitPrice` using `Decimal`, then recomputes `subtotalAmount`, `contingencyAmount`, `taxAmount`, `grandTotalAmount`), `submitEstimateVersion`, `approveEstimateVersion` (locks version & supersedes prior approved version), `rejectEstimateVersion`, `compareEstimateVersions(v1Id, v2Id)`.
- **`negotiations` Service:**
  - `createNegotiationThread`, `addNegotiationEntry` (updates thread `currentStage`), `editNegotiationEntry` (saves immutable `NegotiationEntryRevision` before updating), `addNegotiationReply` (supports threaded `parentReplyId`).
- **`tasks` & `milestones` Service:**
  - `createTask` (`TSK-YYYY-NNNN`), `assignTask`, `postTaskUpdate` (validates state transitions), `addTaskComment` (supports clarification flag), `reviewAndCompleteTask`, `reopenTask` (requires `reopenReason`), `archiveTask` (prevents physical deletion of completed tasks), `createMilestone`, `updateMilestone`, `getTimelineViewData` (Timeline, Calendar, List, Kanban datasets).
- **`reports` & `dashboard` Service:**
  - `generateWeeklyReportData(actor, periodStart, periodEnd)` assembling Sections A–H (Executive Summary, Survey Evaluation, Task Summary, Cost Summary, Negotiation Summary, Upcoming Activities, Team Performance, Management Attention).
  - `getDashboardData(actor)` returning tailored datasets for Admin, Project Manager, Team Member, and Management Viewer.
