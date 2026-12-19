import {
  ConfidentialEntityType,
  ConfidentialityLevel,
  ObservationType,
  Prisma,
  PriorityLevel,
  SubVenueType,
  SurveyStatus,
  VenueType,
} from "@prisma/client";
import { nextReferenceNumber, prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  buildSurveyScopeWhere,
  canAccessConfidentialRecord,
  getGrantedConfidentialEntityIds,
  hasPermission,
  hasRole,
  isCoordinatorRole,
} from "@/lib/authz/permissions";
import { mergeChecklistResponses } from "@/lib/checklist-merge";
import { recordActivityLog } from "@/lib/audit/logger";
import { DomainConflictError, DomainNotFoundError } from "@/lib/actions/result";
import type { RequestMetadata } from "@/modules/users/service";
import {
  computeSubVenueTotals,
  type SubVenueResponsesMap,
  type VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";

export async function assertCanAccessSurvey(
  actor: AuthenticatedActor,
  surveyId: string,
  action: "view" | "edit" = "view"
) {
  assertPermission(actor, action === "edit" ? "survey:edit" : "survey:view");

  const survey = await prisma.survey.findFirst({
    where: { id: surveyId, deletedAt: null },
    include: {
      assignments: { select: { userId: true } },
    },
  });

  if (!survey) {
    throw new AuthorizationError("Survey not found.", "NOT_FOUND");
  }

  const assignedIds = survey.assignments.map((a) => a.userId);
  const isOwnerOrAssigned =
    survey.ownerId === actor.userId ||
    survey.createdById === actor.userId ||
    assignedIds.includes(actor.userId);

  const isGlobalRole =
    isCoordinatorRole(actor) ||
    (action === "view" && hasRole(actor, "MANAGEMENT_VIEWER"));

  if (!isGlobalRole && !isOwnerOrAssigned && !(action === "view" && survey.confidentiality === "GENERAL")) {
    throw new AuthorizationError("Survey not found.", "NOT_FOUND");
  }

  const allowedConf = await canAccessConfidentialRecord({
    actor,
    entityType: "SURVEY",
    entityId: survey.id,
    confidentiality: survey.confidentiality,
    ownerOrCreatorIds: [survey.ownerId, survey.createdById],
    requiredAction: action,
  });

  if (!allowedConf) {
    throw new AuthorizationError("Survey not found.", "NOT_FOUND");
  }

  return survey;
}

export async function listSurveys(
  actor: AuthenticatedActor,
  filters: {
    status?: SurveyStatus;
    priority?: PriorityLevel;
    search?: string;
  } = {}
) {
  assertPermission(actor, "survey:view");

  const grantedIds = await getGrantedConfidentialEntityIds(actor, "SURVEY");
  const scopeWhere = buildSurveyScopeWhere(actor, grantedIds);

  const search = filters.search?.trim();

  return prisma.survey.findMany({
    where: {
      AND: [
        scopeWhere,
        filters.status ? { status: filters.status } : {},
        filters.priority ? { priority: filters.priority } : {},
        search
          ? {
              OR: [
                { referenceNo: { contains: search, mode: "insensitive" } },
                { title: { contains: search, mode: "insensitive" } },
                { locationName: { contains: search, mode: "insensitive" } },
                { city: { contains: search, mode: "insensitive" } },
                { country: { contains: search, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ updatedAt: "desc" }],
    select: {
      id: true,
      referenceNo: true,
      title: true,
      locationName: true,
      city: true,
      country: true,
      venueType: true,
      seatingCapacity: true,
      parkingCapacity: true,
      distanceFromAirportKm: true,
      surveyDate: true,
      status: true,
      priority: true,
      confidentiality: true,
      owner: { select: { id: true, fullName: true, loginId: true } },
      createdBy: { select: { fullName: true } },
      updatedBy: { select: { fullName: true } },
      updatedAt: true,
      costEstimates: {
        where: { deletedAt: null },
        take: 1,
        orderBy: { updatedAt: "desc" },
        select: {
          currency: true,
          versions: {
            orderBy: { versionNumber: "desc" },
            take: 1,
            select: { grandTotalAmount: true, status: true },
          },
        },
      },
      negotiationThreads: {
        where: { deletedAt: null },
        take: 1,
        orderBy: { updatedAt: "desc" },
        select: { currentStage: true },
      },
      subVenues: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          name: true,
          subVenueType: true,
          isSelectedForEvent: true,
          seatingCapacity: true,
          totalEstimatedCostInr: true,
          inspectedBy: { select: { fullName: true } },
          updatedAt: true,
        },
      },
      _count: {
        select: {
          assignments: true,
          checklistResponses: true,
          observations: { where: { deletedAt: null } },
          tasks: { where: { archivedAt: null } },
        },
      },
    },
  });
}

export async function getSurveyProfile(
  actor: AuthenticatedActor,
  surveyId: string
) {
  await assertCanAccessSurvey(actor, surveyId, "view");

  const survey = await prisma.survey.findFirst({
    where: { id: surveyId, deletedAt: null },
    include: {
      owner: { select: { id: true, loginId: true, fullName: true, email: true } },
      createdBy: { select: { id: true, loginId: true, fullName: true } },
      updatedBy: { select: { id: true, loginId: true, fullName: true } },
      assignments: {
        include: {
          user: {
            select: { id: true, loginId: true, fullName: true, jobTitle: true, department: true },
          },
        },
      },
      subVenues: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          inspectedBy: { select: { id: true, fullName: true, loginId: true } },
        },
      },
      checklistResponses: {
        orderBy: [{ categorySnapshot: "asc" }, { createdAt: "asc" }],
        include: {
          completedBy: { select: { id: true, fullName: true, loginId: true } },
        },
      },
      observations: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, fullName: true, loginId: true } } },
      },
      researchFindings: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: { author: { select: { id: true, fullName: true, loginId: true } } },
      },
      attachments: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: { uploadedBy: { select: { id: true, fullName: true, loginId: true } } },
      },
      costEstimates: {
        where: { deletedAt: null },
        orderBy: { updatedAt: "desc" },
        include: {
          versions: {
            orderBy: { versionNumber: "desc" },
            include: {
              lineItems: {
                include: { category: true },
                orderBy: [{ category: { sortOrder: "asc" } }, { createdAt: "asc" }],
              },
            },
          },
        },
      },
      negotiationThreads: {
        where: { deletedAt: null },
        orderBy: { updatedAt: "desc" },
      },
      tasks: {
        where: { archivedAt: null },
        orderBy: { dueDate: "asc" },
        include: {
          assignments: {
            include: { user: { select: { id: true, fullName: true } } },
          },
        },
      },
      milestones: {
        where: { deletedAt: null },
        orderBy: { dueDate: "asc" },
        include: { assignedTo: { select: { id: true, fullName: true } } },
      },
    },
  });

  if (!survey) {
    throw new AuthorizationError("Survey not found.", "NOT_FOUND");
  }

  // Filter confidential child items so unauthorized users never receive restricted notes/files/costs/tasks
  const visibleObservations = [];
  for (const obs of survey.observations) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "OBSERVATION",
      entityId: obs.id,
      confidentiality: obs.confidentiality,
      ownerOrCreatorIds: [obs.authorId],
    });
    if (ok) visibleObservations.push(obs);
  }

  const visibleFindings = [];
  for (const finding of survey.researchFindings) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "RESEARCH_FINDING",
      entityId: finding.id,
      confidentiality: finding.confidentiality,
      ownerOrCreatorIds: [finding.authorId],
    });
    if (ok) visibleFindings.push(finding);
  }

  const visibleAttachments = [];
  for (const att of survey.attachments) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "ATTACHMENT",
      entityId: att.id,
      confidentiality: att.confidentiality,
      ownerOrCreatorIds: [att.uploadedById],
    });
    if (ok) visibleAttachments.push(att);
  }

  const visibleCostEstimates = [];
  for (const est of survey.costEstimates) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "COST_ESTIMATE",
      entityId: est.id,
      confidentiality: est.confidentiality,
      ownerOrCreatorIds: [est.createdById],
    });
    if (ok) visibleCostEstimates.push(est);
  }

  const visibleThreads = [];
  for (const thread of survey.negotiationThreads) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "NEGOTIATION_THREAD",
      entityId: thread.id,
      confidentiality: thread.confidentiality,
      ownerOrCreatorIds: [thread.createdById],
    });
    if (ok) visibleThreads.push(thread);
  }

  const visibleTasks = [];
  for (const task of survey.tasks) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "TASK",
      entityId: task.id,
      confidentiality: task.confidentiality,
      ownerOrCreatorIds: [task.createdById, ...task.assignments.map((a) => a.userId)],
    });
    if (ok) visibleTasks.push(task);
  }

  const [grants, activityHistory] = await Promise.all([
    prisma.confidentialAccessGrant.findMany({
      where: { entityType: "SURVEY", entityId: survey.id, revokedAt: null },
      include: {
        granteeUser: { select: { id: true, fullName: true, loginId: true } },
        granteeRole: { select: { id: true, code: true, name: true } },
      },
    }),
    prisma.activityLog.findMany({
      where: {
        OR: [
          { entityType: "Survey", entityId: survey.id },
          { metadata: { path: ["surveyId"], equals: survey.id } },
        ],
      },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { user: { select: { fullName: true, loginId: true } } },
    }),
  ]);

  if (
    survey.confidentiality === "CONFIDENTIAL" ||
    survey.confidentiality === "HIGHLY_CONFIDENTIAL"
  ) {
    await recordActivityLog({
      userId: actor.userId,
      action: "CONFIDENTIAL_RECORD_ACCESSED",
      entityType: "Survey",
      entityId: survey.id,
      metadata: { referenceNo: survey.referenceNo, confidentiality: survey.confidentiality },
    });
  }

  return {
    ...survey,
    observations: visibleObservations,
    researchFindings: visibleFindings,
    attachments: visibleAttachments,
    costEstimates: visibleCostEstimates,
    negotiationThreads: visibleThreads,
    tasks: visibleTasks,
    confidentialGrants: grants,
    activityHistory,
  };
}

