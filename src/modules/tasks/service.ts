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
  hasPermission,
  hasRole,
  isCoordinatorRole,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainConflictError, DomainNotFoundError } from "@/lib/actions/result";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import type { RequestMetadata } from "@/modules/users/service";
import { sendPushToUsers } from "@/lib/push/web-push";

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

  const isNonConfidential =
    task.confidentiality === "GENERAL" || task.confidentiality === "INTERNAL";

  if (action === "view") {
    if (!isGlobal && !isMember && !isNonConfidential) {
      throw new AuthorizationError("Task not found.", "NOT_FOUND");
    }
  } else if (!isGlobal && !isMember) {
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
    canEdit:
      hasPermission(actor, "task:update_progress") &&
      (hasRole(actor, "SUPER_ADMIN") ||
        hasRole(actor, "ADMIN") ||
        hasRole(actor, "ICC") ||
        hasRole(actor, "ICCA") ||
        task.createdById === actor.userId ||
        task.assignments.some((a) => a.user.id === actor.userId)),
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

  const uniqueAssignees = Array.from(new Set(input.assigneeIds));

  const created = await prisma.$transaction(async (tx) => {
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

  if (uniqueAssignees.length > 0) {
    await sendPushToUsers(uniqueAssignees, {
      title: `New Task Assigned: ${created.referenceNo}`,
      body: `You have been assigned to "${created.title}".`,
      url: `/tasks/${created.id}`,
      tag: `task-assigned-${created.id}`,
      confidentiality: created.confidentiality,
    }).catch(() => {});
  }

  return created;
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

  const nextStatus = input.newStatus ?? existing.status;

  const pushRecipientIds = await prisma.$transaction(async (tx) => {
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

    // Notify creator, other assignees, and ICC/ICCA when status changes or user requests response/review
    const notifyIds = new Set<string>([
      existing.createdById,
      ...existing.assignments.map((a) => a.userId),
    ]);
    if (nextStatus === "AWAITING_RESPONSE" || nextStatus === "UNDER_REVIEW") {
      const coordinators = await tx.user.findMany({
        where: {
          isActive: true,
          rolesAssigned: {
            some: {
              role: { code: { in: ["ICC", "ICCA", "SUPER_ADMIN"] }, isActive: true },
            },
          },
        },
        select: { id: true },
      });
      for (const c of coordinators) notifyIds.add(c.id);
    }
    notifyIds.delete(actor.userId);

    if (notifyIds.size > 0) {
      const isRestricted =
        existing.confidentiality === "CONFIDENTIAL" ||
        existing.confidentiality === "HIGHLY_CONFIDENTIAL";
      const timestampKey = Date.now();
      await tx.notification.createMany({
        data: Array.from(notifyIds).map((recipientId) => ({
          recipientId,
          type:
            nextStatus === "AWAITING_RESPONSE"
              ? "TASK_QUERY_ALERT"
              : "TASK_PROGRESS_UPDATED",
          title: isRestricted
            ? "Confidential task update"
            : `${nextStatus === "AWAITING_RESPONSE" ? "Response needed" : "Task updated"}: ${existing.referenceNo}`,
          message: isRestricted
            ? `${actor.fullName} posted an update on a confidential task.`
            : `${actor.fullName} updated "${existing.title}" (${nextStatus.replace(/_/g, " ")}): ${input.summary.slice(0, 140)}`,
          entityType: "TASK",
          entityId: existing.id,
          actionUrl: `/tasks/${existing.id}`,
          dedupeKey: `task-update:${existing.id}:${recipientId}:${timestampKey}`,
        })),
        skipDuplicates: true,
      });
    }

    return Array.from(notifyIds);
  });

  if (pushRecipientIds.length > 0) {
    await sendPushToUsers(pushRecipientIds, {
      title: `${nextStatus === "AWAITING_RESPONSE" ? "Response Needed" : "Task Updated"}: ${existing.referenceNo}`,
      body: `${actor.fullName}: ${input.summary.slice(0, 160)}`,
      url: `/tasks/${existing.id}`,
      tag: `task-update-${existing.id}`,
      confidentiality: existing.confidentiality,
    }).catch(() => {});
  }
}

export async function addTaskComment(
  actor: AuthenticatedActor,
  input: {
    taskId: string;
    parentCommentId?: string | null;
    targetUserId?: string | null;
    body: string;
    isClarificationRequest: boolean;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  const existing = await assertCanAccessTask(actor, input.taskId, "edit");
  const normalizedTargetUserId = input.targetUserId ? input.targetUserId : null;

  const { comment, pushRecipients, effectiveConfidentiality, targetName } =
    await prisma.$transaction(async (tx) => {
      let directedUser: { id: string; fullName: string } | null = null;
      if (normalizedTargetUserId) {
        directedUser = await tx.user.findFirst({
          where: { id: normalizedTargetUserId, isActive: true },
          select: { id: true, fullName: true },
        });
      }

      const finalBody =
        directedUser && !input.body.startsWith(`@${directedUser.fullName}`)
          ? `@${directedUser.fullName}: ${input.body}`
          : input.body;

      const createdComment = await tx.taskComment.create({
        data: {
          taskId: input.taskId,
          parentCommentId: input.parentCommentId ?? null,
          authorId: actor.userId,
          body: finalBody,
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
          entityId: createdComment.id,
          ipAddress: meta.ipAddress,
          userAgent: meta.userAgent,
          metadata: {
            taskId: input.taskId,
            targetUserId: directedUser?.id ?? null,
            targetUserName: directedUser?.fullName ?? null,
          },
        },
        tx
      );

      const recipientIds = new Set<string>();

      if (directedUser) {
        // Directed to a particular user: notify that specific user directly
        recipientIds.add(directedUser.id);
        // If also flagged as urgent assistance, alert ICC / ICCA / ADMIN too
        if (input.isClarificationRequest) {
          const coordinators = await tx.user.findMany({
            where: {
              isActive: true,
              rolesAssigned: {
                some: {
                  role: {
                    code: { in: ["ICC", "ICCA", "SUPER_ADMIN"] },
                    isActive: true,
                  },
                },
              },
            },
            select: { id: true },
          });
          for (const c of coordinators) recipientIds.add(c.id);
        }
      } else {
        // Default: alert ICC, ICCA, task creator, and assignees
        const coordinators = await tx.user.findMany({
          where: {
            isActive: true,
            rolesAssigned: {
              some: {
                role: {
                  code: {
                    in: input.isClarificationRequest
                      ? ["ICC", "ICCA", "SUPER_ADMIN"]
                      : ["ICC", "ICCA"],
                  },
                  isActive: true,
                },
              },
            },
          },
          select: { id: true },
        });
        recipientIds.add(existing.createdById);
        for (const a of existing.assignments) recipientIds.add(a.userId);
        for (const c of coordinators) recipientIds.add(c.id);
      }

      recipientIds.delete(actor.userId);

      const isRestricted =
        existing.confidentiality === "CONFIDENTIAL" ||
        existing.confidentiality === "HIGHLY_CONFIDENTIAL" ||
        input.confidentiality === "CONFIDENTIAL" ||
        input.confidentiality === "HIGHLY_CONFIDENTIAL";

      if (recipientIds.size > 0) {
        await tx.notification.createMany({
          data: Array.from(recipientIds).map((recipientId) => ({
            recipientId,
            type: input.isClarificationRequest ? "TASK_QUERY_ALERT" : "TASK_COMMENT",
            title: isRestricted
              ? input.isClarificationRequest
                ? "Confidential task query requires assistance"
                : "New comment on confidential task"
              : directedUser && recipientId === directedUser.id
                ? `Direct Task Query from ${actor.fullName}: ${existing.referenceNo}`
                : input.isClarificationRequest
                  ? `Task Query / Assistance Needed: ${existing.referenceNo}`
                  : `Task Query / Discussion: ${existing.referenceNo}`,
            message: isRestricted
              ? `${actor.fullName} posted a query on a confidential task. Sign in to assist.`
              : input.isClarificationRequest
                ? `${actor.fullName} requested assistance on "${existing.title}": ${input.body.slice(0, 160)}`
                : `${actor.fullName} on "${existing.title}": ${input.body.slice(0, 160)}`,
            entityType: "TASK",
            entityId: existing.id,
            actionUrl: `/tasks/${existing.id}`,
            dedupeKey: `task-comment:${createdComment.id}:${recipientId}`,
          })),
          skipDuplicates: true,
        });
      }

      return {
        comment: createdComment,
        pushRecipients: Array.from(recipientIds),
        effectiveConfidentiality: isRestricted
          ? ("CONFIDENTIAL" as ConfidentialityLevel)
          : existing.confidentiality,
        targetName: directedUser?.fullName ?? null,
      };
    });

  if (pushRecipients.length > 0) {
    await sendPushToUsers(pushRecipients, {
      title: targetName
        ? `Query for ${targetName}: ${existing.referenceNo}`
        : input.isClarificationRequest
          ? `Task Query / Help Needed: ${existing.referenceNo}`
          : `Task Query: ${existing.referenceNo}`,
      body: `${actor.fullName} on "${existing.title}": ${input.body.slice(0, 160)}`,
      url: `/tasks/${existing.id}`,
      tag: `task-query-${existing.id}`,
      confidentiality: effectiveConfidentiality,
    }).catch(() => {});
  }

  return comment;
}

export async function editTaskComment(
  actor: AuthenticatedActor,
  input: {
    commentId: string;
    body: string;
  },
  meta: RequestMetadata
): Promise<{ id: string; taskId: string }> {
  const existing = await prisma.taskComment.findUnique({
    where: { id: input.commentId },
    select: { id: true, taskId: true, authorId: true, body: true },
  });

  if (!existing) {
    throw new DomainNotFoundError("Comment not found.");
  }

  await assertCanAccessTask(actor, existing.taskId, "view");

  const canEditComment =
    existing.authorId === actor.userId ||
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN");

  if (!canEditComment) {
    throw new AuthorizationError(
      "You can only edit your own comments.",
      "FORBIDDEN"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.taskComment.update({
      where: { id: existing.id },
      data: { body: input.body },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "TASK_COMMENT_EDITED",
        entityType: "TaskComment",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { taskId: existing.taskId },
      },
      tx
    );
  });

  return { id: existing.id, taskId: existing.taskId };
}

export async function editTask(
  actor: AuthenticatedActor,
  input: {
    taskId: string;
    title: string;
    description?: string;
    surveyId?: string | null;
    priority: PriorityLevel;
    dueDate: Date | null;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
): Promise<{ id: string; previousSurveyId: string | null; nextSurveyId: string | null }> {
  const existing = await assertCanAccessTask(actor, input.taskId, "edit");

  if (existing.status === "COMPLETED") {
    throw new DomainConflictError(
      "Completed tasks cannot be edited directly. Reopen the task first."
    );
  }

  const nextSurveyId = input.surveyId ? input.surveyId : null;
  if (nextSurveyId && nextSurveyId !== existing.surveyId) {
    await assertCanAccessSurvey(actor, nextSurveyId, "view");
  }

  const nextDescription = input.description?.trim() ? input.description.trim() : null;
  const oldDueStr = existing.dueDate ? existing.dueDate.toISOString().slice(0, 10) : "Unscheduled";
  const newDueStr = input.dueDate ? input.dueDate.toISOString().slice(0, 10) : "Unscheduled";

  const changedFields: string[] = [];
  if (existing.title !== input.title) changedFields.push("Title");
  if ((existing.description ?? null) !== nextDescription) changedFields.push("Description");
  if (existing.priority !== input.priority) {
    changedFields.push(`Priority (${existing.priority} → ${input.priority})`);
  }
  if (oldDueStr !== newDueStr) {
    changedFields.push(`Due Date (${oldDueStr} → ${newDueStr})`);
  }
  if ((existing.surveyId ?? null) !== nextSurveyId) changedFields.push("Linked Venue");
  if (existing.confidentiality !== input.confidentiality) {
    changedFields.push(`Visibility (${existing.confidentiality} → ${input.confidentiality})`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id: existing.id },
      data: {
        title: input.title,
        description: nextDescription,
        surveyId: nextSurveyId,
        priority: input.priority,
        dueDate: input.dueDate,
        confidentiality: input.confidentiality,
      },
    });

    if (changedFields.length > 0) {
      await tx.taskUpdate.create({
        data: {
          taskId: existing.id,
          authorId: actor.userId,
          previousStatus: existing.status,
          newStatus: existing.status,
          summary: `Edited task details: ${changedFields.join(", ")}`,
        },
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "TASK_EDITED",
        entityType: "Task",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: {
          title: existing.title,
          description: existing.description,
          priority: existing.priority,
          dueDate: oldDueStr,
          surveyId: existing.surveyId,
          confidentiality: existing.confidentiality,
        },
        newValue: {
          title: input.title,
          description: nextDescription,
          priority: input.priority,
          dueDate: newDueStr,
          surveyId: nextSurveyId,
          confidentiality: input.confidentiality,
        },
      },
      tx
    );
  });

  return {
    id: existing.id,
    previousSurveyId: existing.surveyId,
    nextSurveyId,
  };
}

export async function reassignTask(
  actor: AuthenticatedActor,
  input: {
    taskId: string;
    assigneeIds: string[];
    dueDate: Date | null;
    note?: string;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "task:assign");
  const existing = await assertCanAccessTask(actor, input.taskId, "edit");

  if (existing.status === "COMPLETED") {
    throw new DomainConflictError(
      "Completed tasks cannot be reassigned directly. Reopen the task first."
    );
  }

  const uniqueAssignees = Array.from(new Set(input.assigneeIds));
  const previousAssigneeIds = new Set(existing.assignments.map((a) => a.userId));
  const newlyAssignedIds = uniqueAssignees.filter((id) => !previousAssigneeIds.has(id));
  const oldDueStr = existing.dueDate ? existing.dueDate.toISOString().slice(0, 10) : "Unscheduled";
  const newDueStr = input.dueDate ? input.dueDate.toISOString().slice(0, 10) : "Unscheduled";
  const dueDateChanged = oldDueStr !== newDueStr;

  const targetUsers = await prisma.user.findMany({
    where: { id: { in: uniqueAssignees }, isActive: true },
    select: { id: true, fullName: true },
  });
  const assigneeNames = targetUsers.map((u) => u.fullName).join(", ");
  const noteText = input.note?.trim() || "";

  const summaryParts = [`Reassigned to ${assigneeNames || "selected user(s)"}`];
  if (dueDateChanged) {
    summaryParts.push(`Due date updated: ${oldDueStr} → ${newDueStr}`);
  }
  if (noteText) {
    summaryParts.push(`Note: ${noteText}`);
  }
  const updateSummary = summaryParts.join(" • ");

  const notifyIds = new Set<string>(
    dueDateChanged ? uniqueAssignees : newlyAssignedIds
  );
  notifyIds.delete(actor.userId);
  const recipientIds = Array.from(notifyIds);

  const isConfidential =
    existing.confidentiality === "CONFIDENTIAL" ||
    existing.confidentiality === "HIGHLY_CONFIDENTIAL";

  await prisma.$transaction(async (tx) => {
    await tx.taskAssignment.deleteMany({
      where: { taskId: existing.id },
    });

    await tx.taskAssignment.createMany({
      data: uniqueAssignees.map((userId, index) => ({
        taskId: existing.id,
        userId,
        isPrimary: index === 0,
        assignedById: actor.userId,
      })),
    });

    const nextStatus = existing.status === "OPEN" ? "ASSIGNED" : existing.status;

    await tx.task.update({
      where: { id: existing.id },
      data: {
        dueDate: input.dueDate,
        status: nextStatus,
      },
    });

    await tx.taskUpdate.create({
      data: {
        taskId: existing.id,
        authorId: actor.userId,
        previousStatus: existing.status,
        newStatus: nextStatus,
        summary: updateSummary,
      },
    });

    if (recipientIds.length > 0) {
      const ts = Date.now();
      await tx.notification.createMany({
        data: recipientIds.map((recipientId) => ({
          recipientId,
          type: "TASK_ASSIGNED",
          title: isConfidential
            ? "Confidential task reassigned"
            : `Task reassigned: ${existing.referenceNo}`,
          message: isConfidential
            ? "A confidential task has been assigned or updated for you. Sign in to view details."
            : `${actor.fullName} reassigned "${existing.title}" to you${dueDateChanged ? ` (New due date: ${newDueStr})` : ""}${noteText ? ` — ${noteText}` : ""}.`,
          entityType: "TASK",
          entityId: existing.id,
          actionUrl: `/tasks/${existing.id}`,
          dedupeKey: `task-reassign:${existing.id}:${recipientId}:${ts}`,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "TASK_REASSIGNED",
        entityType: "Task",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: {
          assigneeIds: Array.from(previousAssigneeIds),
          dueDate: oldDueStr,
        },
        newValue: {
          assigneeIds: uniqueAssignees,
          dueDate: newDueStr,
          note: noteText || null,
        },
      },
      tx
    );
  });

  if (recipientIds.length > 0) {
    await sendPushToUsers(recipientIds, {
      title: `Task Reassigned: ${existing.referenceNo}`,
      body: `${actor.fullName} assigned "${existing.title}"${dueDateChanged ? ` (Due: ${newDueStr})` : ""}`,
      url: `/tasks/${existing.id}`,
      tag: `task-reassign-${existing.id}`,
      confidentiality: existing.confidentiality,
    }).catch(() => {});
  }
}

export async function reopenCompletedTask(
  actor: AuthenticatedActor,
  taskId: string,
  reason: string,
  meta: RequestMetadata
) {
  const existing = await assertCanAccessTask(actor, taskId, "view");

  if (!canActorReopenTask(actor, existing)) {
    throw new AuthorizationError(
      "Only ADMIN or the person who created this task can reopen it.",
      "FORBIDDEN"
    );
  }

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
 * Checks whether the actor is permitted to reopen a completed task.
 * Only ADMIN (SUPER_ADMIN / ADMIN) or the person who created the task may reopen it.
 */
export function canActorReopenTask(
  actor: AuthenticatedActor,
  task: { createdById: string }
): boolean {
  return (
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    task.createdById === actor.userId
  );
}

/**
 * Checks whether the actor is permitted to delete an unwanted task.
 * Only ADMIN (SUPER_ADMIN / ADMIN) or the person who created the task may delete it.
 */
export function canActorDeleteTask(
  actor: AuthenticatedActor,
  task: { createdById: string }
): boolean {
  return (
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    task.createdById === actor.userId
  );
}

/**
 * Permanently deletes an unwanted task while recording an immutable TASK_DELETED audit log entry.
 */
export async function deleteTask(
  actor: AuthenticatedActor,
  taskId: string,
  meta: RequestMetadata
): Promise<{ id: string; referenceNo: string; surveyId: string | null }> {
  const existing = await assertCanAccessTask(actor, taskId, "view");

  if (!canActorDeleteTask(actor, existing)) {
    throw new AuthorizationError(
      "You do not have permission to delete this task.",
      "FORBIDDEN"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.notification.deleteMany({
      where: { entityType: "TASK", entityId: existing.id },
    });

    await tx.task.delete({
      where: { id: existing.id },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "TASK_DELETED",
        entityType: "Task",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          referenceNo: existing.referenceNo,
          title: existing.title,
          status: existing.status,
          surveyId: existing.surveyId ?? null,
        },
      },
      tx
    );
  });

  return {
    id: existing.id,
    referenceNo: existing.referenceNo,
    surveyId: existing.surveyId ?? null,
  };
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
