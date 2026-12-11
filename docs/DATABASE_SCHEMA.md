# PostgreSQL & Prisma Database Schema Specification

## 1. Schema Design Standards

- **Primary Keys:** UUID v4 (`@id @default(uuid()) @db.Uuid`) for all business entities to prevent sequential ID enumeration (IDOR mitigation).
- **Human-Readable Reference Codes:** Dedicated indexed codes (`SRV-2026-0001`, `TSK-2026-0001`, `RPT-2026-W50`) generated atomically via database sequence counters.
- **Monetary & Numeric Precision:** All financial quantities, unit prices, percentages, and totals use `@db.Decimal(18, 4)` (or `Decimal(7, 4)` for percentages/rates). No floating-point (`Float`) columns for money.
- **Timestamps & Retention:** Every mutable table includes `createdAt` and `updatedAt`. Retainable records (`Survey`, `Task`, `Attachment`, `CostEstimate`, `NegotiationThread`, `SurveyObservation`, `ResearchFinding`) use `deletedAt` / `archivedAt` soft-deletion instead of physical `DELETE`.
- **Immutability:** `ActivityLog`, approved `CostEstimateVersion`, `NegotiationEntryRevision`, and `ReportGenerationHistory` are append-only from application code.
- **Cascading Rules:**
  - `Restrict` / `NoAction` on user audit references (`createdById`, `updatedById`, `authorId`) and financial/historical links so deleting or deactivating a user never destroys historical accountability.
  - `Cascade` only on structural ownership rows (e.g., `RolePermission` when a custom unused `Role` is deleted, `Session` cleanup when purged).

---

## 2. Enumerations

```prisma
enum ConfidentialityLevel {
  GENERAL
  INTERNAL
  CONFIDENTIAL
  HIGHLY_CONFIDENTIAL
}

enum SurveyStatus {
  DRAFT
  PLANNED
  IN_PROGRESS
  UNDER_REVIEW
  APPROVED
  ON_HOLD
  COMPLETED
  ARCHIVED
}

enum PriorityLevel {
  LOW
  MEDIUM
  HIGH
  CRITICAL
}

enum ChecklistResponseType {
  YES_NO
  PASS_FAIL
  SATISFACTORY_UNSATISFACTORY
  NUMERIC
  TEXT
  DROPDOWN
  DATE
  NOT_APPLICABLE
}

enum ChecklistItemStatus {
  PENDING
  COMPLETED
  FLAGGED
  NOT_APPLICABLE
}

enum ObservationType {
  ADVANTAGE
  DISADVANTAGE
  OPPORTUNITY
  RISK
  OBSERVATION
}

enum CostStatus {
  ESTIMATED
  CONFIRMED
}

enum CostVersionStatus {
  DRAFT
  SUBMITTED
  APPROVED
  REJECTED
  SUPERSEDED
}

enum NegotiationStage {
  NOT_STARTED
  INITIAL_DISCUSSION
  PROPOSAL_SUBMITTED
  UNDER_NEGOTIATION
  COUNTEROFFER_RECEIVED
  AWAITING_APPROVAL
  AGREED
  REJECTED
  ON_HOLD
  CLOSED
}

enum MilestoneStatus {
  NOT_STARTED
  IN_PROGRESS
  ON_HOLD
  COMPLETED
  DELAYED
  CANCELLED
}

enum TaskStatus {
  OPEN
  ASSIGNED
  IN_PROGRESS
  AWAITING_RESPONSE
  UNDER_REVIEW
  COMPLETED
  REOPENED
  CANCELLED
}

enum NotificationChannel {
  IN_APP
  EMAIL
}

enum NotificationDeliveryStatus {
  PENDING
  SENT
  FAILED
  SKIPPED
}

enum ExportFormat {
  PDF
  XLSX
  DOCX
}

enum ConfidentialEntityType {
  SURVEY
  OBSERVATION
  RESEARCH_FINDING
  ATTACHMENT
  COST_ESTIMATE
  NEGOTIATION_THREAD
  NEGOTIATION_ENTRY
  TASK
  WEEKLY_REPORT
}
```

---

