import { ChecklistItemStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import { assertPermission } from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainConflictError, DomainNotFoundError } from "@/lib/actions/result";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import type { RequestMetadata } from "@/modules/users/service";

export async function listChecklistTemplates(actor: AuthenticatedActor) {
  assertPermission(actor, "survey:view");

  return prisma.surveyChecklistTemplate.findMany({
    where: { isActive: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: {
      items: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
}

export async function createChecklistTemplate(
  actor: AuthenticatedActor,
  input: {
    name: string;
    description?: string;
    category: string;
    items: Array<{
      sortOrder: number;
      name: string;
      description?: string;
      category: string;
      responseType:
        | "YES_NO"
        | "PASS_FAIL"
        | "SATISFACTORY_UNSATISFACTORY"
        | "NUMERIC"
        | "TEXT"
        | "DROPDOWN"
        | "DATE"
        | "NOT_APPLICABLE";
      options?: string[];
      isMandatory: boolean;
    }>;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "checklist_template:manage");

  for (const item of input.items) {
    if (item.responseType === "DROPDOWN" && (!item.options || item.options.length === 0)) {
      throw new DomainConflictError(
        `Dropdown checklist item "${item.name}" must define at least one selectable option.`
      );
    }
  }

  return prisma.$transaction(async (tx) => {
    const template = await tx.surveyChecklistTemplate.create({
      data: {
        name: input.name,
        description: input.description || null,
        category: input.category,
        createdById: actor.userId,
        items: {
          create: input.items.map((item) => ({
            sortOrder: item.sortOrder,
            name: item.name,
            description: item.description || null,
            category: item.category,
            responseType: item.responseType,
            options: item.options ? (item.options as Prisma.InputJsonValue) : Prisma.JsonNull,
            isMandatory: item.isMandatory,
          })),
        },
      },
      include: { items: true },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "CHECKLIST_TEMPLATE_CREATED",
        entityType: "SurveyChecklistTemplate",
        entityId: template.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: { name: template.name, itemCount: template.items.length },
      },
      tx
    );

    return template;
  });
}

export async function applyTemplateToSurvey(
  actor: AuthenticatedActor,
  surveyId: string,
  templateId: string,
  meta: RequestMetadata
) {
  assertPermission(actor, "checklist_response:edit");
  await assertCanAccessSurvey(actor, surveyId, "view");

  const template = await prisma.surveyChecklistTemplate.findFirst({
    where: { id: templateId, isActive: true },
    include: {
      items: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });

  if (!template) {
    throw new DomainNotFoundError("Checklist template not found.");
  }

  return prisma.$transaction(async (tx) => {
    const existingItemIds = new Set(
      (
        await tx.surveyChecklistResponse.findMany({
          where: { surveyId, templateItemId: { not: null } },
          select: { templateItemId: true },
        })
      ).map((r) => r.templateItemId)
    );

    const toCreate = template.items.filter((i) => !existingItemIds.has(i.id));
    if (toCreate.length === 0) {
      throw new DomainConflictError("All items from this template are already applied to this survey.");
    }

    await tx.surveyChecklistResponse.createMany({
      data: toCreate.map((item) => ({
        surveyId,
        templateItemId: item.id,
        itemNameSnapshot: item.name,
        categorySnapshot: item.category,
        responseTypeSnapshot: item.responseType,
        optionsSnapshot:
          item.options === null ? Prisma.JsonNull : (item.options as Prisma.InputJsonValue),
        isMandatorySnapshot: item.isMandatory,
        status: "PENDING",
      })),
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "CHECKLIST_TEMPLATE_APPLIED",
        entityType: "Survey",
        entityId: surveyId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId,
          templateId: template.id,
          templateName: template.name,
          addedItems: toCreate.length,
        },
      },
      tx
    );

    return { addedCount: toCreate.length };
  });
}

export async function saveChecklistResponse(
  actor: AuthenticatedActor,
  input: {
    responseId: string;
    status: ChecklistItemStatus;
    responseValue?: string | null;
    numericValue?: number | null;
    dateValue?: Date | null;
    comments?: string | null;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "checklist_response:edit");

  const existing = await prisma.surveyChecklistResponse.findUnique({
    where: { id: input.responseId },
  });

  if (!existing) {
    throw new DomainNotFoundError("Checklist item not found.");
  }

  await assertCanAccessSurvey(actor, existing.surveyId, "view");

  if (input.status === "COMPLETED") {
    switch (existing.responseTypeSnapshot) {
      case "NUMERIC":
        if (input.numericValue === null || input.numericValue === undefined) {
          throw new DomainConflictError("A numeric value is required to complete this item.");
        }
        break;
      case "DATE":
        if (!input.dateValue) {
          throw new DomainConflictError("A date value is required to complete this item.");
        }
        break;
      case "NOT_APPLICABLE":
        break;
      default:
        if (!input.responseValue || input.responseValue.trim() === "") {
          throw new DomainConflictError("A response value is required to complete this item.");
        }
    }
  }

  const isCompletedNow =
    input.status === "COMPLETED" ||
    input.status === "FLAGGED" ||
    input.status === "NOT_APPLICABLE";

  await prisma.$transaction(async (tx) => {
    await tx.surveyChecklistResponse.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        responseValue: input.responseValue ?? null,
        numericValue:
          input.numericValue != null ? new Prisma.Decimal(input.numericValue) : null,
        dateValue: input.dateValue ?? null,
        comments: input.comments ?? null,
        completedById: isCompletedNow ? actor.userId : null,
        completedAt: isCompletedNow ? new Date() : null,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "CHECKLIST_ITEM_UPDATED",
        entityType: "SurveyChecklistResponse",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: existing.surveyId, itemName: existing.itemNameSnapshot },
        previousValue: { status: existing.status, responseValue: existing.responseValue },
        newValue: { status: input.status, responseValue: input.responseValue ?? null },
      },
      tx
    );
  });
}
