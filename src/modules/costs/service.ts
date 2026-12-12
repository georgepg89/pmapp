import { ConfidentialityLevel, CostStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  canAccessConfidentialRecord,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainConflictError, DomainNotFoundError } from "@/lib/actions/result";
import { assertCanAccessSurvey } from "@/modules/surveys/service";
import { calculateCostVersionTotals } from "@/modules/costs/calculator";
import type { RequestMetadata } from "@/modules/users/service";

async function recomputeAndPersistVersionTotals(
  tx: Prisma.TransactionClient,
  versionId: string
) {
  const version = await tx.costEstimateVersion.findUnique({
    where: { id: versionId },
    include: { lineItems: true },
  });
  if (!version) throw new DomainNotFoundError("Cost version not found.");

  const computed = calculateCostVersionTotals({
    items: version.lineItems.map((li) => ({
      categoryId: li.categoryId,
      quantity: li.quantity,
      unitPrice: li.unitPrice,
    })),
    contingencyPercent: version.contingencyPercent,
    taxPercent: version.taxPercent,
    additionalCharges: version.additionalCharges,
  });

  await tx.costEstimateVersion.update({
    where: { id: versionId },
    data: {
      subtotalAmount: computed.subtotalAmount,
      contingencyAmount: computed.contingencyAmount,
      taxAmount: computed.taxAmount,
      grandTotalAmount: computed.grandTotalAmount,
    },
  });

  return computed;
}

export async function listCostCategories(actor: AuthenticatedActor) {
  assertPermission(actor, "cost:view");
  return prisma.costCategory.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
}

export async function createCostCategory(
  actor: AuthenticatedActor,
  input: { code: string; name: string; description?: string },
  meta: RequestMetadata
) {
  assertPermission(actor, "cost:category_manage");

  const existing = await prisma.costCategory.findUnique({ where: { code: input.code } });
  if (existing) {
    throw new DomainConflictError("A cost category with this code already exists.");
  }

  return prisma.$transaction(async (tx) => {
    const count = await tx.costCategory.count();
    const category = await tx.costCategory.create({
      data: {
        code: input.code,
        name: input.name,
        description: input.description || null,
        sortOrder: count + 1,
        isSystem: false,
        createdById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "COST_CATEGORY_CREATED",
        entityType: "CostCategory",
        entityId: category.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: { code: category.code, name: category.name },
      },
      tx
    );

    return category;
  });
}

export async function listAuthorizedCostEstimates(
  actor: AuthenticatedActor,
  surveyId?: string
) {
  assertPermission(actor, "cost:view");

  if (surveyId) {
    await assertCanAccessSurvey(actor, surveyId, "view");
  }

  const estimates = await prisma.costEstimate.findMany({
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
      versions: {
        orderBy: { versionNumber: "desc" },
        include: {
          lineItems: {
            include: { category: true },
            orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }],
          },
          createdBy: { select: { fullName: true } },
          approvedBy: { select: { fullName: true } },
        },
      },
    },
  });

  const authorized = [];
  for (const est of estimates) {
    const okSurvey = await canAccessConfidentialRecord({
      actor,
      entityType: "SURVEY",
      entityId: est.survey.id,
      confidentiality: est.survey.confidentiality,
      ownerOrCreatorIds: [est.survey.ownerId, est.survey.createdById],
    });
    if (!okSurvey) continue;

    const okCost = await canAccessConfidentialRecord({
      actor,
      entityType: "COST_ESTIMATE",
      entityId: est.id,
      confidentiality: est.confidentiality,
      ownerOrCreatorIds: [est.createdById],
    });
    if (okCost) authorized.push(est);
  }

  return authorized;
}