## 3. Entity Catalog

### 3.1 Identity, RBAC & Configuration

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `User` | Internal team accounts | `id (UUID PK)`, `loginId (String UNIQUE)`, `email (String UNIQUE)`, `fullName`, `jobTitle`, `department`, `passwordHash`, `isActive (Boolean default true)`, `mustChangePassword`, `failedLoginAttempts`, `lockedUntil`, `lastLoginAt`, `passwordChangedAt`, `createdAt`, `updatedAt` |
| `Role` | Extensible RBAC roles | `id (UUID PK)`, `code (String UNIQUE)`, `name`, `description`, `isSystem (Boolean)`, `isActive (Boolean)`, `createdAt`, `updatedAt` |
| `Permission` | Atomic capability definitions | `id (UUID PK)`, `code (String UNIQUE)` (e.g. `survey:view`, `cost:approve`), `module`, `action`, `description` |
| `RolePermission` | Role-to-permission mapping | `roleId (FK)`, `permissionId (FK)`, `@@id([roleId, permissionId])` |
| `UserRole` | User-to-role assignments | `id (UUID PK)`, `userId (FK)`, `roleId (FK)`, `assignedById (FK)`, `assignedAt`, `@@unique([userId, roleId])` |
| `UserPermissionOverride` | Per-user grant/deny overrides | `id (UUID PK)`, `userId (FK)`, `permissionId (FK)`, `granted (Boolean)` (true = allow, false = explicit deny), `reason`, `updatedById (FK)`, `@@unique([userId, permissionId])` |
| `Session` | Stateful server sessions | `id (UUID PK)`, `userId (FK)`, `tokenHash (String UNIQUE)`, `ipAddress`, `userAgent`, `expiresAt`, `idleExpiresAt`, `revokedAt`, `createdAt` |
| `LoginAttempt` | Rate-limiting & audit telemetry | `id (UUID PK)`, `loginIdAttempted`, `ipAddress`, `success (Boolean)`, `failureReason`, `createdAt` |
| `SystemConfig` | Admin-managed app settings | `key (String PK)`, `value (Json)`, `description`, `updatedById (FK)`, `updatedAt` (e.g., idle timeout mins, max login attempts, default currency, reminder cadence) |
| `SequenceCounter` | Atomic human-readable reference IDs | `prefix (String PK)`, `year (Int)`, `currentValue (Int)`, `@@id([prefix, year])` |

### 3.2 Confidentiality & Resource-Level Access Control

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `ConfidentialAccessGrant` | Explicit access grants for `CONFIDENTIAL` / `HIGHLY_CONFIDENTIAL` records | `id (UUID PK)`, `entityType (ConfidentialEntityType)`, `entityId (UUID)`, `granteeUserId (UUID? FK User)`, `granteeRoleId (UUID? FK Role)`, `canView (Boolean)`, `canEdit (Boolean)`, `canExport (Boolean)`, `grantedById (UUID FK User)`, `expiresAt (DateTime?)`, `revokedAt (DateTime?)`, `createdAt` |

*Database Check Constraint:* Either `granteeUserId IS NOT NULL` or `granteeRoleId IS NOT NULL` (enforced via raw SQL migration `CHECK` constraint).
*Indexes:* `@@index([entityType, entityId, revokedAt])`, `@@index([granteeUserId, revokedAt])`, `@@index([granteeRoleId, revokedAt])`.

