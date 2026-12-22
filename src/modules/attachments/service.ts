import crypto from "node:crypto";
import { ConfidentialEntityType, ConfidentialityLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  canAccessConfidentialRecord,
  isCoordinatorRole,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainNotFoundError } from "@/lib/actions/result";
import { getPrivateStorageProvider } from "@/lib/storage/provider";
import { validateUploadBuffer } from "@/lib/storage/validation";

export interface AttachmentUploadInput {
  entityType: ConfidentialEntityType;
  entityId: string;
  surveyId?: string | null;
  confidentiality: ConfidentialityLevel;
  parentAttachmentId?: string | null;
  fileName: string;
  declaredMimeType: string;
  buffer: Buffer;
}

async function resolveParentContext(
  entityType: ConfidentialEntityType,
  entityId: string
): Promise<{
  exists: boolean;
  surveyId: string | null;
  confidentiality: ConfidentialityLevel;
  ownerOrCreatorIds: string[];
}> {
  if (entityType === "SURVEY") {
    const survey = await prisma.survey.findFirst({
      where: { id: entityId, deletedAt: null },
      select: {
        id: true,
        ownerId: true,
        createdById: true,
        confidentiality: true,
        assignments: { select: { userId: true } },
      },
    });
    if (!survey) {
      return { exists: false, surveyId: null, confidentiality: "INTERNAL", ownerOrCreatorIds: [] };
    }
    return {
      exists: true,
      surveyId: survey.id,
      confidentiality: survey.confidentiality,
      ownerOrCreatorIds: [
        survey.ownerId,
        survey.createdById,
        ...survey.assignments.map((a) => a.userId),
      ],
    };
  }

  if (entityType === "RESEARCH_FINDING") {
    const finding = await prisma.researchFinding.findFirst({
      where: { id: entityId, deletedAt: null },
      select: { id: true, surveyId: true, authorId: true, confidentiality: true },
    });
    if (!finding) {
      return { exists: false, surveyId: null, confidentiality: "INTERNAL", ownerOrCreatorIds: [] };
    }
    return {
      exists: true,
      surveyId: finding.surveyId,
      confidentiality: finding.confidentiality,
      ownerOrCreatorIds: [finding.authorId],
    };
  }

  if (entityType === "TASK") {
    const task = await prisma.task.findFirst({
      where: { id: entityId, archivedAt: null },
      select: {
        id: true,
        surveyId: true,
        createdById: true,
        confidentiality: true,
        assignments: { select: { userId: true } },
      },
    });
    if (!task) {
      return { exists: false, surveyId: null, confidentiality: "INTERNAL", ownerOrCreatorIds: [] };
    }
    return {
      exists: true,
      surveyId: task.surveyId,
      confidentiality: task.confidentiality,
      ownerOrCreatorIds: [
        task.createdById,
        ...task.assignments.map((a) => a.userId),
      ],
    };
  }

  if (entityType === "NEGOTIATION_ENTRY") {
    const entry = await prisma.negotiationEntry.findUnique({
      where: { id: entityId },
      select: {
        id: true,
        createdById: true,
        confidentiality: true,
        thread: { select: { surveyId: true } },
      },
    });
    if (!entry) {
      return { exists: false, surveyId: null, confidentiality: "INTERNAL", ownerOrCreatorIds: [] };
    }
    return {
      exists: true,
      surveyId: entry.thread.surveyId,
      confidentiality: entry.confidentiality,
      ownerOrCreatorIds: [entry.createdById],
    };
  }

  if (entityType === "HOTEL") {
    const hotel = await prisma.hotel.findFirst({
      where: { id: entityId, deletedAt: null },
      select: { id: true, surveyId: true, createdById: true, confidentiality: true },
    });
    if (!hotel) {
      return { exists: false, surveyId: null, confidentiality: "INTERNAL", ownerOrCreatorIds: [] };
    }
    return {
      exists: true,
      surveyId: hotel.surveyId,
      confidentiality: hotel.confidentiality,
      ownerOrCreatorIds: [hotel.createdById],
    };
  }

  // Fallback for checklist responses or other survey-linked records
  const response = await prisma.surveyChecklistResponse.findUnique({
    where: { id: entityId },
    select: { id: true, surveyId: true, survey: { select: { ownerId: true, createdById: true, confidentiality: true } } },
  });
  if (!response) {
    return { exists: false, surveyId: null, confidentiality: "INTERNAL", ownerOrCreatorIds: [] };
  }
  return {
    exists: true,
    surveyId: response.surveyId,
    confidentiality: response.survey.confidentiality,
    ownerOrCreatorIds: [response.survey.ownerId, response.survey.createdById],
  };
}

