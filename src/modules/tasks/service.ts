import {
  ConfidentialityLevel,
  Prisma,
  PriorityLevel,
  TaskStatus,
} from "@prisma/client";
import { nextReferenceNumber, prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  buildTaskScopeWhere,
  canAccessConfidentialRecord,
  getGrantedConfidentialEntityIds,
  hasRole,
  isCoordinatorRole,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainConflictError, DomainNotFoundError } from "@/lib/actions/result";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import type { RequestMetadata } from "@/modules/users/service";

export async function assertCanAccessTask(
  actor: AuthenticatedActor,
  taskId: string,
  action: "view" | "edit" = "view"
) {
  assertPermission(actor, action === "edit" ? "task:update_progress" : "task:view");

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      assignments: { select: { userId: true } },
      survey: {
        select: {
          id: true,
          ownerId: true,
          assignments: { select: { userId: true } },
        },
      },
    },
  });

  if (!task) {
    throw new AuthorizationError("Task not found.", "NOT_FOUND");
  }

  const assignedIds = task.assignments.map((a) => a.userId);
  const surveyAssignedIds = task.survey?.assignments.map((a) => a.userId) ?? [];

  const isMember =
    task.createdById === actor.userId ||
    assignedIds.includes(actor.userId) ||
    (isCoordinatorRole(actor) &&
      task.survey !== null &&
      (task.survey.ownerId === actor.userId || surveyAssignedIds.includes(actor.userId)));

  const isGlobal =
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA") ||
    (action === "view" && hasRole(actor, "MANAGEMENT_VIEWER"));

  if (!isGlobal && !isMember) {
    throw new AuthorizationError("Task not found.", "NOT_FOUND");
  }

  const okConf = await canAccessConfidentialRecord({
    actor,
    entityType: "TASK",
    entityId: task.id,
    confidentiality: task.confidentiality,
    ownerOrCreatorIds: [task.createdById, ...assignedIds],
    requiredAction: action,
  });

  if (!okConf) {
    throw new AuthorizationError("Task not found.", "NOT_FOUND");
  }

  return task;
}

export async function listAuthorizedTasks(
  actor: AuthenticatedActor,
  filters: {
    status?: TaskStatus;
    priority?: PriorityLevel;
    surveyId?: string;
    assigneeId?: string;
    includeArchived?: boolean;
  } = {}
) {
  assertPermission(actor, "task:view");

  const grantedTaskIds = await getGrantedConfidentialEntityIds(actor, "TASK");
  const scopeWhere = buildTaskScopeWhere(actor, grantedTaskIds);

  // If caller explicitly requests archived historical tasks, lift archivedAt: null only
  const effectiveScope: Prisma.TaskWhereInput = filters.includeArchived
    ? { ...scopeWhere, archivedAt: undefined }
    : scopeWhere;

  return prisma.task.findMany({
    where: {
      AND: [
        effectiveScope,
        filters.status ? { status: filters.status } : {},
        filters.priority ? { priority: filters.priority } : {},
        filters.surveyId ? { surveyId: filters.surveyId } : {},
        filters.assigneeId
          ? { assignments: { some: { userId: filters.assigneeId } } }
          : {},
      ],
    },
    orderBy: [{ dueDate: "asc" }, { updatedAt: "desc" }],
    include: {
      survey: { select: { id: true, referenceNo: true, title: true } },
      createdBy: { select: { id: true, fullName: true, loginId: true } },
      assignments: {
        include: {
          user: { select: { id: true, fullName: true, loginId: true } },
        },
      },
      updates: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          progressPercent: true,
          summary: true,
          createdAt: true,
        },
      },
    },
  });
}

