import { ConfidentialityLevel, NegotiationStage, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  canAccessConfidentialRecord,
  hasRole,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import type { RequestMetadata } from "@/modules/users/service";

export async function listAuthorizedNegotiationThreads(
  actor: AuthenticatedActor,
  surveyId?: string
) {
  assertPermission(actor, "negotiation:view");
  if (surveyId) {
    await assertCanAccessSurvey(actor, surveyId, "view");
  }

  const threads = await prisma.negotiationThread.findMany({
    where: {
      deletedAt: null,
      survey: { deletedAt: null },
      ...(surveyId ? { surveyId } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      survey: {
        select: {
          id: true,
          referenceNo: true,
          title: true,
          ownerId: true,
          createdById: true,
          confidentiality: true,
        },
      },
      entries: {
        orderBy: { createdAt: "asc" },
        include: {
          createdBy: { select: { id: true, fullName: true, loginId: true } },
          lastUpdatedBy: { select: { id: true, fullName: true, loginId: true } },
          revisions: {
            orderBy: { revisionNumber: "desc" },
            include: { editedBy: { select: { fullName: true, loginId: true } } },
          },
          replies: {
            orderBy: { createdAt: "asc" },
            include: { author: { select: { id: true, fullName: true, loginId: true } } },
          },
        },
      },
    },
  });

  const authorized = [];
  for (const thread of threads) {
    const okSurvey = await canAccessConfidentialRecord({
      actor,
      entityType: "SURVEY",
      entityId: thread.survey.id,
      confidentiality: thread.survey.confidentiality,
      ownerOrCreatorIds: [thread.survey.ownerId, thread.survey.createdById],
    });
    if (!okSurvey) continue;

    const okThread = await canAccessConfidentialRecord({
      actor,
      entityType: "NEGOTIATION_THREAD",
      entityId: thread.id,
      confidentiality: thread.confidentiality,
      ownerOrCreatorIds: [thread.createdById],
    });
    if (!okThread) continue;

    const visibleEntries = [];
    for (const entry of thread.entries) {
      const okEntry = await canAccessConfidentialRecord({
        actor,
        entityType: "NEGOTIATION_ENTRY",
        entityId: entry.id,
        confidentiality: entry.confidentiality,
        ownerOrCreatorIds: [entry.createdById],
      });
      if (!okEntry) continue;

      const visibleReplies = [];
      for (const reply of entry.replies) {
        const okReply = await canAccessConfidentialRecord({
          actor,
          entityType: "NEGOTIATION_ENTRY",
          entityId: entry.id,
          confidentiality: reply.confidentiality,
          ownerOrCreatorIds: [reply.authorId],
        });
        if (okReply) visibleReplies.push(reply);
      }

      visibleEntries.push({ ...entry, replies: visibleReplies });
    }

    authorized.push({ ...thread, entries: visibleEntries });
  }

  return authorized;
}

export async function createNegotiationThread(
  actor: AuthenticatedActor,
  input: {
    surveyId: string;
    title: string;
    counterpartyName?: string;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "negotiation:create");
  await assertCanAccessSurvey(actor, input.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    const thread = await tx.negotiationThread.create({
      data: {
        surveyId: input.surveyId,
        title: input.title,
        counterpartyName: input.counterpartyName || null,
        currentStage: "NOT_STARTED",
        confidentiality: input.confidentiality,
        createdById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "NEGOTIATION_THREAD_CREATED",
        entityType: "NegotiationThread",
        entityId: thread.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: input.surveyId, confidentiality: input.confidentiality },
      },
      tx
    );

    return thread;
  });
}

export async function addNegotiationEntry(
  actor: AuthenticatedActor,
  input: {
    threadId: string;
    subject: string;
    description: string;
    stage: NegotiationStage;
    commercialDetails?: string;
    proposedAmount?: number | null;
    counterOfferAmount?: number | null;
    currency: string;
    nextAction?: string;
    followUpDate?: Date | null;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "negotiation:create");

  const thread = await prisma.negotiationThread.findFirst({
    where: { id: input.threadId, deletedAt: null },
  });
  if (!thread) {
    throw new AuthorizationError("Negotiation thread not found.", "NOT_FOUND");
  }

  const okThread = await canAccessConfidentialRecord({
    actor,
    entityType: "NEGOTIATION_THREAD",
    entityId: thread.id,
    confidentiality: thread.confidentiality,
    ownerOrCreatorIds: [thread.createdById],
  });
  if (!okThread) {
    throw new AuthorizationError("Negotiation thread not found.", "NOT_FOUND");
  }

  return prisma.$transaction(async (tx) => {
    const entry = await tx.negotiationEntry.create({
      data: {
        threadId: thread.id,
        subject: input.subject,
        description: input.description,
        stage: input.stage,
        commercialDetails: input.commercialDetails || null,
        proposedAmount:
          input.proposedAmount != null ? new Prisma.Decimal(input.proposedAmount) : null,
        counterOfferAmount:
          input.counterOfferAmount != null
            ? new Prisma.Decimal(input.counterOfferAmount)
            : null,
        currency: input.currency.toUpperCase(),
        nextAction: input.nextAction || null,
        followUpDate: input.followUpDate ?? null,
        confidentiality: input.confidentiality,
        createdById: actor.userId,
        lastUpdatedById: actor.userId,
      },
    });

    await tx.negotiationThread.update({
      where: { id: thread.id },
      data: { currentStage: input.stage },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "NEGOTIATION_ENTRY_CREATED",
        entityType: "NegotiationEntry",
        entityId: entry.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: thread.surveyId,
          threadId: thread.id,
          stage: input.stage,
        },
      },
      tx
    );

    return entry;
  });
}