### 3.3 Location Surveys, Checklists, Observations & Research

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `Survey` | Core location survey record | `id (UUID PK)`, `referenceNo (String UNIQUE)`, `title`, `locationName`, `address`, `city`, `state`, `country`, `latitude (Decimal 10,7?)`, `longitude (Decimal 10,7?)`, `surveyDate`, `ownerId (FK User)`, `status (SurveyStatus)`, `priority (PriorityLevel)`, `description`, `overallEvaluation`, `confidentiality (ConfidentialityLevel)`, `createdById (FK)`, `updatedById (FK)`, `deletedAt`, `createdAt`, `updatedAt` |
| `SurveyAssignment` | Team members assigned to survey | `id (UUID PK)`, `surveyId (FK)`, `userId (FK)`, `assignmentRole`, `assignedById (FK)`, `createdAt`, `@@unique([surveyId, userId])` |
| `SurveyChecklistTemplate` | Reusable admin-configured templates | `id (UUID PK)`, `name`, `description`, `category`, `isActive`, `version`, `createdById (FK)`, `createdAt`, `updatedAt` |
| `ChecklistTemplateItem` | Template questions/criteria | `id (UUID PK)`, `templateId (FK)`, `sortOrder (Int)`, `name`, `description`, `category`, `responseType (ChecklistResponseType)`, `options (Json?)`, `isMandatory (Boolean)`, `isActive (Boolean)` |
| `SurveyChecklistResponse` | Survey-specific inspection answers | `id (UUID PK)`, `surveyId (FK)`, `templateItemId (FK? nullable for snapshot resilience)`, `itemNameSnapshot`, `categorySnapshot`, `responseTypeSnapshot`, `isMandatorySnapshot`, `status (ChecklistItemStatus)`, `responseValue (String?)`, `numericValue (Decimal 18,4?)`, `dateValue (DateTime?)`, `comments`, `completedById (FK?)`, `completedAt`, `createdAt`, `updatedAt` |
| `SurveyObservation` | Pros, cons, opportunities, risks, notes | `id (UUID PK)`, `surveyId (FK)`, `type (ObservationType)`, `title`, `content`, `confidentiality (ConfidentialityLevel)`, `authorId (FK)`, `updatedById (FK?)`, `deletedAt`, `createdAt`, `updatedAt` |
| `ResearchFinding` | Reference findings & external sources | `id (UUID PK)`, `surveyId (FK)`, `title`, `description`, `source`, `referenceUrl`, `category`, `confidentiality (ConfidentialityLevel)`, `authorId (FK)`, `updatedById (FK?)`, `deletedAt`, `createdAt`, `updatedAt` |

### 3.4 Private Document & Attachment Management

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `Attachment` | Metadata for privately stored files | `id (UUID PK)`, `entityType (ConfidentialEntityType)`, `entityId (UUID)`, `surveyId (UUID? FK Survey)`, `fileName`, `mimeType`, `sizeBytes (Int)`, `sha256 (String)`, `storageKey (String UNIQUE)`, `versionNumber (Int default 1)`, `parentAttachmentId (UUID? self-FK)`, `confidentiality (ConfidentialityLevel)`, `uploadedById (FK User)`, `deletedAt`, `createdAt` |

### 3.5 Cost Estimator

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `CostCategory` | Default & admin-added categories | `id (UUID PK)`, `code (String UNIQUE)`, `name`, `description`, `sortOrder`, `isSystem`, `isActive`, `createdById (FK)` |
| `CostEstimate` | Survey-level cost container | `id (UUID PK)`, `surveyId (FK)`, `title`, `currency (String default 'USD')`, `confidentiality (ConfidentialityLevel)`, `activeVersionId (UUID?)`, `createdById (FK)`, `deletedAt`, `createdAt`, `updatedAt` |
| `CostEstimateVersion` | Immutable once approved/superseded | `id (UUID PK)`, `estimateId (FK)`, `versionNumber (Int)`, `status (CostVersionStatus)`, `contingencyPercent (Decimal 7,4)`, `taxPercent (Decimal 7,4)`, `additionalCharges (Decimal 18,4)`, `subtotalAmount (Decimal 18,4)`, `contingencyAmount (Decimal 18,4)`, `taxAmount (Decimal 18,4)`, `grandTotalAmount (Decimal 18,4)`, `notes`, `submittedById (FK?)`, `submittedAt`, `approvedById (FK?)`, `approvedAt`, `rejectionReason`, `createdById (FK)`, `createdAt`, `updatedAt`, `@@unique([estimateId, versionNumber])` |
| `CostLineItem` | Granular line items per version | `id (UUID PK)`, `versionId (FK)`, `categoryId (FK CostCategory)`, `description`, `quantity (Decimal 18,4)`, `unit`, `unitPrice (Decimal 18,4)`, `lineTotal (Decimal 18,4)`, `vendorName`, `costStatus (CostStatus)`, `remarks`, `enteredById (FK)`, `updatedById (FK?)`, `createdAt`, `updatedAt` |

