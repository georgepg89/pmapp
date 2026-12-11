# Application Security Architecture

## 1. Security Posture & Principles

This platform manages commercially sensitive site evaluations, cost estimates, and counterparty negotiations. Security is enforced as a non-bypassable server-side architecture:

- **Deny-by-default** across all Server Components, Server Actions, Route Handlers, Search endpoints, File Downloads, and Export Generators.
- **Zero trust in client state:** User identity, roles, permissions, monetary calculations, and record ownership are always derived from the verified server session and PostgreSQL state.
- **No metadata leakage:** Unauthorized resource lookups return uniform `404 Not Found` (or generic `Invalid credentials` on login) so attackers cannot enumerate valid IDs or User IDs.

---

## 2. Authentication & Session Security

### 2.1 Login & Password Policy
- **User ID + Password:** Users authenticate using an admin-provisioned `loginId` and password. Public registration is disabled.
- **Argon2id Hashing:** Passwords are hashed using Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 1`) with per-password random salts.
- **Anti-Enumeration:** On login, if `loginId` does not exist, the server verifies the password against a precomputed dummy Argon2id hash to match response timing and returns the same generic `"Invalid User ID or password"` error.
- **Password Policy:** Minimum 12 characters, complexity validation via Zod, forced password change flag (`mustChangePassword`) on admin-created accounts and admin-initiated password resets.

### 2.2 Brute-Force Protection & Rate Limiting
- **Per-UserID Lockout:** After 5 consecutive failed logins (`SystemConfig.maxFailedLogins`), `User.lockedUntil` is set with exponential backoff (e.g., 15 minutes).
- **Per-IP Rate Limiting:** Sliding-window rate limiting on `/api/auth/login`, `/api/attachments/upload`, and `/api/search` (backed by Upstash Redis when configured, with PostgreSQL `LoginAttempt` fallback for single-region deployments).
- **Audit Recording:** All login successes, failures, lockouts, and logouts are written to `ActivityLog`.

### 2.3 Session Management
- **Opaque Cryptographic Token:** 32 random bytes (`crypto.randomBytes(32)`), Base64URL encoded in cookie; only `SHA-256(token)` is stored in `Session.tokenHash`.
- **Cookie Flags:** `HttpOnly`, `Secure` (in production/HTTPS), `SameSite=Lax`, `Path=/`.
- **Dual Expiration Policy:**
  - **Idle Timeout:** Configurable via `SystemConfig` (default: 30 minutes). `idleExpiresAt` slides forward on authenticated activity.
  - **Absolute Lifetime:** Configurable (default: 12 hours).
- **Immediate Revocation:** Deactivating a user (`isActive = false`), changing a password, or admin-resetting a password immediately revokes all active rows in `Session` (`revokedAt = NOW()`). Every request validates `user.isActive === true` against the database.

---

## 3. Authorization & IDOR Prevention

- **Centralized Enforcement:** `src/lib/authz` provides:
  - `requireSession()`: Validates session & active account.
  - `authorize(actor, permission, entity?)`: Verifies role + `UserPermissionOverride` + assignment scope + `ConfidentialAccessGrant`.
  - `buildSurveyScopeWhere(actor)`, `buildTaskScopeWhere(actor)`, etc.: Generates Prisma `WHERE` clauses injected directly into list, dashboard, search, and report queries so unauthorized rows are never fetched from PostgreSQL.
- **UUIDv4 Identifiers:** Non-sequential UUIDs prevent predictable URL guessing, reinforced by mandatory server-side ACL checks on every `[id]` lookup.
- **Strict DTO Projection:** Prisma `select` clauses explicitly whitelist returned fields; `passwordHash`, `tokenHash`, internal lock flags, and restricted sibling notes are never serialized.

---

## 4. Confidentiality & Leakage Prevention

1. **Email Notifications:** Email payloads sent via Resend **never** include confidential survey titles, negotiation amounts, cost figures, or note bodies. For `CONFIDENTIAL` or `HIGHLY_CONFIDENTIAL` entities, emails send a generic alert (`"You have a new confidential update requiring your attention"`) with an authenticated portal link.
2. **Global Search:** Search queries enforce both module permissions and `ConfidentialAccessGrant` filters at the SQL/Prisma query level before ranking or returning results.
3. **Exports (PDF / XLSX / DOCX):** Weekly and survey reports query data strictly under the requesting user's authorization context (`actor`). Scheduled reports only include records up to the configured non-confidential ceiling (or explicit designated executive role scope) and log `maxConfidentiality` in `WeeklyReport`.
4. **Confidential Access Audit:** Granting, modifying, or revoking `ConfidentialAccessGrant` records—and viewing or downloading `CONFIDENTIAL` / `HIGHLY_CONFIDENTIAL` records—is recorded in `ActivityLog`.

---

## 5. File & Document Security

- **Private Object Storage Only:** Files are stored in a private Vercel Blob store or private S3-compatible bucket with public access disabled. No permanent public URLs are generated or exposed.
- **Upload Validation:**
  - Strict allowlist of extensions & MIME types: `.pdf`, `.docx`, `.xlsx`, `.jpg/.jpeg`, `.png`.
  - Server-side **magic-byte inspection** (`file-type`) verifying actual binary header matches declared MIME type.
  - Configurable maximum file size (e.g., 25 MB) enforced before streaming to object storage.
  - Filename sanitization (`path.basename`, stripped control characters) and random UUID `storageKey`.
- **Authorized Download Proxy (`/api/attachments/[id]/download`):**
  - Verifies active session + `attachment:download` + parent entity read permission + `Attachment.confidentiality` ACL.
  - Streams file with `Content-Disposition: attachment; filename="..."`, `X-Content-Type-Options: nosniff`, and `Cache-Control: private, no-store`.
  - Records download in `ActivityLog`.

---

## 6. Input Validation, XSS, CSRF & SQL Injection

- **SQL Injection:** 100% parameterized Prisma queries. Raw SQL (only if needed for trigram search or atomic counters) uses `Prisma.sql` tagged templates—never string concatenation.
- **XSS:** React automatic escaping + strict `Content-Security-Policy`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` headers configured in `next.config.ts` / `middleware.ts`. No `dangerouslySetInnerHTML` on user-supplied text.
- **CSRF:** Next.js Server Actions enforce `Origin`/`Host` matching; custom mutating Route Handlers verify `Origin` header + `SameSite=Lax` session cookie.
- **Safe Error Handling:** Production error responses return sanitized error codes and correlation IDs; stack traces, SQL errors, and secrets are logged server-side only (with redaction).