export async function createSurvey(
  actor: AuthenticatedActor,
  input: {
    title: string;
    locationName: string;
    address: string;
    city: string;
    state?: string;
    country: string;
    latitude?: number | null;
    longitude?: number | null;
    venueType?: VenueType;
    seatingCapacity?: number | null;
    parkingCapacity?: number | null;
    distanceFromAirportKm?: number | null;
    surveyDate: Date;
    ownerId?: string;
    priority: PriorityLevel;
    confidentiality: ConfidentialityLevel;
    description?: string;
    assignedMemberIds: string[];
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "survey:create");

  const ownerId = input.ownerId ?? actor.userId;

  return prisma.$transaction(async (tx) => {
    const referenceNo = await nextReferenceNumber(tx, "SRV");

    const survey = await tx.survey.create({
      data: {
        referenceNo,
        title: input.title,
        locationName: input.locationName,
        address: input.address,
        city: input.city,
        state: input.state || null,
        country: input.country,
        latitude: input.latitude != null ? new Prisma.Decimal(input.latitude) : null,
        longitude: input.longitude != null ? new Prisma.Decimal(input.longitude) : null,
        venueType: input.venueType ?? "INDOOR",
        seatingCapacity: input.seatingCapacity ?? null,
        parkingCapacity: input.parkingCapacity ?? null,
        distanceFromAirportKm:
          input.distanceFromAirportKm != null
            ? new Prisma.Decimal(input.distanceFromAirportKm)
            : null,
        surveyDate: input.surveyDate,
        ownerId,
        status: "DRAFT",
        priority: input.priority,
        confidentiality: input.confidentiality,
        description: input.description || null,
        createdById: actor.userId,
        updatedById: actor.userId,
      },
      select: { id: true, referenceNo: true },
    });

    const uniqueMembers = Array.from(new Set([ownerId, ...input.assignedMemberIds]));
    await tx.surveyAssignment.createMany({
      data: uniqueMembers.map((userId) => ({
        surveyId: survey.id,
        userId,
        assignmentRole: userId === ownerId ? "OWNER" : "MEMBER",
        assignedById: actor.userId,
      })),
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SURVEY_CREATED",
        entityType: "Survey",
        entityId: survey.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: {
          referenceNo: survey.referenceNo,
          title: input.title,
          confidentiality: input.confidentiality,
        },
      },
      tx
    );

    return survey;
  });
}

