# Role-Based & Confidential Access Control Matrix

## 1. Initial Roles & Extensibility

The RBAC model stores `Role`, `Permission`, `RolePermission`, `UserRole`, and `UserPermissionOverride` in PostgreSQL so administrators can create custom roles or adjust individual user permissions without code deployments.

| Role Code | Role Name | Intended Organizational Scope |
| :--- | :--- | :--- |
| `SUPER_ADMIN` | Super Administrator | Full system governance, security configuration, role/permission management, audit visibility, break-glass oversight. |
| `ADMIN` | Administrator | Team onboarding/deactivation, checklist & cost category configuration, operational oversight across surveys/tasks. |
| `PROJECT_MANAGER` | Project Manager | Owns and coordinates assigned/managed surveys, assigns team members and tasks, reviews tasks, tracks milestones & negotiations. |
| `SURVEY_MEMBER` | Survey Team Member | Conducts site inspections, fills checklists, adds pros/cons & research findings, updates assigned tasks, posts negotiation notes where permitted. |
| `FINANCE_ANALYST` | Finance / Cost Analyst | Builds, revises, and validates cost estimates, tracks commercial proposals, exports authorized financial breakdowns. |
| `MANAGEMENT_VIEWER` | Management / Viewer | Read-only executive oversight across authorized surveys, dashboards, cost summaries, negotiations, and weekly management reports. |

---

## 2. Permission Matrix

**Legend:** `✓` = Granted by default role | `S` = Scoped (Own / Assigned records only) | `—` = Denied by default

| Module | Permission Code | SUPER_ADMIN | ADMIN | PROJECT_MANAGER | SURVEY_MEMBER | FINANCE_ANALYST | MANAGEMENT_VIEWER |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Users & Admin** | `users:view` | ✓ | ✓ | ✓ (directory) | ✓ (directory) | ✓ (directory) | ✓ (directory) |
| | `users:manage` (create/edit/deactivate/reset) | ✓ | ✓ | — | — | — | — |
| | `permissions:manage` (roles & overrides) | ✓ | ✓ (non-super) | — | — | — | — |
| | `config:manage` (app/reminder/currency settings) | ✓ | ✓ | — | — | — | — |
| | `audit:view` (centralized ActivityLog) | ✓ | ✓ | — | — | — | ✓ (summary) |
| **Surveys** | `survey:view` | ✓ | ✓ | ✓ | S (assigned/general) | S (assigned/general) | ✓ |
| | `survey:create` | ✓ | ✓ | ✓ | — | — | — |
| | `survey:edit` | ✓ | ✓ | S (owned/assigned) | S (assigned) | — | — |
| | `survey:delete` (archive/soft-delete) | ✓ | ✓ | — | — | — | — |
| | `survey:assign` | ✓ | ✓ | S (owned/assigned) | — | — | — |
| | `survey:approve` | ✓ | ✓ | ✓ | — | — | — |
| | `survey:export` | ✓ | ✓ | ✓ | — | S | ✓ |
| **Checklists** | `checklist_template:manage` | ✓ | ✓ | — | — | — | — |
| | `checklist_response:edit` | ✓ | ✓ | S | S | — | — |
| **Observations & Research** | `observation:view` / `research:view` | ✓ | ✓ | S | S | S | ✓ |
| | `observation:create` / `research:create` | ✓ | ✓ | S | S | S | — |
| | `observation:edit` / `research:edit` | ✓ | ✓ | S (author/PM) | S (author) | S (author) | — |
| | `observation:delete` / `research:delete` | ✓ | ✓ | S (PM) | — | — | — |
| **Cost Estimator** | `cost:view` | ✓ | ✓ | S | S (non-restricted) | ✓ | ✓ |
| | `cost:create` / `cost:edit` (drafts) | ✓ | ✓ | S | — | ✓ | — |
| | `cost:approve` | ✓ | ✓ | ✓ | — | ✓ (verify) / ✓ | — |
| | `cost:category_manage` | ✓ | ✓ | — | — | ✓ | — |
| | `cost:export` | ✓ | ✓ | S | — | ✓ | ✓ |
| **Negotiations** | `negotiation:view` | ✓ | ✓ | S | S (assigned) | S | ✓ |
| | `negotiation:create` / `negotiation:reply` | ✓ | ✓ | S | S (assigned) | S | — |
| | `negotiation:edit` (creates revision) | ✓ | ✓ | S (author/PM) | S (author) | S (author) | — |
| **Tasks & Milestones** | `task:view` | ✓ | ✓ | S / Team | S (assigned/created) | S (assigned/created) | ✓ |
| | `task:create` | ✓ | ✓ | ✓ | S | S | — |
| | `task:assign` | ✓ | ✓ | ✓ | — | — | — |
| | `task:update_progress` | ✓ | ✓ | ✓ | S (assignee) | S (assignee) | — |
| | `task:review_complete` / `task:reopen` | ✓ | ✓ | ✓ | — | — | — |
| | `task:archive` | ✓ | ✓ | ✓ | — | — | — |
| | `milestone:manage` | ✓ | ✓ | S | — | — | — |
| **Documents** | `attachment:upload` | ✓ | ✓ | S | S | S | — |
| | `attachment:download` | ✓ | ✓ | S | S | S | ✓ |
| | `attachment:delete` | ✓ | ✓ | S (PM/uploader) | — | — | — |
| **Reports** | `report:view` | ✓ | ✓ | ✓ | — | ✓ | ✓ |
| | `report:generate` | ✓ | ✓ | ✓ | — | ✓ | ✓ |
| | `report:export` (PDF/XLSX/DOCX) | ✓ | ✓ | ✓ | — | ✓ | ✓ |
| | `report:schedule_manage` | ✓ | ✓ | — | — | — | — |
| **Confidentiality** | `confidential:manage_grants` | ✓ | ✓ | S (survey owner) | — | — | — |

