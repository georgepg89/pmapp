import {
  ActivityStatus,
  ActivityType,
  ConfidentialityLevel,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  canAccessConfidentialRecord,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import type { RequestMetadata } from "@/modules/users/service";

export async function listAuthorizedActivities(actor: AuthenticatedActor) {
  assertPermission(actor, "survey:view");

  const activities = await prisma.eventActivity.findMany({
    where: { deletedAt: null },
    orderBy: [{ scheduledDate: "asc" }, { createdAt: "desc" }],
    include: {
      coordinator: { select: { id: true, fullName: true, loginId: true } },
      createdBy: { select: { fullName: true } },
    },
  });

  const visible = [];
  for (const act of activities) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "EVENT_ACTIVITY",
      entityId: act.id,
      confidentiality: act.confidentiality,
      ownerOrCreatorIds: [act.createdById, ...(act.coordinatorId ? [act.coordinatorId] : [])],
    });
    if (ok) visible.push(act);
  }

  let totalExpectedParticipants = 0;
  let confirmedCount = 0;
  let totalCostInr = new Prisma.Decimal(0);

  for (const act of visible) {
    if (act.status !== "CANCELLED") {
      totalExpectedParticipants += act.expectedAttendees;
      if (act.currency === "INR") {
        totalCostInr = totalCostInr.plus(act.estimatedCost);
      }
    }
    if (act.status === "CONFIRMED" || act.status === "COMPLETED") {
      confirmedCount += 1;
    }
  }

  return {
    activities: visible,
    summary: {
      totalActivities: visible.length,
      confirmedCount,
      totalExpectedParticipants,
      totalCostInr: totalCostInr.toFixed(2),
    },
  };
}

export async function createEventActivity(
  actor: AuthenticatedActor,
  input: {
    title: string;
    activityType: ActivityType;
    location: string;
    description?: string;
    scheduledDate?: Date | null;
    timeSlot?: string;
    capacity: number;
    expectedAttendees: number;
    vendorName?: string;
    vendorContact?: string;
    estimatedCost: number;
    currency: string;
    transportRequired: boolean;
    transportNotes?: string;
    coordinatorId?: string | null;
    status: ActivityStatus;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "survey:create");

  return prisma.$transaction(async (tx) => {
    const activity = await tx.eventActivity.create({
      data: {
        title: input.title,
        activityType: input.activityType,
        location: input.location,
        description: input.description || null,
        scheduledDate: input.scheduledDate ?? null,
        timeSlot: input.timeSlot || null,
        capacity: input.capacity,
        expectedAttendees: input.expectedAttendees,
        vendorName: input.vendorName || null,
        vendorContact: input.vendorContact || null,
        estimatedCost: new Prisma.Decimal(input.estimatedCost),
        currency: input.currency.toUpperCase(),
        transportRequired: input.transportRequired,
        transportNotes: input.transportNotes || null,
        coordinatorId: input.coordinatorId ?? null,
        status: input.status,
        confidentiality: input.confidentiality,
        createdById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "EVENT_ACTIVITY_CREATED",
        entityType: "EventActivity",
        entityId: activity.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: {
          title: activity.title,
          activityType: activity.activityType,
          location: activity.location,
        },
      },
      tx
    );

    return activity;
  });
}

export async function updateEventActivityStatus(
  actor: AuthenticatedActor,
  input: {
    activityId: string;
    status: ActivityStatus;
    expectedAttendees?: number;
    coordinatorId?: string | null;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "survey:edit");

  const existing = await prisma.eventActivity.findFirst({
    where: { id: input.activityId, deletedAt: null },
  });
  if (!existing) {
    throw new AuthorizationError("Activity not found.", "NOT_FOUND");
  }

  const ok = await canAccessConfidentialRecord({
    actor,
    entityType: "EVENT_ACTIVITY",
    entityId: existing.id,
    confidentiality: existing.confidentiality,
    ownerOrCreatorIds: [
      existing.createdById,
      ...(existing.coordinatorId ? [existing.coordinatorId] : []),
    ],
    requiredAction: "edit",
  });
  if (!ok) {
    throw new AuthorizationError("Activity not found.", "NOT_FOUND");
  }

  await prisma.$transaction(async (tx) => {
    await tx.eventActivity.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        ...(input.expectedAttendees !== undefined
          ? { expectedAttendees: input.expectedAttendees }
          : {}),
        ...(input.coordinatorId !== undefined
          ? { coordinatorId: input.coordinatorId }
          : {}),
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "EVENT_ACTIVITY_UPDATED",
        entityType: "EventActivity",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: { status: existing.status },
        newValue: { status: input.status },
      },
      tx
    );
  });
}