### 3.6 Negotiation Tracking

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `NegotiationThread` | Survey negotiation container | `id (UUID PK)`, `surveyId (FK)`, `title`, `counterpartyName`, `currentStage (NegotiationStage)`, `confidentiality (ConfidentialityLevel)`, `createdById (FK)`, `deletedAt`, `createdAt`, `updatedAt` |
| `NegotiationEntry` | Chronological log entries | `id (UUID PK)`, `threadId (FK)`, `subject`, `description`, `stage (NegotiationStage)`, `commercialDetails`, `proposedAmount (Decimal 18,4?)`, `counterOfferAmount (Decimal 18,4?)`, `currency (String default 'USD')`, `nextAction`, `followUpDate`, `confidentiality (ConfidentialityLevel)`, `createdById (FK)`, `lastUpdatedById (FK?)`, `createdAt`, `updatedAt` |
| `NegotiationEntryRevision` | Immutable snapshot before each edit | `id (UUID PK)`, `entryId (FK)`, `revisionNumber (Int)`, `snapshot (Json)`, `editedById (FK)`, `editReason`, `createdAt`, `@@unique([entryId, revisionNumber])` |
| `NegotiationReply` | Threaded discussion replies | `id (UUID PK)`, `entryId (FK)`, `parentReplyId (UUID? self-FK)`, `body`, `confidentiality (ConfidentialityLevel)`, `authorId (FK)`, `createdAt`, `updatedAt` |

### 3.7 Milestones & Task Management

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `ProjectMilestone` | Survey/project timeline milestones | `id (UUID PK)`, `surveyId (FK Survey)`, `title`, `description`, `category`, `startDate`, `dueDate`, `completedAt`, `assignedToId (FK? User)`, `relatedTaskId (UUID? FK Task)`, `status (MilestoneStatus)`, `priority (PriorityLevel)`, `createdById (FK)`, `deletedAt`, `createdAt`, `updatedAt` |
| `Task` | Actionable work items (survey or standalone) | `id (UUID PK)`, `referenceNo (String UNIQUE)`, `title`, `description`, `surveyId (UUID? FK Survey)`, `createdById (FK User)`, `priority (PriorityLevel)`, `startDate`, `dueDate`, `status (TaskStatus)`, `estimatedHours (Decimal 8,2?)`, `actualHours (Decimal 8,2?)`, `completedAt`, `reviewedById (FK?)`, `reviewedAt`, `reopenReason`, `confidentiality (ConfidentialityLevel)`, `archivedAt (DateTime?)`, `createdAt`, `updatedAt` |
| `TaskAssignment` | Primary & co-assignees | `id (UUID PK)`, `taskId (FK)`, `userId (FK)`, `isPrimary (Boolean default true)`, `assignedById (FK)`, `assignedAt`, `@@unique([taskId, userId])` |
| `TaskUpdate` | Progress logs & status transitions | `id (UUID PK)`, `taskId (FK)`, `authorId (FK)`, `previousStatus (TaskStatus?)`, `newStatus (TaskStatus?)`, `progressPercent (Int?)`, `summary`, `createdAt` |
| `TaskComment` | Discussion & clarification threads | `id (UUID PK)`, `taskId (FK)`, `parentCommentId (UUID? self-FK)`, `authorId (FK)`, `body`, `isClarificationRequest (Boolean)`, `confidentiality (ConfidentialityLevel)`, `createdAt`, `updatedAt` |

### 3.8 Notifications, Audit & Weekly Reports