export async function updateSurvey(
  actor: AuthenticatedActor,
  input: {
    surveyId: string;
    title: string;
    locationName: string;
    address: string;
    city: string;
    state?: string;
    country: string;
    latitude?: number | null;
    longitude?: number | null;
    venueType?: VenueType;
    seatingCapacity?: number | null;
    parkingCapacity?: number | null;
    distanceFromAirportKm?: number | null;
    surveyDate: Date;
    ownerId: string;
    status: SurveyStatus;
    priority: PriorityLevel;
    confidentiality: ConfidentialityLevel;
    description?: string;
    overallEvaluation?: string;
  },
  meta: RequestMetadata
) {
  const existing = await assertCanAccessSurvey(actor, input.surveyId, "edit");

  if (input.status === "APPROVED" && existing.status !== "APPROVED") {
    assertPermission(actor, "survey:approve");
  }

  // Enforce mandatory checklist completion before moving to review/approval/completed
  if (
    input.status === "UNDER_REVIEW" ||
    input.status === "APPROVED" ||
    input.status === "COMPLETED"
  ) {
    const pendingMandatory = await prisma.surveyChecklistResponse.count({
      where: {
        surveyId: existing.id,
        isMandatorySnapshot: true,
        status: "PENDING",
      },
    });
    if (pendingMandatory > 0) {
      throw new DomainConflictError(
        `Cannot transition status to ${input.status}: ${pendingMandatory} mandatory inspection checklist item(s) remain pending.`
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.survey.update({
      where: { id: existing.id },
      data: {
        title: input.title,
        locationName: input.locationName,
        address: input.address,
        city: input.city,
        state: input.state || null,
        country: input.country,
        latitude: input.latitude != null ? new Prisma.Decimal(input.latitude) : null,
        longitude: input.longitude != null ? new Prisma.Decimal(input.longitude) : null,
        venueType: input.venueType ?? "INDOOR",
        seatingCapacity: input.seatingCapacity ?? null,
        parkingCapacity: input.parkingCapacity ?? null,
        distanceFromAirportKm:
          input.distanceFromAirportKm != null
            ? new Prisma.Decimal(input.distanceFromAirportKm)
            : null,
        surveyDate: input.surveyDate,
        ownerId: input.ownerId,
        status: input.status,
        priority: input.priority,
        confidentiality: input.confidentiality,
        description: input.description || null,
        overallEvaluation: input.overallEvaluation || null,
        updatedById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SURVEY_UPDATED",
        entityType: "Survey",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        previousValue: {
          status: existing.status,
          priority: existing.priority,
          confidentiality: existing.confidentiality,
        },
        newValue: {
          status: input.status,
          priority: input.priority,
          confidentiality: input.confidentiality,
        },
      },
      tx
    );
  });
}

export async function assignSurveyMembers(
  actor: AuthenticatedActor,
  surveyId: string,
  userIds: string[],
  meta: RequestMetadata
) {
  assertPermission(actor, "survey:assign");
  await assertCanAccessSurvey(actor, surveyId, "view");

  await prisma.$transaction(async (tx) => {
    await tx.surveyAssignment.deleteMany({ where: { surveyId } });
    if (userIds.length > 0) {
      await tx.surveyAssignment.createMany({
        data: Array.from(new Set(userIds)).map((userId) => ({
          surveyId,
          userId,
          assignmentRole: "MEMBER",
          assignedById: actor.userId,
        })),
      });
    }

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SURVEY_ASSIGNMENTS_UPDATED",
        entityType: "Survey",
        entityId: surveyId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        newValue: { userIds },
      },
      tx
    );
  });
}

