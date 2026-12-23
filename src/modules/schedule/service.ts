import { InviteResponseStatus, ScheduleEntryType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { AuthorizationError, hasRole } from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainConflictError, DomainNotFoundError } from "@/lib/actions/result";
import { sendPushToUsers } from "@/lib/push/web-push";
import { formatDateTimeIST } from "@/lib/utils";
import type { RequestMetadata } from "@/modules/users/service";

export const SCHEDULE_TYPE_LABELS: Record<ScheduleEntryType, string> = {
  APPOINTMENT: "Appointment",
  SITE_VISIT: "Venue Visit",
  HOTEL_VISIT: "Hotel Visit",
  CALL_MEETING: "Joint Call / Meeting",
  WORK_SCHEDULE: "Work Plan / Schedule",
};

export function canActorDeleteSchedule(
  actor: AuthenticatedActor,
  entry: { createdById: string }
): boolean {
  return (
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    entry.createdById === actor.userId
  );
}

export function canActorCompleteSchedule(
  actor: AuthenticatedActor,
  entry: { createdById: string; participantUserIds: string[] }
): boolean {
  return (
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA") ||
    entry.createdById === actor.userId ||
    entry.participantUserIds.includes(actor.userId)
  );
}

export function isAdminOnlyAccount(user: {
  fullName?: string | null;
  rolesAssigned?: Array<{ role: { code: string } }>;
}): boolean {
  if (user.fullName && user.fullName.trim().toUpperCase() === "ADMIN") {
    return true;
  }
  const codes = (user.rolesAssigned ?? []).map((r) => r.role.code);
  if (codes.length === 0) return false;
  return codes.every((c) => c === "SUPER_ADMIN" || c === "ADMIN");
}

async function filterNonAdminUserIds(userIds: string[]): Promise<string[]> {
  if (userIds.length === 0) return [];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds }, isActive: true },
    select: {
      id: true,
      fullName: true,
      rolesAssigned: { include: { role: { select: { code: true } } } },
    },
  });
  const allowedSet = new Set(users.filter((u) => !isAdminOnlyAccount(u)).map((u) => u.id));
  return userIds.filter((id) => allowedSet.has(id));
}

export async function listTeamScheduleEntries() {
  return prisma.teamScheduleEntry.findMany({
    where: { deletedAt: null },
    orderBy: [{ startAt: "asc" }],
    include: {
      createdBy: { select: { id: true, fullName: true, loginId: true } },
      completedBy: { select: { id: true, fullName: true, loginId: true } },
      survey: { select: { id: true, referenceNo: true, title: true } },
      participants: {
        orderBy: { createdAt: "asc" },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              loginId: true,
              rolesAssigned: { include: { role: { select: { code: true } } } },
            },
          },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: {
          author: { select: { id: true, fullName: true, loginId: true } },
        },
      },
    },
  });
}

