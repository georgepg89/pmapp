# Entity Relationship Diagrams

To keep relationships readable and maintainable, the database ER model is organized into four domain diagrams covering all core tables and cross-domain links.

---

## 1. Identity, RBAC & Confidentiality ACL

```mermaid
erDiagram
    User ||--o{ UserRole : "has"
    Role ||--o{ UserRole : "assigned_to"
    Role ||--o{ RolePermission : "grants"
    Permission ||--o{ RolePermission : "mapped_in"
    User ||--o{ UserPermissionOverride : "has_override"
    Permission ||--o{ UserPermissionOverride : "overridden_for"
    User ||--o{ Session : "owns"
    User ||--o{ ConfidentialAccessGrant : "granted_to_user"
    Role ||--o{ ConfidentialAccessGrant : "granted_to_role"
    User ||--o{ ActivityLog : "performs"

    User {
        uuid id PK
        string loginId UK
        string email UK
        string fullName
        string passwordHash
        boolean isActive
        boolean mustChangePassword
        int failedLoginAttempts
        datetime lockedUntil
    }

    Role {
        uuid id PK
        string code UK
        string name
        boolean isSystem
        boolean isActive
    }

    Permission {
        uuid id PK
        string code UK
        string module
        string action
    }

    UserPermissionOverride {
        uuid id PK
        uuid userId FK
        uuid permissionId FK
        boolean granted
    }

    Session {
        uuid id PK
        uuid userId FK
        string tokenHash UK
        datetime expiresAt
        datetime idleExpiresAt
        datetime revokedAt
    }

    ConfidentialAccessGrant {
        uuid id PK
        enum entityType
        uuid entityId
        uuid granteeUserId FK
        uuid granteeRoleId FK
        boolean canView
        boolean canEdit
        boolean canExport
        datetime revokedAt
    }

    ActivityLog {
        uuid id PK
        uuid userId FK
        string action
        string entityType
        string entityId
        json previousValue
        json newValue
        datetime createdAt
    }
```

---

## 2. Location Surveys, Checklists, Observations & Attachments

```mermaid
erDiagram
    User ||--o{ Survey : "owns_or_creates"
    Survey ||--o{ SurveyAssignment : "assigns"
    User ||--o{ SurveyAssignment : "assigned_member"
    Survey ||--o{ SurveyChecklistResponse : "tracks"
    SurveyChecklistTemplate ||--o{ ChecklistTemplateItem : "contains"
    ChecklistTemplateItem ||--o{ SurveyChecklistResponse : "instantiates"
    Survey ||--o{ SurveyObservation : "records"
    Survey ||--o{ ResearchFinding : "references"
    Survey ||--o{ Attachment : "hosts"
    Attachment ||--o{ Attachment : "versions"

    Survey {
        uuid id PK
        string referenceNo UK
        string title
        string locationName
        string city
        string country
        enum status
        enum priority
        enum confidentiality
        uuid ownerId FK
        datetime deletedAt
    }

    SurveyAssignment {
        uuid id PK
        uuid surveyId FK
        uuid userId FK
        string assignmentRole
    }

    SurveyChecklistTemplate {
        uuid id PK
        string name
        string category
        int version
        boolean isActive
    }

    ChecklistTemplateItem {
        uuid id PK
        uuid templateId FK
        string name
        enum responseType
        boolean isMandatory
        int sortOrder
    }

    SurveyChecklistResponse {
        uuid id PK
        uuid surveyId FK
        uuid templateItemId FK
        enum status
        string responseValue
        decimal numericValue
        uuid completedById FK
    }

    SurveyObservation {
        uuid id PK
        uuid surveyId FK
        enum type
        string title
        enum confidentiality
        uuid authorId FK
    }

    ResearchFinding {
        uuid id PK
        uuid surveyId FK
        string title
        string source
        string referenceUrl
        enum confidentiality
        uuid authorId FK
    }

    Attachment {
        uuid id PK
        enum entityType
        uuid entityId
        uuid surveyId FK
        string fileName
        string storageKey UK
        int versionNumber
        uuid parentAttachmentId FK
        enum confidentiality
        uuid uploadedById FK
    }
```

---

## 3. Cost Estimator & Negotiation Tracking