export async function getAuthorizedCostVersion(
  actor: AuthenticatedActor,
  versionId: string,
  requiredAction: "view" | "edit" | "export" = "view"
) {
  assertPermission(
    actor,
    requiredAction === "export"
      ? "cost:export"
      : requiredAction === "edit"
        ? "cost:edit"
        : "cost:view"
  );

  const version = await prisma.costEstimateVersion.findUnique({
    where: { id: versionId },
    include: {
      estimate: {
        include: {
          survey: {
            select: {
              id: true,
              referenceNo: true,
              title: true,
              locationName: true,
              ownerId: true,
              createdById: true,
              confidentiality: true,
            },
          },
        },
      },
      lineItems: {
        include: { category: true },
        orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }],
      },
      createdBy: { select: { fullName: true, loginId: true } },
      approvedBy: { select: { fullName: true, loginId: true } },
    },
  });

  if (!version || version.estimate.deletedAt) {
    throw new AuthorizationError("Cost estimate version not found.", "NOT_FOUND");
  }

  const okSurvey = await canAccessConfidentialRecord({
    actor,
    entityType: "SURVEY",
    entityId: version.estimate.survey.id,
    confidentiality: version.estimate.survey.confidentiality,
    ownerOrCreatorIds: [
      version.estimate.survey.ownerId,
      version.estimate.survey.createdById,
    ],
    requiredAction: requiredAction === "export" ? "export" : "view",
  });

  const okCost = await canAccessConfidentialRecord({
    actor,
    entityType: "COST_ESTIMATE",
    entityId: version.estimate.id,
    confidentiality: version.estimate.confidentiality,
    ownerOrCreatorIds: [version.estimate.createdById],
    requiredAction,
  });

  if (!okSurvey || !okCost) {
    throw new AuthorizationError("Cost estimate version not found.", "NOT_FOUND");
  }

  return version;
}

export async function createCostEstimate(
  actor: AuthenticatedActor,
  input: {
    surveyId: string;
    title: string;
    currency: string;
    confidentiality: ConfidentialityLevel;
    contingencyPercent: number;
    taxPercent: number;
    additionalCharges: number;
    notes?: string;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "cost:create");
  await assertCanAccessSurvey(actor, input.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    const estimate = await tx.costEstimate.create({
      data: {
        surveyId: input.surveyId,
        title: input.title,
        currency: input.currency.toUpperCase(),
        confidentiality: input.confidentiality,
        createdById: actor.userId,
      },
    });

    const version = await tx.costEstimateVersion.create({
      data: {
        estimateId: estimate.id,
        versionNumber: 1,
        status: "DRAFT",
        contingencyPercent: new Prisma.Decimal(input.contingencyPercent),
        taxPercent: new Prisma.Decimal(input.taxPercent),
        additionalCharges: new Prisma.Decimal(input.additionalCharges),
        notes: input.notes || null,
        createdById: actor.userId,
      },
    });

    await tx.costEstimate.update({
      where: { id: estimate.id },
      data: { activeVersionId: version.id },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "COST_ESTIMATE_CREATED",
        entityType: "CostEstimate",
        entityId: estimate.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: input.surveyId, currency: estimate.currency },
      },
      tx
    );

    return { estimateId: estimate.id, versionId: version.id };
  });
}

export async function upsertCostLineItem(
  actor: AuthenticatedActor,
  input: {
    versionId: string;
    lineItemId?: string;
    categoryId: string;
    description: string;
    quantity: number;
    unit: string;
    unitPrice: number;
    vendorName?: string;
    costStatus: CostStatus;
    remarks?: string;
  },
  meta: RequestMetadata
) {
  const version = await getAuthorizedCostVersion(actor, input.versionId, "edit");
  if (version.status !== "DRAFT") {
    throw new DomainConflictError(
      `Cannot modify a cost version with status ${version.status}. Create a new revision instead.`
    );
  }

  const qty = new Prisma.Decimal(input.quantity);
  const price = new Prisma.Decimal(input.unitPrice);
  const lineTotal = qty.mul(price).toDecimalPlaces(4, Prisma.Decimal.ROUND_HALF_UP);

  return prisma.$transaction(async (tx) => {
    if (input.lineItemId) {
      await tx.costLineItem.update({
        where: { id: input.lineItemId },
        data: {
          categoryId: input.categoryId,
          description: input.description,
          quantity: qty,
          unit: input.unit,
          unitPrice: price,
          lineTotal,
          vendorName: input.vendorName || null,
          costStatus: input.costStatus,
          remarks: input.remarks || null,
          updatedById: actor.userId,
        },
      });
    } else {
      await tx.costLineItem.create({
        data: {
          versionId: version.id,
          categoryId: input.categoryId,
          description: input.description,
          quantity: qty,
          unit: input.unit,
          unitPrice: price,
          lineTotal,
          vendorName: input.vendorName || null,
          costStatus: input.costStatus,
          remarks: input.remarks || null,
          enteredById: actor.userId,
          updatedById: actor.userId,
        },
      });
    }

    const totals = await recomputeAndPersistVersionTotals(tx, version.id);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "COST_LINE_ITEM_SAVED",
        entityType: "CostEstimateVersion",
        entityId: version.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: version.estimate.survey.id,
          grandTotal: totals.grandTotalAmount.toString(),
        },
      },
      tx
    );

    return totals;
  });
}