export async function getTaskDetail(actor: AuthenticatedActor, taskId: string) {
  await assertCanAccessTask(actor, taskId, "view");

  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      survey: { select: { id: true, referenceNo: true, title: true } },
      createdBy: { select: { id: true, fullName: true, loginId: true } },
      reviewedBy: { select: { id: true, fullName: true, loginId: true } },
      assignments: {
        include: {
          user: { select: { id: true, fullName: true, loginId: true, jobTitle: true } },
        },
      },
      updates: {
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, fullName: true, loginId: true } } },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { id: true, fullName: true, loginId: true } } },
      },
    },
  });

  if (!task) {
    throw new AuthorizationError("Task not found.", "NOT_FOUND");
  }

  const visibleComments = [];
  for (const comment of task.comments) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "TASK",
      entityId: task.id,
      confidentiality: comment.confidentiality,
      ownerOrCreatorIds: [comment.authorId, task.createdById],
    });
    if (ok) visibleComments.push(comment);
  }

  const attachments = await prisma.attachment.findMany({
    where: { entityType: "TASK", entityId: task.id, deletedAt: null },
    orderBy: { createdAt: "desc" },
    include: { uploadedBy: { select: { fullName: true } } },
  });

  const visibleAttachments = [];
  for (const att of attachments) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "ATTACHMENT",
      entityId: att.id,
      confidentiality: att.confidentiality,
      ownerOrCreatorIds: [att.uploadedById],
    });
    if (ok) visibleAttachments.push(att);
  }

  return {
    ...task,
    comments: visibleComments,
    attachments: visibleAttachments,
  };
}