```mermaid
erDiagram
    Survey ||--o{ CostEstimate : "has"
    CostEstimate ||--o{ CostEstimateVersion : "versioned_by"
    CostEstimateVersion ||--o{ CostLineItem : "itemizes"
    CostCategory ||--o{ CostLineItem : "categorizes"

    Survey ||--o{ NegotiationThread : "tracks"
    NegotiationThread ||--o{ NegotiationEntry : "logs"
    NegotiationEntry ||--o{ NegotiationEntryRevision : "preserves"
    NegotiationEntry ||--o{ NegotiationReply : "discusses"
    NegotiationReply ||--o{ NegotiationReply : "replies_to"

    CostCategory {
        uuid id PK
        string code UK
        string name
        boolean isSystem
        boolean isActive
    }

    CostEstimate {
        uuid id PK
        uuid surveyId FK
        string title
        string currency
        uuid activeVersionId
        enum confidentiality
    }

    CostEstimateVersion {
        uuid id PK
        uuid estimateId FK
        int versionNumber
        enum status
        decimal contingencyPercent
        decimal taxPercent
        decimal subtotalAmount
        decimal grandTotalAmount
        uuid approvedById FK
    }

    CostLineItem {
        uuid id PK
        uuid versionId FK
        uuid categoryId FK
        string description
        decimal quantity
        decimal unitPrice
        decimal lineTotal
        enum costStatus
    }

    NegotiationThread {
        uuid id PK
        uuid surveyId FK
        string title
        string counterpartyName
        enum currentStage
        enum confidentiality
    }

    NegotiationEntry {
        uuid id PK
        uuid threadId FK
        string subject
        enum stage
        decimal proposedAmount
        decimal counterOfferAmount
        datetime followUpDate
        enum confidentiality
    }

    NegotiationEntryRevision {
        uuid id PK
        uuid entryId FK
        int revisionNumber
        json snapshot
        uuid editedById FK
    }

    NegotiationReply {
        uuid id PK
        uuid entryId FK
        uuid parentReplyId FK
        string body
        enum confidentiality
        uuid authorId FK
    }
```

---

## 4. Tasks, Milestones, Notifications & Reporting

```mermaid
erDiagram
    Survey ||--o{ ProjectMilestone : "schedules"
    Survey ||--o{ Task : "links"
    Task ||--o{ ProjectMilestone : "linked_to"
    Task ||--o{ TaskAssignment : "assigned_to"
    User ||--o{ TaskAssignment : "receives"
    Task ||--o{ TaskUpdate : "tracks"
    Task ||--o{ TaskComment : "discusses"
    TaskComment ||--o{ TaskComment : "replies_to"

    User ||--o{ Notification : "receives"
    User ||--|| NotificationPreference : "configures"
    Notification ||--o{ NotificationDeliveryLog : "delivers"

    User ||--o{ WeeklyReport : "generates"
    WeeklyReport ||--o{ ReportGenerationHistory : "exports"

    ProjectMilestone {
        uuid id PK
        uuid surveyId FK
        uuid relatedTaskId FK
        string title
        datetime startDate
        datetime dueDate
        enum status
        enum priority
        uuid assignedToId FK
    }

    Task {
        uuid id PK
        string referenceNo UK
        uuid surveyId FK
        string title
        enum status
        enum priority
        datetime dueDate
        enum confidentiality
        datetime archivedAt
    }

    TaskAssignment {
        uuid id PK
        uuid taskId FK
        uuid userId FK
        boolean isPrimary
    }

    TaskUpdate {
        uuid id PK
        uuid taskId FK
        uuid authorId FK
        enum previousStatus
        enum newStatus
        int progressPercent
    }

    TaskComment {
        uuid id PK
        uuid taskId FK
        uuid parentCommentId FK
        boolean isClarificationRequest
        enum confidentiality
    }

    Notification {
        uuid id PK
        uuid recipientId FK
        string type
        boolean isRead
        string dedupeKey UK
    }

    NotificationDeliveryLog {
        uuid id PK
        uuid notificationId FK
        enum channel
        enum status
        int attemptCount
        string dedupeKey UK
    }

    WeeklyReport {
        uuid id PK
        string referenceNo UK
        datetime periodStart
        datetime periodEnd
        enum maxConfidentiality
        uuid generatedById FK
    }

    ReportGenerationHistory {
        uuid id PK
        uuid reportId FK
        enum format
        string storageKey
        uuid requestedById FK
    }
```