export async function deleteCostLineItem(
  actor: AuthenticatedActor,
  versionId: string,
  lineItemId: string,
  meta: RequestMetadata
) {
  const version = await getAuthorizedCostVersion(actor, versionId, "edit");
  if (version.status !== "DRAFT") {
    throw new DomainConflictError(
      `Cannot remove items from a cost version with status ${version.status}.`
    );
  }

  const target = version.lineItems.find((li) => li.id === lineItemId);
  if (!target) {
    throw new DomainNotFoundError("Cost line item not found.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.costLineItem.delete({ where: { id: lineItemId } });
    const totals = await recomputeAndPersistVersionTotals(tx, version.id);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "COST_LINE_ITEM_DELETED",
        entityType: "CostEstimateVersion",
        entityId: version.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: version.estimate.survey.id,
          removedDescription: target.description,
          grandTotal: totals.grandTotalAmount.toString(),
        },
      },
      tx
    );

    return totals;
  });
}

export async function updateCostVersionRates(
  actor: AuthenticatedActor,
  input: {
    versionId: string;
    contingencyPercent: number;
    taxPercent: number;
    additionalCharges: number;
    notes?: string;
  },
  meta: RequestMetadata
) {
  const version = await getAuthorizedCostVersion(actor, input.versionId, "edit");
  if (version.status !== "DRAFT") {
    throw new DomainConflictError("Only DRAFT versions can be edited.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.costEstimateVersion.update({
      where: { id: version.id },
      data: {
        contingencyPercent: new Prisma.Decimal(input.contingencyPercent),
        taxPercent: new Prisma.Decimal(input.taxPercent),
        additionalCharges: new Prisma.Decimal(input.additionalCharges),
        notes: input.notes || null,
      },
    });

    const totals = await recomputeAndPersistVersionTotals(tx, version.id);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "COST_VERSION_RATES_UPDATED",
        entityType: "CostEstimateVersion",
        entityId: version.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { grandTotal: totals.grandTotalAmount.toString() },
      },
      tx
    );

    return totals;
  });
}

export async function createCostVersionRevision(
  actor: AuthenticatedActor,
  sourceVersionId: string,
  meta: RequestMetadata
) {
  assertPermission(actor, "cost:create");
  const source = await getAuthorizedCostVersion(actor, sourceVersionId, "view");

  return prisma.$transaction(async (tx) => {
    const latest = await tx.costEstimateVersion.findFirst({
      where: { estimateId: source.estimateId },
      orderBy: { versionNumber: "desc" },
      select: { versionNumber: true },
    });

    const nextNumber = (latest?.versionNumber ?? 0) + 1;

    const newVersion = await tx.costEstimateVersion.create({
      data: {
        estimateId: source.estimateId,
        versionNumber: nextNumber,
        status: "DRAFT",
        contingencyPercent: source.contingencyPercent,
        taxPercent: source.taxPercent,
        additionalCharges: source.additionalCharges,
        subtotalAmount: source.subtotalAmount,
        contingencyAmount: source.contingencyAmount,
        taxAmount: source.taxAmount,
        grandTotalAmount: source.grandTotalAmount,
        notes: source.notes,
        createdById: actor.userId,
      },
    });

    if (source.lineItems.length > 0) {
      await tx.costLineItem.createMany({
        data: source.lineItems.map((li) => ({
          versionId: newVersion.id,
          categoryId: li.categoryId,
          description: li.description,
          quantity: li.quantity,
          unit: li.unit,
          unitPrice: li.unitPrice,
          lineTotal: li.lineTotal,
          vendorName: li.vendorName,
          costStatus: li.costStatus,
          remarks: li.remarks,
          enteredById: actor.userId,
          updatedById: actor.userId,
        })),
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "COST_VERSION_REVISED",
        entityType: "CostEstimateVersion",
        entityId: newVersion.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          sourceVersionId,
          newVersionNumber: nextNumber,
          surveyId: source.estimate.survey.id,
        },
      },
      tx
    );

    return newVersion;
  });
}