export async function addSurveyObservation(
  actor: AuthenticatedActor,
  input: {
    surveyId: string;
    type: ObservationType;
    title: string;
    content: string;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "observation:create");
  await assertCanAccessSurvey(actor, input.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    const obs = await tx.surveyObservation.create({
      data: {
        surveyId: input.surveyId,
        type: input.type,
        title: input.title,
        content: input.content,
        confidentiality: input.confidentiality,
        authorId: actor.userId,
        updatedById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "OBSERVATION_ADDED",
        entityType: "SurveyObservation",
        entityId: obs.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: input.surveyId, type: input.type, confidentiality: input.confidentiality },
      },
      tx
    );

    return obs;
  });
}

export async function addResearchFinding(
  actor: AuthenticatedActor,
  input: {
    surveyId: string;
    title: string;
    description: string;
    source?: string;
    referenceUrl?: string;
    category: string;
    confidentiality: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "research:create");
  await assertCanAccessSurvey(actor, input.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    const finding = await tx.researchFinding.create({
      data: {
        surveyId: input.surveyId,
        title: input.title,
        description: input.description,
        source: input.source || null,
        referenceUrl: input.referenceUrl || null,
        category: input.category,
        confidentiality: input.confidentiality,
        authorId: actor.userId,
        updatedById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "RESEARCH_FINDING_ADDED",
        entityType: "ResearchFinding",
        entityId: finding.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId: input.surveyId, category: input.category, confidentiality: input.confidentiality },
      },
      tx
    );

    return finding;
  });
}