| Table | Purpose | Key Columns & Constraints |
| :--- | :--- | :--- |
| `Notification` | In-app notifications (sanitized) | `id (UUID PK)`, `recipientId (FK User)`, `type`, `title`, `message` (redacted if confidential), `entityType`, `entityId`, `actionUrl`, `isRead (Boolean)`, `readAt`, `dedupeKey (String UNIQUE?)`, `createdAt` |
| `NotificationPreference` | Per-user channel preferences | `id (UUID PK)`, `userId (FK UNIQUE)`, `inAppEnabled`, `emailEnabled`, `dueSoonDaysBefore (Int default 2)`, `staleTaskDays (Int default 5)`, `digestEnabled`, `updatedAt` |
| `NotificationDeliveryLog` | Email dispatch tracking & retries | `id (UUID PK)`, `notificationId (FK?)`, `recipientId (FK User)`, `channel (NotificationChannel)`, `status (NotificationDeliveryStatus)`, `providerMessageId`, `attemptCount`, `lastError`, `nextRetryAt`, `dedupeKey (String UNIQUE)`, `sentAt`, `createdAt` |
| `ActivityLog` | Centralized append-only audit log | `id (UUID PK)`, `userId (UUID? FK User)`, `action (String)`, `entityType (String)`, `entityId (String?)`, `ipAddress`, `userAgent`, `metadata (Json?)`, `previousValue (Json?)`, `newValue (Json?)`, `createdAt` |
| `WeeklyReport` | Saved report metadata & snapshot | `id (UUID PK)`, `referenceNo (String UNIQUE)`, `title`, `periodStart`, `periodEnd`, `generatedById (FK User)`, `isScheduled (Boolean)`, `maxConfidentiality (ConfidentialityLevel)`, `summaryPayload (Json)`, `createdAt` |
| `ReportGenerationHistory` | Export audit & file reference | `id (UUID PK)`, `reportId (UUID FK WeeklyReport)`, `requestedById (FK User)`, `format (ExportFormat)`, `storageKey (String?)`, `status`, `createdAt` |

---

## 4. Indexing Strategy

- **Lookup & Filtering Indexes:**
  - `Survey`: `(status, priority, deletedAt)`, `(ownerId, deletedAt)`, `(city, country)`, `(surveyDate)`, `(confidentiality)`
  - `Task`: `(status, dueDate, archivedAt)`, `(surveyId, status)`, `(priority, dueDate)`, `(createdById)`
  - `TaskAssignment`: `(userId, taskId)`
  - `ProjectMilestone`: `(surveyId, dueDate, status)`, `(assignedToId, status)`
  - `CostEstimateVersion`: `(estimateId, status)`, `(status, createdAt)`
  - `NegotiationEntry`: `(threadId, createdAt)`, `(followUpDate, stage)`
  - `Attachment`: `(entityType, entityId, deletedAt)`, `(surveyId, deletedAt)`
  - `ActivityLog`: `(entityType, entityId, createdAt DESC)`, `(userId, createdAt DESC)`, `(action, createdAt DESC)`
  - `Notification`: `(recipientId, isRead, createdAt DESC)`
  - `NotificationDeliveryLog`: `(status, nextRetryAt)`
- **Full-Text Search:** PostgreSQL `pg_trgm` GIN indexes on `Survey.title`, `Survey.locationName`, `Survey.referenceNo`, `Task.title`, `Task.referenceNo`, `NegotiationEntry.subject`, and `ResearchFinding.title` to support fast permission-filtered `ILIKE` / trigram searches.

---

## 5. Transaction & Data Integrity Rules

1. **Cost Version Approval & Lock:** Changing a `CostEstimateVersion` to `APPROVED` runs inside a `$transaction`: verifies all line items, recalculates totals server-side, marks any prior `APPROVED` version on the same `CostEstimate` as `SUPERSEDED`, updates `CostEstimate.activeVersionId`, and appends an `ActivityLog` entry.
2. **Negotiation Edit Preservation:** Editing a `NegotiationEntry` inserts a `NegotiationEntryRevision` row capturing the exact pre-edit JSON state inside the same transaction as updating the entry.
3. **Completed Task Retention:** `Task` deletion endpoints are disabled for completed/historical tasks; archiving sets `archivedAt = NOW()` while preserving `TaskUpdate`, `TaskComment`, `TaskAssignment`, and `Attachment` relations.
4. **Append-Only Audit Protection:** Application services expose only `activityLog.create()`; Prisma middleware / DB role permissions deny `UPDATE` and `DELETE` on `ActivityLog`.