---

## 7. Audit Log Immutability & Redaction

- `ActivityLog` has no `update` or `delete` methods in application code.
- **Optional PostgreSQL Hardening:** Migration includes a database trigger (or dedicated least-privilege app role) preventing `UPDATE` and `DELETE` on `ActivityLog`.
- **Redaction Filter:** The audit service strips keys matching `password`, `token`, `secret`, `authorization`, `cookie`, and `hash` before persisting `metadata`, `previousValue`, or `newValue`.

---

## 8. Environment, Secrets & Backup/Recovery Strategy

- **Secrets Management:** All credentials (`DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `RESEND_API_KEY`, `STORAGE_*`, `CRON_SECRET`) are stored in Vercel Environment Variables per environment (`development`, `preview/staging`, `production`). `.env*` files (except `.env.example`) are `.gitignore`d.
- **Least-Privilege DB Access:** Application runtime uses a least-privilege PostgreSQL role (no DDL, no superuser); migrations run in CI/CD using a separate migration role via `DIRECT_URL`.
- **Backup & Recovery:**
  - **PostgreSQL:** Enable Point-in-Time Recovery (PITR) + automated daily encrypted snapshots retained for 30 days (weekly snapshots 90 days). Target **RPO: ≤ 15 minutes**, **RTO: ≤ 2 hours**.
  - **Object Storage:** Enable bucket versioning and server-side encryption (SSE-S3 / SSE-KMS).
  - **Quarterly Restore Drills:** Documented runbook in `docs/` (Phase 6) verifying clean restore to a staging DB and checksum validation against `Attachment.sha256`.