export async function grantConfidentialAccess(
  actor: AuthenticatedActor,
  input: {
    entityType: ConfidentialEntityType;
    entityId: string;
    granteeUserId?: string | null;
    granteeRoleId?: string | null;
    canView: boolean;
    canEdit: boolean;
    canExport: boolean;
    expiresAt?: Date | null;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "confidential:manage_grants");

  if (input.entityType === "SURVEY") {
    await assertCanAccessSurvey(actor, input.entityId, "view");
  }

  return prisma.$transaction(async (tx) => {
    const grant = await tx.confidentialAccessGrant.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        granteeUserId: input.granteeUserId ?? null,
        granteeRoleId: input.granteeRoleId ?? null,
        canView: input.canView,
        canEdit: input.canEdit,
        canExport: input.canExport,
        grantedById: actor.userId,
        expiresAt: input.expiresAt ?? null,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "CONFIDENTIAL_ACCESS_GRANTED",
        entityType: "ConfidentialAccessGrant",
        entityId: grant.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: input.entityType === "SURVEY" ? input.entityId : undefined,
        },
        newValue: {
          targetEntityType: input.entityType,
          targetEntityId: input.entityId,
          granteeUserId: input.granteeUserId,
          granteeRoleId: input.granteeRoleId,
          canView: input.canView,
          canEdit: input.canEdit,
          canExport: input.canExport,
        },
      },
      tx
    );

    return grant;
  });
}

export async function revokeConfidentialAccess(
  actor: AuthenticatedActor,
  grantId: string,
  meta: RequestMetadata
) {
  assertPermission(actor, "confidential:manage_grants");

  const grant = await prisma.confidentialAccessGrant.findFirst({
    where: { id: grantId, revokedAt: null },
  });
  if (!grant) {
    throw new DomainNotFoundError("Confidential access grant not found.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.confidentialAccessGrant.update({
      where: { id: grant.id },
      data: { revokedAt: new Date() },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "CONFIDENTIAL_ACCESS_REVOKED",
        entityType: "ConfidentialAccessGrant",
        entityId: grant.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: grant.entityType === "SURVEY" ? grant.entityId : undefined,
          targetEntityType: grant.entityType,
          targetEntityId: grant.entityId,
        },
      },
      tx
    );
  });
}

function assertCanPerformFieldInspection(actor: AuthenticatedActor) {
  if (
    !hasPermission(actor, "checklist_response:edit") &&
    !hasPermission(actor, "survey:edit")
  ) {
    throw new AuthorizationError(
      "You do not have permission to edit venue inspection checklists.",
      "FORBIDDEN"
    );
  }
}

async function syncSurveyAggregatesFromSelectedSubVenues(
  tx: Prisma.TransactionClient,
  surveyId: string
) {
  const activeSubs = await tx.venueSubInspection.findMany({
    where: { surveyId, deletedAt: null },
    select: {
      subVenueType: true,
      isSelectedForEvent: true,
      seatingCapacity: true,
      parkingCapacity: true,
    },
  });

  if (activeSubs.length === 0) return;

  const selected = activeSubs.filter((s) => s.isSelectedForEvent);
  const pool = selected.length > 0 ? selected : activeSubs;

  const totalSeating = pool.reduce((sum, s) => sum + (s.seatingCapacity ?? 0), 0);
  const totalParking = pool.reduce((sum, s) => sum + (s.parkingCapacity ?? 0), 0);
  const hasIndoor = pool.some(
    (s) => s.subVenueType === "INDOOR_HALL" || s.subVenueType === "EXHIBITION_HALL"
  );
  const hasOutdoor = pool.some((s) => s.subVenueType === "OUTDOOR");
  const derivedVenueType: VenueType =
    hasIndoor && hasOutdoor ? "HYBRID" : hasOutdoor ? "OUTDOOR" : "INDOOR";

  await tx.survey.update({
    where: { id: surveyId },
    data: {
      venueType: derivedVenueType,
      ...(totalSeating > 0 ? { seatingCapacity: totalSeating } : {}),
      ...(totalParking > 0 ? { parkingCapacity: totalParking } : {}),
    },
  });
}