export async function createTask(
  actor: AuthenticatedActor,
  input: {
    title: string;
    description?: string;
    surveyId?: string | null;
    priority: PriorityLevel;
    startDate?: Date | null;
    dueDate?: Date | null;
    estimatedHours?: number | null;
    confidentiality: ConfidentialityLevel;
    assigneeIds: string[];
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "task:create");

  if (input.surveyId) {
    await assertCanAccessSurvey(actor, input.surveyId, "view");
  }

  if (input.assigneeIds.length > 0) {
    assertPermission(actor, "task:assign");
  }

  return prisma.$transaction(async (tx) => {
    const referenceNo = await nextReferenceNumber(tx, "TSK");
    const status: TaskStatus = input.assigneeIds.length > 0 ? "ASSIGNED" : "OPEN";

    const task = await tx.task.create({
      data: {
        referenceNo,
        title: input.title,
        description: input.description || null,
        surveyId: input.surveyId ?? null,
        createdById: actor.userId,
        priority: input.priority,
        startDate: input.startDate ?? null,
        dueDate: input.dueDate ?? null,
        status,
        estimatedHours:
          input.estimatedHours != null ? new Prisma.Decimal(input.estimatedHours) : null,
        confidentiality: input.confidentiality,
      },
      select: { id: true, referenceNo: true, title: true, confidentiality: true },
    });

    const uniqueAssignees = Array.from(new Set(input.assigneeIds));
    if (uniqueAssignees.length > 0) {
      await tx.taskAssignment.createMany({
        data: uniqueAssignees.map((userId, index) => ({
          taskId: task.id,
          userId,
          isPrimary: index === 0,
          assignedById: actor.userId,
        })),
      });

      const isConfidential =
        task.confidentiality === "CONFIDENTIAL" ||
        task.confidentiality === "HIGHLY_CONFIDENTIAL";

      await tx.notification.createMany({
        data: uniqueAssignees.map((recipientId) => ({
          recipientId,
          type: "TASK_ASSIGNED",
          title: isConfidential
            ? "New confidential task assigned"
            : `Task assigned: ${task.referenceNo}`,
          message: isConfidential
            ? "A confidential task has been assigned to you. Sign in to view details."
            : `You have been assigned to "${task.title}".`,
          entityType: "TASK",
          entityId: task.id,
          actionUrl: `/tasks/${task.id}`,
          dedupeKey: `task-assigned:${task.id}:${recipientId}`,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "TASK_CREATED",
        entityType: "Task",
        entityId: task.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: input.surveyId ?? null,
          referenceNo: task.referenceNo,
          assigneeCount: uniqueAssignees.length,
        },
      },
      tx
    );

    return task;
  });
}

export async function postTaskUpdate(
  actor: AuthenticatedActor,
  input: {
    taskId: string;
    newStatus?: TaskStatus;
    progressPercent?: number | null;
    actualHours?: number | null;
    summary: string;
  },
  meta: RequestMetadata
) {
  const existing = await assertCanAccessTask(actor, input.taskId, "edit");

  if (existing.status === "COMPLETED") {
    throw new DomainConflictError(
      "Completed tasks cannot be modified directly. Use Reopen Task with a reason."
    );
  }

  if (input.newStatus === "COMPLETED") {
    assertPermission(actor, "task:review_complete");
  }

  const nextStatus = input.newStatus ?? existing.status;

  await prisma.$transaction(async (tx) => {
    await tx.taskUpdate.create({
      data: {
        taskId: existing.id,
        authorId: actor.userId,
        previousStatus: existing.status,
        newStatus: nextStatus,
        progressPercent: input.progressPercent ?? null,
        summary: input.summary,
      },
    });

    await tx.task.update({
      where: { id: existing.id },
      data: {
        status: nextStatus,
        actualHours:
          input.actualHours != null ? new Prisma.Decimal(input.actualHours) : undefined,
        completedAt: nextStatus === "COMPLETED" ? new Date() : undefined,
        reviewedById: nextStatus === "COMPLETED" ? actor.userId : undefined,
        reviewedAt: nextStatus === "COMPLETED" ? new Date() : undefined,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action:
          nextStatus !== existing.status ? "TASK_STATUS_CHANGED" : "TASK_PROGRESS_UPDATED",
        entityType: "Task",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: { status: existing.status },
        newValue: { status: nextStatus, progressPercent: input.progressPercent ?? null },
      },
      tx
    );
  });
}

export async function addTaskComment(
  actor: AuthenticatedActor,
  input: {
    taskId: string;
    parentCommentId?: string | null;
    body: string;
    isClarificationRequest: boolean;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  await assertCanAccessTask(actor, input.taskId, "edit");

  return prisma.$transaction(async (tx) => {
    const comment = await tx.taskComment.create({
      data: {
        taskId: input.taskId,
        parentCommentId: input.parentCommentId ?? null,
        authorId: actor.userId,
        body: input.body,
        isClarificationRequest: input.isClarificationRequest,
        confidentiality: input.confidentiality,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: input.isClarificationRequest
          ? "TASK_CLARIFICATION_REQUESTED"
          : "TASK_COMMENT_POSTED",
        entityType: "TaskComment",
        entityId: comment.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { taskId: input.taskId },
      },
      tx
    );

    return comment;
  });
}

export async function reopenCompletedTask(
  actor: AuthenticatedActor,
  taskId: string,
  reason: string,
  meta: RequestMetadata
) {
  assertPermission(actor, "task:reopen");
  const existing = await assertCanAccessTask(actor, taskId, "view");

  if (existing.status !== "COMPLETED") {
    throw new DomainConflictError("Only completed tasks can be reopened.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: existing.id },
      data: {
        status: "REOPENED",
        reopenReason: reason,
        completedAt: null,
      },
    });

    await tx.taskUpdate.create({
      data: {
        taskId: existing.id,
        authorId: actor.userId,
        previousStatus: "COMPLETED",
        newStatus: "REOPENED",
        summary: `Reopened: ${reason}`,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "TASK_REOPENED",
        entityType: "Task",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: { reason },
      },
      tx
    );
  });
}

/**
 * Archives a task without physical deletion so completed task history is preserved.
 */
export async function archiveTask(
  actor: AuthenticatedActor,
  taskId: string,
  meta: RequestMetadata
) {
  assertPermission(actor, "task:archive");
  const existing = await prisma.task.findUnique({ where: { id: taskId } });
  if (!existing) {
    throw new DomainNotFoundError("Task not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: existing.id },
      data: { archivedAt: new Date() },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "TASK_ARCHIVED",
        entityType: "Task",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { referenceNo: existing.referenceNo },
      },
      tx
    );
  });
}
