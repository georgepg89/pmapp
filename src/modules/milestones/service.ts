import { MilestoneStatus, PriorityLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  buildSurveyScopeWhere,
  getGrantedConfidentialEntityIds,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainNotFoundError } from "@/lib/actions/result";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import type { RequestMetadata } from "@/modules/users/service";

export async function listAuthorizedMilestones(
  actor: AuthenticatedActor,
  filters: {
    surveyId?: string;
    assignedToId?: string;
    status?: MilestoneStatus;
    fromDate?: Date;
    toDate?: Date;
  } = {}
) {
  assertPermission(actor, "survey:view");

  const grantedIds = await getGrantedConfidentialEntityIds(actor, "SURVEY");
  const surveyScope = buildSurveyScopeWhere(actor, grantedIds);

  return prisma.projectMilestone.findMany({
    where: {
      deletedAt: null,
      survey: surveyScope,
      ...(filters.surveyId ? { surveyId: filters.surveyId } : {}),
      ...(filters.assignedToId ? { assignedToId: filters.assignedToId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.fromDate || filters.toDate
        ? {
            dueDate: {
              ...(filters.fromDate ? { gte: filters.fromDate } : {}),
              ...(filters.toDate ? { lte: filters.toDate } : {}),
            },
          }
        : {}),
    },
    orderBy: [{ dueDate: "asc" }],
    include: {
      survey: { select: { id: true, referenceNo: true, title: true } },
      assignedTo: { select: { id: true, fullName: true, loginId: true } },
      relatedTask: { select: { id: true, referenceNo: true, title: true, status: true } },
    },
  });
}

export async function createMilestone(
  actor: AuthenticatedActor,
  input: {
    surveyId: string;
    title: string;
    description?: string;
    category: string;
    startDate: Date;
    dueDate: Date;
    assignedToId?: string | null;
    relatedTaskId?: string | null;
    priority: PriorityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "milestone:manage");
  await assertCanAccessSurvey(actor, input.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    const milestone = await tx.projectMilestone.create({
      data: {
        surveyId: input.surveyId,
        title: input.title,
        description: input.description || null,
        category: input.category,
        startDate: input.startDate,
        dueDate: input.dueDate,
        assignedToId: input.assignedToId ?? null,
        relatedTaskId: input.relatedTaskId ?? null,
        priority: input.priority,
        status: "NOT_STARTED",
        createdById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "MILESTONE_CREATED",
        entityType: "ProjectMilestone",
        entityId: milestone.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: input.surveyId, title: input.title },
      },
      tx
    );

    return milestone;
  });
}

export async function updateMilestoneStatus(
  actor: AuthenticatedActor,
  milestoneId: string,
  status: MilestoneStatus,
  meta: RequestMetadata
) {
  assertPermission(actor, "milestone:manage");

  const existing = await prisma.projectMilestone.findFirst({
    where: { id: milestoneId, deletedAt: null },
  });
  if (!existing) {
    throw new DomainNotFoundError("Milestone not found.");
  }

  await assertCanAccessSurvey(actor, existing.surveyId, "view");

  await prisma.$transaction(async (tx) => {
    await tx.projectMilestone.update({
      where: { id: existing.id },
      data: {
        status,
        completedAt: status === "COMPLETED" ? new Date() : null,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "MILESTONE_STATUS_UPDATED",
        entityType: "ProjectMilestone",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: { status: existing.status },
        newValue: { status },
      },
      tx
    );
  });
}