export async function saveVenueInspectionDetails(
  actor: AuthenticatedActor,
  input: VenueGeneralDetails & { surveyId: string },
  meta: RequestMetadata
) {
  assertCanPerformFieldInspection(actor);
  await assertCanAccessSurvey(actor, input.surveyId, "view");

  const { surveyId, ...details } = input;

  await prisma.$transaction(async (tx) => {
    await tx.survey.update({
      where: { id: surveyId },
      data: {
        inspectionDetails: details as Prisma.InputJsonValue,
        updatedById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "VENUE_INSPECTION_DETAILS_UPDATED",
        entityType: "Survey",
        entityId: surveyId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { surveyId },
      },
      tx
    );
  });
}

export async function createSubVenueInspection(
  actor: AuthenticatedActor,
  input: {
    surveyId: string;
    name: string;
    subVenueType: SubVenueType;
  },
  meta: RequestMetadata
) {
  assertCanPerformFieldInspection(actor);
  await assertCanAccessSurvey(actor, input.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    const count = await tx.venueSubInspection.count({
      where: { surveyId: input.surveyId, deletedAt: null },
    });

    const created = await tx.venueSubInspection.create({
      data: {
        surveyId: input.surveyId,
        name: input.name,
        subVenueType: input.subVenueType,
        sortOrder: count,
        isSelectedForEvent: true,
        responses: {},
        inspectedById: actor.userId,
        inspectedAt: new Date(),
      },
    });

    await syncSurveyAggregatesFromSelectedSubVenues(tx, input.surveyId);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SUB_VENUE_CREATED",
        entityType: "VenueSubInspection",
        entityId: created.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: input.surveyId,
          subVenueName: created.name,
          subVenueType: created.subVenueType,
        },
      },
      tx
    );

    return created;
  });
}

export async function saveSubVenueInspection(
  actor: AuthenticatedActor,
  input: {
    subVenueId: string;
    name: string;
    subVenueType: SubVenueType;
    isSelectedForEvent: boolean;
    responses: SubVenueResponsesMap;
    changedKeys?: string[];
  },
  meta: RequestMetadata
) {
  assertCanPerformFieldInspection(actor);

  const existing = await prisma.venueSubInspection.findFirst({
    where: { id: input.subVenueId, deletedAt: null },
  });

  if (!existing) {
    throw new DomainNotFoundError("Sub-venue checklist not found.");
  }

  await assertCanAccessSurvey(actor, existing.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    // Read latest responses inside the transaction and merge field-by-field so concurrent edits
    // by different team members on different sections never overwrite each other.
    const latest = await tx.venueSubInspection.findUnique({
      where: { id: existing.id },
      select: { responses: true },
    });
    const mergedResponses = mergeChecklistResponses(
      latest?.responses ?? existing.responses,
      input.responses,
      input.changedKeys
    );
    const totals = computeSubVenueTotals(input.subVenueType, mergedResponses);

    const updated = await tx.venueSubInspection.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        subVenueType: input.subVenueType,
        isSelectedForEvent: input.isSelectedForEvent,
        usableAreaSqFt:
          totals.usableAreaSqFt > 0 ? new Prisma.Decimal(totals.usableAreaSqFt) : null,
        seatingCapacity: totals.seatingCapacity > 0 ? totals.seatingCapacity : null,
        parkingCapacity: totals.parkingCars > 0 ? totals.parkingCars : null,
        quotedRentalInr: new Prisma.Decimal(totals.quotedRentalInr),
        additionalCostInr: new Prisma.Decimal(totals.additionalCostInr),
        totalEstimatedCostInr: new Prisma.Decimal(totals.totalEstimatedCostInr),
        responses: mergedResponses as Prisma.InputJsonValue,
        inspectedById: actor.userId,
        inspectedAt: new Date(),
      },
    });

    await syncSurveyAggregatesFromSelectedSubVenues(tx, existing.surveyId);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SUB_VENUE_INSPECTION_SAVED",
        entityType: "VenueSubInspection",
        entityId: updated.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: existing.surveyId,
          subVenueName: updated.name,
          subVenueType: updated.subVenueType,
          seatingCapacity: totals.seatingCapacity,
          totalEstimatedCostInr: totals.totalEstimatedCostInr,
        },
      },
      tx
    );

    return {
      id: updated.id,
      surveyId: existing.surveyId,
      totalEstimatedCostInr: totals.totalEstimatedCostInr,
    };
  });
}