export async function submitCostVersion(
  actor: AuthenticatedActor,
  versionId: string,
  meta: RequestMetadata
) {
  const version = await getAuthorizedCostVersion(actor, versionId, "edit");
  if (version.status !== "DRAFT") {
    throw new DomainConflictError("Only DRAFT versions can be submitted for approval.");
  }

  await prisma.$transaction(async (tx) => {
    await recomputeAndPersistVersionTotals(tx, version.id);
    await tx.costEstimateVersion.update({
      where: { id: version.id },
      data: {
        status: "SUBMITTED",
        submittedById: actor.userId,
        submittedAt: new Date(),
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "COST_VERSION_SUBMITTED",
        entityType: "CostEstimateVersion",
        entityId: version.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: version.estimate.survey.id },
      },
      tx
    );
  });
}

export async function reviewCostVersion(
  actor: AuthenticatedActor,
  versionId: string,
  decision: "APPROVED" | "REJECTED",
  reason: string | undefined,
  meta: RequestMetadata
) {
  assertPermission(actor, "cost:approve");
  const version = await getAuthorizedCostVersion(actor, versionId, "view");

  if (version.status !== "SUBMITTED" && version.status !== "DRAFT") {
    throw new DomainConflictError(
      `Cannot review cost version with status ${version.status}.`
    );
  }

  await prisma.$transaction(async (tx) => {
    const totals = await recomputeAndPersistVersionTotals(tx, version.id);

    if (decision === "APPROVED") {
      await tx.costEstimateVersion.updateMany({
        where: {
          estimateId: version.estimateId,
          status: "APPROVED",
          id: { not: version.id },
        },
        data: { status: "SUPERSEDED" },
      });

      await tx.costEstimate.update({
        where: { id: version.estimateId },
        data: { activeVersionId: version.id },
      });
    }

    await tx.costEstimateVersion.update({
      where: { id: version.id },
      data: {
        status: decision,
        approvedById: actor.userId,
        approvedAt: new Date(),
        rejectionReason: decision === "REJECTED" ? reason ?? "Rejected" : null,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: decision === "APPROVED" ? "COST_VERSION_APPROVED" : "COST_VERSION_REJECTED",
        entityType: "CostEstimateVersion",
        entityId: version.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: version.estimate.survey.id,
          grandTotal: totals.grandTotalAmount.toString(),
          reason: reason ?? null,
        },
      },
      tx
    );
  });
}

export async function compareCostVersions(
  actor: AuthenticatedActor,
  versionAId: string,
  versionBId: string
) {
  const [vA, vB] = await Promise.all([
    getAuthorizedCostVersion(actor, versionAId, "view"),
    getAuthorizedCostVersion(actor, versionBId, "view"),
  ]);

  const catTotalsA = new Map<string, { name: string; total: Prisma.Decimal }>();
  for (const li of vA.lineItems) {
    const prev = catTotalsA.get(li.categoryId);
    catTotalsA.set(li.categoryId, {
      name: li.category.name,
      total: (prev?.total ?? new Prisma.Decimal(0)).plus(li.lineTotal),
    });
  }

  const catTotalsB = new Map<string, { name: string; total: Prisma.Decimal }>();
  for (const li of vB.lineItems) {
    const prev = catTotalsB.get(li.categoryId);
    catTotalsB.set(li.categoryId, {
      name: li.category.name,
      total: (prev?.total ?? new Prisma.Decimal(0)).plus(li.lineTotal),
    });
  }

  const allCategoryIds = new Set([...catTotalsA.keys(), ...catTotalsB.keys()]);
  const categories = Array.from(allCategoryIds).map((catId) => {
    const a = catTotalsA.get(catId);
    const b = catTotalsB.get(catId);
    const amountA = a?.total ?? new Prisma.Decimal(0);
    const amountB = b?.total ?? new Prisma.Decimal(0);
    return {
      categoryId: catId,
      categoryName: a?.name ?? b?.name ?? "Category",
      amountA: amountA.toFixed(2),
      amountB: amountB.toFixed(2),
      delta: amountB.minus(amountA).toFixed(2),
    };
  });

  return {
    versionA: { id: vA.id, versionNumber: vA.versionNumber, grandTotal: vA.grandTotalAmount.toFixed(2) },
    versionB: { id: vB.id, versionNumber: vB.versionNumber, grandTotal: vB.grandTotalAmount.toFixed(2) },
    grandTotalDelta: vB.grandTotalAmount.minus(vA.grandTotalAmount).toFixed(2),
    categories,
  };
}