export async function createScheduleEntry(
  actor: AuthenticatedActor,
  input: {
    title: string;
    entryType: ScheduleEntryType;
    location: string;
    startAt: Date;
    endAt?: Date | null;
    notes?: string;
    surveyId?: string | null;
    participantIds: string[];
  },
  meta: RequestMetadata
) {
  const rawInvitees = Array.from(new Set(input.participantIds)).filter(
    (id) => id !== actor.userId
  );
  const uniqueInvitees = await filterNonAdminUserIds(rawInvitees);
  const whenIst = formatDateTimeIST(input.startAt);
  const typeLabel = SCHEDULE_TYPE_LABELS[input.entryType] ?? "Appointment";

  const created = await prisma.$transaction(async (tx) => {
    const entry = await tx.teamScheduleEntry.create({
      data: {
        title: input.title,
        entryType: input.entryType,
        location: input.location,
        startAt: input.startAt,
        endAt: input.endAt ?? null,
        notes: input.notes?.trim() || null,
        surveyId: input.surveyId ? input.surveyId : null,
        createdById: actor.userId,
      },
      select: { id: true, title: true },
    });

    if (uniqueInvitees.length > 0) {
      await tx.scheduleParticipant.createMany({
        data: uniqueInvitees.map((userId) => ({
          scheduleId: entry.id,
          userId,
          responseStatus: InviteResponseStatus.PENDING,
        })),
        skipDuplicates: true,
      });

      await tx.notification.createMany({
        data: uniqueInvitees.map((recipientId) => ({
          recipientId,
          type: "SCHEDULE_INVITE",
          title: `${typeLabel} Invite: ${input.title}`,
          message: `${actor.fullName} invited you to join "${input.title}" at ${input.location} on ${whenIst}. Open Work Schedule to Accept or Decline.`,
          entityType: "SCHEDULE",
          entityId: entry.id,
          actionUrl: "/schedule",
          dedupeKey: `schedule-invite:${entry.id}:${recipientId}`,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SCHEDULE_CREATED",
        entityType: "TeamScheduleEntry",
        entityId: entry.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          title: input.title,
          location: input.location,
          entryType: input.entryType,
          whenIst,
          invitedCount: uniqueInvitees.length,
        },
      },
      tx
    );

    return entry;
  });

  if (uniqueInvitees.length > 0) {
    await sendPushToUsers(uniqueInvitees, {
      title: `${typeLabel} Invite: ${input.title}`,
      body: `${actor.fullName} invited you • ${whenIst} @ ${input.location}`,
      url: "/schedule",
      tag: `schedule-invite-${created.id}`,
      confidentiality: "INTERNAL",
    }).catch(() => {});
  }

  return created;
}

export async function updateScheduleEntry(
  actor: AuthenticatedActor,
  input: {
    scheduleId: string;
    title: string;
    entryType: ScheduleEntryType;
    location: string;
    startAt: Date;
    endAt?: Date | null;
    notes?: string;
    surveyId?: string | null;
    participantIds: string[];
  },
  meta: RequestMetadata
) {
  const existing = await prisma.teamScheduleEntry.findFirst({
    where: { id: input.scheduleId, deletedAt: null },
    include: {
      participants: { select: { userId: true } },
    },
  });

  if (!existing) {
    throw new DomainNotFoundError("Appointment not found.");
  }

  if (!canActorDeleteSchedule(actor, existing)) {
    throw new AuthorizationError(
      "Only ADMIN or the person who created this appointment can edit it.",
      "FORBIDDEN"
    );
  }

  const rawNextInvitees = Array.from(new Set(input.participantIds)).filter(
    (id) => id !== existing.createdById
  );
  const nextInvitees = await filterNonAdminUserIds(rawNextInvitees);
  const existingInviteeSet = new Set(existing.participants.map((p) => p.userId));
  const nextInviteeSet = new Set(nextInvitees);

  const newlyAdded = nextInvitees.filter((id) => !existingInviteeSet.has(id));
  const removed = existing.participants
    .map((p) => p.userId)
    .filter((id) => !nextInviteeSet.has(id));
  const kept = nextInvitees.filter((id) => existingInviteeSet.has(id) && id !== actor.userId);

  const whenIst = formatDateTimeIST(input.startAt);
  const typeLabel = SCHEDULE_TYPE_LABELS[input.entryType] ?? "Appointment";
  const timeOrLocationChanged =
    existing.startAt.getTime() !== input.startAt.getTime() ||
    existing.location !== input.location ||
    existing.title !== input.title;

  await prisma.$transaction(async (tx) => {
    await tx.teamScheduleEntry.update({
      where: { id: existing.id },
      data: {
        title: input.title,
        entryType: input.entryType,
        location: input.location,
        startAt: input.startAt,
        endAt: input.endAt ?? null,
        notes: input.notes?.trim() || null,
        surveyId: input.surveyId ? input.surveyId : null,
      },
    });

    if (removed.length > 0) {
      await tx.scheduleParticipant.deleteMany({
        where: { scheduleId: existing.id, userId: { in: removed } },
      });
    }

    if (newlyAdded.length > 0) {
      await tx.scheduleParticipant.createMany({
        data: newlyAdded.map((userId) => ({
          scheduleId: existing.id,
          userId,
          responseStatus: InviteResponseStatus.PENDING,
        })),
        skipDuplicates: true,
      });

      await tx.notification.createMany({
        data: newlyAdded.map((recipientId) => ({
          recipientId,
          type: "SCHEDULE_INVITE",
          title: `${typeLabel} Invite: ${input.title}`,
          message: `${actor.fullName} invited you to join "${input.title}" at ${input.location} on ${whenIst}. Open Work Schedule to Accept or Decline.`,
          entityType: "SCHEDULE",
          entityId: existing.id,
          actionUrl: "/schedule",
          dedupeKey: `schedule-invite:${existing.id}:${recipientId}:${Date.now()}`,
        })),
        skipDuplicates: true,
      });
    }

    if (timeOrLocationChanged && kept.length > 0) {
      await tx.notification.createMany({
        data: kept.map((recipientId) => ({
          recipientId,
          type: "SCHEDULE_UPDATED",
          title: `Schedule Updated: ${input.title}`,
          message: `${actor.fullName} updated "${input.title}" — Now ${whenIst} @ ${input.location}.`,
          entityType: "SCHEDULE",
          entityId: existing.id,
          actionUrl: "/schedule",
          dedupeKey: `schedule-upd:${existing.id}:${recipientId}:${Date.now()}`,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SCHEDULE_UPDATED",
        entityType: "TeamScheduleEntry",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          title: input.title,
          location: input.location,
          whenIst,
        },
      },
      tx
    );
  });

  if (newlyAdded.length > 0) {
    await sendPushToUsers(newlyAdded, {
      title: `${typeLabel} Invite: ${input.title}`,
      body: `${actor.fullName} invited you • ${whenIst} @ ${input.location}`,
      url: "/schedule",
      tag: `schedule-invite-${existing.id}`,
      confidentiality: "INTERNAL",
    }).catch(() => {});
  }

  if (timeOrLocationChanged && kept.length > 0) {
    await sendPushToUsers(kept, {
      title: `Schedule Updated: ${input.title}`,
      body: `${whenIst} @ ${input.location}`,
      url: "/schedule",
      tag: `schedule-upd-${existing.id}`,
      confidentiality: "INTERNAL",
    }).catch(() => {});
  }

  return { id: existing.id };
}

export async function respondToScheduleInvite(
  actor: AuthenticatedActor,
  input: {
    scheduleId: string;
    responseStatus: "ACCEPTED" | "DECLINED";
    responseNote?: string;
  },
  meta: RequestMetadata
) {
  const entry = await prisma.teamScheduleEntry.findFirst({
    where: { id: input.scheduleId, deletedAt: null },
    include: {
      participants: { where: { userId: actor.userId } },
    },
  });

  if (!entry) {
    throw new DomainNotFoundError("Appointment not found.");
  }

  const participant = entry.participants[0];
  if (!participant) {
    throw new AuthorizationError(
      "You are not listed as an invitee on this appointment.",
      "FORBIDDEN"
    );
  }

  const whenIst = formatDateTimeIST(entry.startAt);
  const statusWord = input.responseStatus === "ACCEPTED" ? "accepted" : "declined";

  await prisma.$transaction(async (tx) => {
    await tx.scheduleParticipant.update({
      where: { id: participant.id },
      data: {
        responseStatus: input.responseStatus,
        responseNote: input.responseNote?.trim() || null,
        respondedAt: new Date(),
      },
    });

    if (entry.createdById !== actor.userId) {
      await tx.notification.create({
        data: {
          recipientId: entry.createdById,
          type: "SCHEDULE_RESPONSE",
          title: `${actor.fullName} ${statusWord}: ${entry.title}`,
          message: `${actor.fullName} ${statusWord} your invite for "${entry.title}" (${whenIst} @ ${entry.location})${input.responseNote?.trim() ? ` — Note: ${input.responseNote.trim()}` : ""}.`,
          entityType: "SCHEDULE",
          entityId: entry.id,
          actionUrl: "/schedule",
          dedupeKey: `schedule-resp:${entry.id}:${actor.userId}:${input.responseStatus}:${Date.now()}`,
        },
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action:
          input.responseStatus === "ACCEPTED"
            ? "SCHEDULE_INVITE_ACCEPTED"
            : "SCHEDULE_INVITE_DECLINED",
        entityType: "TeamScheduleEntry",
        entityId: entry.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          title: entry.title,
          responseStatus: input.responseStatus,
        },
      },
      tx
    );
  });

  if (entry.createdById !== actor.userId) {
    await sendPushToUsers([entry.createdById], {
      title: `${actor.fullName} ${statusWord} invite`,
      body: `"${entry.title}" (${whenIst})${input.responseNote?.trim() ? ` — ${input.responseNote.trim()}` : ""}`,
      url: "/schedule",
      tag: `schedule-resp-${entry.id}`,
      confidentiality: "INTERNAL",
    }).catch(() => {});
  }
}

export async function addScheduleComment(
  actor: AuthenticatedActor,
  input: {
    scheduleId: string;
    body: string;
  },
  meta: RequestMetadata
) {
  const entry = await prisma.teamScheduleEntry.findFirst({
    where: { id: input.scheduleId, deletedAt: null },
    include: {
      participants: { select: { userId: true } },
    },
  });

  if (!entry) {
    throw new DomainNotFoundError("Appointment not found.");
  }

  const recipientSet = new Set<string>([
    entry.createdById,
    ...entry.participants.map((p) => p.userId),
  ]);
  recipientSet.delete(actor.userId);
  const recipientIds = Array.from(recipientSet);
  const whenIst = formatDateTimeIST(entry.startAt);

  const created = await prisma.$transaction(async (tx) => {
    const comment = await tx.scheduleComment.create({
      data: {
        scheduleId: entry.id,
        authorId: actor.userId,
        body: input.body,
      },
      select: { id: true },
    });

    if (recipientIds.length > 0) {
      await tx.notification.createMany({
        data: recipientIds.map((recipientId) => ({
          recipientId,
          type: "SCHEDULE_COMMENT",
          title: `Question / Reply: ${entry.title}`,
          message: `${actor.fullName} posted on "${entry.title}" (${whenIst}): ${input.body.slice(0, 160)}`,
          entityType: "SCHEDULE",
          entityId: entry.id,
          actionUrl: "/schedule",
          dedupeKey: `schedule-comment:${comment.id}:${recipientId}`,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SCHEDULE_COMMENT_POSTED",
        entityType: "TeamScheduleEntry",
        entityId: entry.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          title: entry.title,
        },
      },
      tx
    );

    return comment;
  });

  if (recipientIds.length > 0) {
    await sendPushToUsers(recipientIds, {
      title: `Schedule Q&A: ${entry.title}`,
      body: `${actor.fullName}: ${input.body.slice(0, 160)}`,
      url: "/schedule",
      tag: `schedule-comment-${entry.id}`,
      confidentiality: "INTERNAL",
    }).catch(() => {});
  }

  return created;
}

export async function completeScheduleEntry(
  actor: AuthenticatedActor,
  input: {
    scheduleId: string;
    followUpNotes?: string;
  },
  meta: RequestMetadata
) {
  const existing = await prisma.teamScheduleEntry.findFirst({
    where: { id: input.scheduleId, deletedAt: null },
    include: {
      participants: { select: { userId: true } },
    },
  });

  if (!existing) {
    throw new DomainNotFoundError("Appointment not found.");
  }

  const participantUserIds = existing.participants.map((p) => p.userId);
  if (!canActorCompleteSchedule(actor, { createdById: existing.createdById, participantUserIds })) {
    throw new AuthorizationError(
      "Only the organizer, invited participants, or ADMIN/ICC/ICCA can mark this schedule completed.",
      "FORBIDDEN"
    );
  }

  const notesText = input.followUpNotes?.trim() || null;
  const wasAlreadyCompleted = existing.completedAt !== null;
  const recipientSet = new Set<string>([existing.createdById, ...participantUserIds]);
  recipientSet.delete(actor.userId);
  const recipientIds = Array.from(recipientSet);

  await prisma.$transaction(async (tx) => {
    await tx.teamScheduleEntry.update({
      where: { id: existing.id },
      data: {
        completedAt: existing.completedAt ?? new Date(),
        completedById: existing.completedById ?? actor.userId,
        followUpNotes: notesText,
      },
    });

    if (recipientIds.length > 0) {
      await tx.notification.createMany({
        data: recipientIds.map((recipientId) => ({
          recipientId,
          type: "SCHEDULE_COMPLETED",
          title: wasAlreadyCompleted
            ? `Follow-Up Notes Updated: ${existing.title}`
            : `Schedule Completed: ${existing.title}`,
          message: notesText
            ? `${actor.fullName} ${wasAlreadyCompleted ? "updated follow-up notes" : "closed"} "${existing.title}" — Follow-up: ${notesText.slice(0, 160)}`
            : `${actor.fullName} marked "${existing.title}" as Completed.`,
          entityType: "SCHEDULE",
          entityId: existing.id,
          actionUrl: "/schedule",
          dedupeKey: `schedule-done:${existing.id}:${recipientId}:${Date.now()}`,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: wasAlreadyCompleted ? "SCHEDULE_FOLLOWUP_UPDATED" : "SCHEDULE_COMPLETED",
        entityType: "TeamScheduleEntry",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          title: existing.title,
          hasFollowUpNotes: Boolean(notesText),
        },
      },
      tx
    );
  });

  if (recipientIds.length > 0) {
    await sendPushToUsers(recipientIds, {
      title: wasAlreadyCompleted
        ? `Follow-Up Updated: ${existing.title}`
        : `Completed: ${existing.title}`,
      body: notesText
        ? `${actor.fullName}: ${notesText.slice(0, 160)}`
        : `${actor.fullName} marked this schedule completed.`,
      url: "/schedule",
      tag: `schedule-done-${existing.id}`,
      confidentiality: "INTERNAL",
    }).catch(() => {});
  }
}

export async function rescheduleScheduleEntry(
  actor: AuthenticatedActor,
  input: {
    scheduleId: string;
    startAt: Date;
    endAt: Date | null;
    reason: string;
  },
  meta: RequestMetadata
) {
  const existing = await prisma.teamScheduleEntry.findFirst({
    where: { id: input.scheduleId, deletedAt: null },
    include: {
      participants: { select: { userId: true } },
    },
  });

  if (!existing) {
    throw new DomainNotFoundError("Appointment not found.");
  }

  const participantUserIds = existing.participants.map((p) => p.userId);
  if (!canActorCompleteSchedule(actor, { createdById: existing.createdById, participantUserIds })) {
    throw new AuthorizationError(
      "Only the organizer, invited participants, or ADMIN/ICC/ICCA can reschedule this appointment.",
      "FORBIDDEN"
    );
  }

  if (input.endAt && input.endAt < input.startAt) {
    throw new DomainConflictError("New end time cannot be earlier than new start time.");
  }

  const oldWhenIst = formatDateTimeIST(existing.startAt);
  const newWhenIst = formatDateTimeIST(input.startAt);
  const reasonText = input.reason.trim();

  const recipientSet = new Set<string>([existing.createdById, ...participantUserIds]);
  recipientSet.delete(actor.userId);
  const recipientIds = Array.from(recipientSet);

  await prisma.$transaction(async (tx) => {
    await tx.teamScheduleEntry.update({
      where: { id: existing.id },
      data: {
        startAt: input.startAt,
        endAt: input.endAt,
      },
    });

    await tx.scheduleComment.create({
      data: {
        scheduleId: existing.id,
        authorId: actor.userId,
        body: `Rescheduled from ${oldWhenIst} to ${newWhenIst}. Reason: ${reasonText}`,
      },
    });

    if (recipientIds.length > 0) {
      await tx.notification.createMany({
        data: recipientIds.map((recipientId) => ({
          recipientId,
          type: "SCHEDULE_RESCHEDULED",
          title: `Rescheduled: ${existing.title}`,
          message: `${actor.fullName} rescheduled "${existing.title}" from ${oldWhenIst} to ${newWhenIst}. Reason: ${reasonText.slice(0, 160)}`,
          entityType: "SCHEDULE",
          entityId: existing.id,
          actionUrl: "/schedule",
          dedupeKey: `schedule-resched:${existing.id}:${recipientId}:${Date.now()}`,
        })),
        skipDuplicates: true,
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SCHEDULE_RESCHEDULED",
        entityType: "TeamScheduleEntry",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          title: existing.title,
          oldWhenIst,
          newWhenIst,
          reason: reasonText,
        },
      },
      tx
    );
  });

  if (recipientIds.length > 0) {
    await sendPushToUsers(recipientIds, {
      title: `Rescheduled: ${existing.title}`,
      body: `Now ${newWhenIst} — Reason: ${reasonText.slice(0, 140)}`,
      url: "/schedule",
      tag: `schedule-resched-${existing.id}`,
      confidentiality: "INTERNAL",
    }).catch(() => {});
  }
}

export async function reopenScheduleEntry(
  actor: AuthenticatedActor,
  scheduleId: string,
  meta: RequestMetadata
) {
  const existing = await prisma.teamScheduleEntry.findFirst({
    where: { id: scheduleId, deletedAt: null },
  });

  if (!existing) {
    throw new DomainNotFoundError("Appointment not found.");
  }

  if (!canActorDeleteSchedule(actor, existing)) {
    throw new AuthorizationError(
      "Only ADMIN or the person who created this appointment can reopen it.",
      "FORBIDDEN"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.teamScheduleEntry.update({
      where: { id: existing.id },
      data: {
        completedAt: null,
        completedById: null,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SCHEDULE_REOPENED",
        entityType: "TeamScheduleEntry",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { title: existing.title },
      },
      tx
    );
  });
}

export async function deleteScheduleEntry(
  actor: AuthenticatedActor,
  scheduleId: string,
  meta: RequestMetadata
) {
  const existing = await prisma.teamScheduleEntry.findFirst({
    where: { id: scheduleId, deletedAt: null },
  });

  if (!existing) {
    throw new DomainNotFoundError("Appointment not found.");
  }

  if (!canActorDeleteSchedule(actor, existing)) {
    throw new AuthorizationError(
      "Only ADMIN or the person who created this appointment can delete it.",
      "FORBIDDEN"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.teamScheduleEntry.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await tx.notification.deleteMany({
      where: { entityType: "SCHEDULE", entityId: existing.id },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SCHEDULE_DELETED",
        entityType: "TeamScheduleEntry",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          title: existing.title,
          location: existing.location,
        },
      },
      tx
    );
  });
}