export async function toggleSubVenueSelection(
  actor: AuthenticatedActor,
  input: { subVenueId: string; isSelectedForEvent: boolean },
  meta: RequestMetadata
) {
  assertCanPerformFieldInspection(actor);

  const existing = await prisma.venueSubInspection.findFirst({
    where: { id: input.subVenueId, deletedAt: null },
  });
  if (!existing) {
    throw new DomainNotFoundError("Sub-venue checklist not found.");
  }

  await assertCanAccessSurvey(actor, existing.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    await tx.venueSubInspection.update({
      where: { id: existing.id },
      data: { isSelectedForEvent: input.isSelectedForEvent },
    });

    await syncSurveyAggregatesFromSelectedSubVenues(tx, existing.surveyId);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SUB_VENUE_SELECTION_TOGGLED",
        entityType: "VenueSubInspection",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: existing.surveyId,
          subVenueName: existing.name,
          isSelectedForEvent: input.isSelectedForEvent,
        },
      },
      tx
    );

    return { surveyId: existing.surveyId };
  });
}

export async function deleteSubVenueInspection(
  actor: AuthenticatedActor,
  subVenueId: string,
  meta: RequestMetadata
) {
  assertCanPerformFieldInspection(actor);

  const existing = await prisma.venueSubInspection.findFirst({
    where: { id: subVenueId, deletedAt: null },
  });
  if (!existing) {
    throw new DomainNotFoundError("Sub-venue checklist not found.");
  }

  await assertCanAccessSurvey(actor, existing.surveyId, "view");

  return prisma.$transaction(async (tx) => {
    await tx.venueSubInspection.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    await syncSurveyAggregatesFromSelectedSubVenues(tx, existing.surveyId);

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SUB_VENUE_DELETED",
        entityType: "VenueSubInspection",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          surveyId: existing.surveyId,
          subVenueName: existing.name,
        },
      },
      tx
    );

    return { surveyId: existing.surveyId };
  });
}

export function canActorDeleteSurvey(
  actor: AuthenticatedActor,
  survey: { ownerId: string; createdById?: string }
): boolean {
  if (
    hasPermission(actor, "survey:delete") ||
    hasRole(actor, "SUPER_ADMIN") ||
    hasRole(actor, "ADMIN") ||
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA")
  ) {
    return true;
  }

  const isOwnerOrCreator =
    survey.ownerId === actor.userId ||
    (Boolean(survey.createdById) && survey.createdById === actor.userId);

  return (
    isOwnerOrCreator &&
    (hasPermission(actor, "survey:create") || hasPermission(actor, "survey:edit"))
  );
}

export async function deleteSurvey(
  actor: AuthenticatedActor,
  surveyId: string,
  meta: RequestMetadata
) {
  const existing = await assertCanAccessSurvey(actor, surveyId, "view");

  if (!canActorDeleteSurvey(actor, existing)) {
    throw new AuthorizationError(
      "You do not have permission to delete this venue profile.",
      "FORBIDDEN"
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.survey.update({
      where: { id: existing.id },
      data: {
        deletedAt: new Date(),
        updatedById: actor.userId,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "SURVEY_DELETED",
        entityType: "Survey",
        entityId: existing.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          referenceNo: existing.referenceNo,
          title: existing.title,
        },
      },
      tx
    );
  });
}