*Note:* `S` denotes resource-level scoping verified in `src/lib/authz`: e.g., a `SURVEY_MEMBER` can only view or edit checklists/observations/tasks on surveys they are assigned to via `SurveyAssignment` or `TaskAssignment` (unless the survey is `GENERAL`/`INTERNAL` and role policy permits read-only discovery).

---

## 3. Centralized Authorization Evaluation Pipeline

All data queries, Server Actions, Route Handlers, Search queries, and Export generators invoke `src/lib/authz/authorize.ts`.

```mermaid
flowchart TD
    Req["Incoming Request / Action"] --> Auth["1. Verify Active Session & User.isActive"]
    Auth -- Invalid/Inactive --> Deny401["Deny 401 (Revoke Cookie)"]
    Auth -- Valid --> Perm["2. Resolve Effective Permissions (RolePermissions + UserPermissionOverrides)"]
    Perm -- "Explicit Deny or Missing Perm" --> Deny403["Deny 403 / Uniform 404"]
    Perm -- Allowed --> Scope["3. Evaluate Resource Scope (Owner / SurveyAssignment / TaskAssignment)"]
    Scope -- Out of Scope --> Deny404["Deny Uniform 404 (No IDOR Leak)"]
    Scope -- In Scope --> Conf["4. Evaluate ConfidentialityLevel"]
    Conf -- "GENERAL / INTERNAL" --> State["5. Check Entity State Guards (Locked Cost? Completed Task?)"]
    Conf -- "CONFIDENTIAL / HIGHLY_CONFIDENTIAL" --> ACL{"Explicit ConfidentialAccessGrant (User or Role) OR Authorized Admin Override?"}
    ACL -- No --> Deny404
    ACL -- Yes --> State
    State -- Violated --> Deny409["Deny 409 Conflict / Validation Error"]
    State -- Valid --> Allow["Allow & Log Confidential Access if Applicable"]
```

### Confidentiality Rules

1. **`GENERAL`:** Accessible to any authenticated internal user holding the module's `:view` permission.
2. **`INTERNAL`:** Accessible to users holding `:view` permission AND (for scoped roles) assignment/ownership or department access.
3. **`CONFIDENTIAL`:** Hidden from list queries, search results, dashboards, and exports unless the user has an active `ConfidentialAccessGrant` (directly by `granteeUserId` or via `granteeRoleId`), or is `SUPER_ADMIN` / `ADMIN` (when grant policy allows admin visibility).
4. **`HIGHLY_CONFIDENTIAL`:** Restricted strictly to explicitly named `ConfidentialAccessGrant` grantees (`granteeUserId` or `granteeRoleId`) and the record creator/owner (configurable), with mandatory `ActivityLog` recording on every view, download, and permission change.
5. **User Permission Overrides:** An administrator can grant or explicitly revoke (`granted = false`) individual permissions for a specific user via `UserPermissionOverride`. Explicit `granted = false` always wins over any role permission.
6. **Privilege Escalation Guard:** Only `SUPER_ADMIN` can modify `SUPER_ADMIN` accounts, assign the `SUPER_ADMIN` role, or alter `permissions:manage` on themselves/admins.