/**
 * Edits a negotiation entry while preserving the complete prior state
 * in an immutable NegotiationEntryRevision row.
 */
export async function editNegotiationEntry(
  actor: AuthenticatedActor,
  input: {
    entryId: string;
    subject: string;
    description: string;
    stage: NegotiationStage;
    commercialDetails?: string;
    proposedAmount?: number | null;
    counterOfferAmount?: number | null;
    nextAction?: string;
    followUpDate?: Date | null;
    editReason: string;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "negotiation:edit");

  const entry = await prisma.negotiationEntry.findUnique({
    where: { id: input.entryId },
    include: { thread: true },
  });
  if (!entry || entry.thread.deletedAt) {
    throw new AuthorizationError("Negotiation entry not found.", "NOT_FOUND");
  }

  const canModify =
    entry.createdById === actor.userId ||
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "PROJECT_MANAGER");

  if (!canModify) {
    throw new AuthorizationError("You can only edit your own negotiation entries.");
  }

  const okEntry = await canAccessConfidentialRecord({
    actor,
    entityType: "NEGOTIATION_ENTRY",
    entityId: entry.id,
    confidentiality: entry.confidentiality,
    ownerOrCreatorIds: [entry.createdById],
    requiredAction: "edit",
  });
  if (!okEntry) {
    throw new AuthorizationError("Negotiation entry not found.", "NOT_FOUND");
  }

  return prisma.$transaction(async (tx) => {
    const lastRev = await tx.negotiationEntryRevision.findFirst({
      where: { entryId: entry.id },
      orderBy: { revisionNumber: "desc" },
      select: { revisionNumber: true },
    });

    const nextRevNumber = (lastRev?.revisionNumber ?? 0) + 1;

    await tx.negotiationEntryRevision.create({
      data: {
        entryId: entry.id,
        revisionNumber: nextRevNumber,
        editedById: actor.userId,
        editReason: input.editReason,
        snapshot: {
          subject: entry.subject,
          description: entry.description,
          stage: entry.stage,
          commercialDetails: entry.commercialDetails,
          proposedAmount: entry.proposedAmount?.toString() ?? null,
          counterOfferAmount: entry.counterOfferAmount?.toString() ?? null,
          nextAction: entry.nextAction,
          followUpDate: entry.followUpDate?.toISOString() ?? null,
          capturedAt: new Date().toISOString(),
        },
      },
    });

    await tx.negotiationEntry.update({
      where: { id: entry.id },
      data: {
        subject: input.subject,
        description: input.description,
        stage: input.stage,
        commercialDetails: input.commercialDetails || null,
        proposedAmount:
          input.proposedAmount != null ? new Prisma.Decimal(input.proposedAmount) : null,
        counterOfferAmount:
          input.counterOfferAmount != null
            ? new Prisma.Decimal(input.counterOfferAmount)
            : null,
        nextAction: input.nextAction || null,
        followUpDate: input.followUpDate ?? null,
        lastUpdatedById: actor.userId,
      },
    });

    await tx.negotiationThread.update({
      where: { id: entry.threadId },
      data: { currentStage: input.stage },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "NEGOTIATION_ENTRY_EDITED",
        entityType: "NegotiationEntry",
        entityId: entry.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: entry.thread.surveyId,
          revisionSaved: nextRevNumber,
          editReason: input.editReason,
        },
      },
      tx
    );
  });
}

export async function addNegotiationReply(
  actor: AuthenticatedActor,
  input: {
    entryId: string;
    parentReplyId?: string | null;
    body: string;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "negotiation:reply");

  const entry = await prisma.negotiationEntry.findUnique({
    where: { id: input.entryId },
    include: { thread: true },
  });
  if (!entry || entry.thread.deletedAt) {
    throw new AuthorizationError("Negotiation entry not found.", "NOT_FOUND");
  }

  const okEntry = await canAccessConfidentialRecord({
    actor,
    entityType: "NEGOTIATION_ENTRY",
    entityId: entry.id,
    confidentiality: entry.confidentiality,
    ownerOrCreatorIds: [entry.createdById],
  });
  if (!okEntry) {
    throw new AuthorizationError("Negotiation entry not found.", "NOT_FOUND");
  }

  return prisma.$transaction(async (tx) => {
    const reply = await tx.negotiationReply.create({
      data: {
        entryId: entry.id,
        parentReplyId: input.parentReplyId ?? null,
        body: input.body,
        confidentiality: input.confidentiality,
        authorId: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "NEGOTIATION_REPLY_POSTED",
        entityType: "NegotiationReply",
        entityId: reply.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: entry.thread.surveyId, entryId: entry.id },
      },
      tx
    );

    return reply;
  });
}