export async function uploadPrivateAttachment(
  actor: AuthenticatedActor,
  input: AttachmentUploadInput,
  meta: { ipAddress?: string | null; userAgent?: string | null }
) {
  assertPermission(actor, "attachment:upload");

  const parent = await resolveParentContext(input.entityType, input.entityId);
  if (!parent.exists) {
    throw new DomainNotFoundError("Target record not found.");
  }

  const canAccessParent = await canAccessConfidentialRecord({
    actor,
    entityType: input.entityType,
    entityId: input.entityId,
    confidentiality: parent.confidentiality,
    ownerOrCreatorIds: parent.ownerOrCreatorIds,
    requiredAction: "view",
  });
  if (!canAccessParent) {
    throw new AuthorizationError("Record not found.", "NOT_FOUND");
  }

  const validated = await validateUploadBuffer({
    fileName: input.fileName,
    declaredMimeType: input.declaredMimeType,
    buffer: input.buffer,
  });

  let versionNumber = 1;
  if (input.parentAttachmentId) {
    const prev = await prisma.attachment.findFirst({
      where: { id: input.parentAttachmentId, deletedAt: null },
      select: { versionNumber: true },
    });
    if (prev) {
      versionNumber = prev.versionNumber + 1;
    }
  }

  const storageKey = `private/${input.entityType.toLowerCase()}/${input.entityId}/${crypto.randomUUID()}-${validated.safeFileName}`;
  const provider = getPrivateStorageProvider();

  await provider.putObject({
    key: storageKey,
    body: validated.buffer,
    contentType: validated.mimeType,
    sha256: validated.sha256,
  });

  return prisma.$transaction(async (tx) => {
    const attachment = await tx.attachment.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        surveyId: input.surveyId ?? parent.surveyId,
        fileName: validated.safeFileName,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        sha256: validated.sha256,
        storageKey,
        versionNumber,
        parentAttachmentId: input.parentAttachmentId ?? null,
        confidentiality: input.confidentiality,
        uploadedById: actor.userId,
      },
      select: {
        id: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        versionNumber: true,
        confidentiality: true,
        createdAt: true,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ATTACHMENT_UPLOADED",
        entityType: "Attachment",
        entityId: attachment.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: {
          fileName: attachment.fileName,
          sizeBytes: attachment.sizeBytes,
          confidentiality: attachment.confidentiality,
          targetEntityType: input.entityType,
          targetEntityId: input.entityId,
        },
      },
      tx
    );

    return attachment;
  });
}

export async function downloadPrivateAttachment(
  actor: AuthenticatedActor,
  attachmentId: string,
  meta: { ipAddress?: string | null; userAgent?: string | null }
): Promise<{
  fileName: string;
  mimeType: string;
  buffer: Buffer;
}> {
  assertPermission(actor, "attachment:download");

  const attachment = await prisma.attachment.findFirst({
    where: { id: attachmentId, deletedAt: null },
  });

  if (!attachment) {
    throw new AuthorizationError("Attachment not found.", "NOT_FOUND");
  }

  const allowedAttachment = await canAccessConfidentialRecord({
    actor,
    entityType: "ATTACHMENT",
    entityId: attachment.id,
    confidentiality: attachment.confidentiality,
    ownerOrCreatorIds: [attachment.uploadedById],
    requiredAction: "view",
  });

  if (!allowedAttachment) {
    throw new AuthorizationError("Attachment not found.", "NOT_FOUND");
  }

  const parent = await resolveParentContext(attachment.entityType, attachment.entityId);
  if (parent.exists) {
    const allowedParent = await canAccessConfidentialRecord({
      actor,
      entityType: attachment.entityType,
      entityId: attachment.entityId,
      confidentiality: parent.confidentiality,
      ownerOrCreatorIds: parent.ownerOrCreatorIds,
      requiredAction: "view",
    });
    if (!allowedParent) {
      throw new AuthorizationError("Attachment not found.", "NOT_FOUND");
    }
  }

  const provider = getPrivateStorageProvider();
  const buffer = await provider.getObject(attachment.storageKey);

  await recordActivityLog({
    userId: actor.userId,
    action: "ATTACHMENT_DOWNLOADED",
    entityType: "Attachment",
    entityId: attachment.id,
    ipAddress: meta.ipAddress,
    userAgent: meta.userAgent,
    metadata: {
      fileName: attachment.fileName,
      confidentiality: attachment.confidentiality,
    },
  });

  return {
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    buffer,
  };
}

export async function softDeleteAttachment(
  actor: AuthenticatedActor,
  attachmentId: string,
  meta: { ipAddress?: string | null; userAgent?: string | null }
) {
  assertPermission(actor, "attachment:delete");

  const existing = await prisma.attachment.findFirst({
    where: { id: attachmentId, deletedAt: null },
  });
  if (!existing) {
    throw new DomainNotFoundError("Attachment not found.");
  }

  const isPrivileged =
    isCoordinatorRole(actor) ||
    existing.uploadedById === actor.userId;

  if (!isPrivileged) {
    throw new AuthorizationError("Only administrators, PMs, or the uploader can delete attachments.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.attachment.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "ATTACHMENT_DELETED",
        entityType: "Attachment",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { fileName: existing.fileName },
      },
      tx
    );
  });
}
