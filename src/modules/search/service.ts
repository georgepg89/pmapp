import { ConfidentialityLevel } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  buildSurveyScopeWhere,
  buildTaskScopeWhere,
  canAccessConfidentialRecord,
  getGrantedConfidentialEntityIds,
  hasPermission,
} from "@/lib/authz/permissions";

export interface GlobalSearchResults {
  surveys: Array<{
    id: string;
    referenceNo: string;
    title: string;
    locationName: string;
    status: string;
    confidentiality: ConfidentialityLevel;
  }>;
  tasks: Array<{
    id: string;
    referenceNo: string;
    title: string;
    status: string;
    confidentiality: ConfidentialityLevel;
  }>;
  negotiations: Array<{
    id: string;
    threadTitle: string;
    subject: string;
    stage: string;
    confidentiality: ConfidentialityLevel;
  }>;
  costs: Array<{
    id: string;
    title: string;
    currency: string;
    surveyRef: string;
    confidentiality: ConfidentialityLevel;
  }>;
  findings: Array<{
    id: string;
    surveyId: string;
    title: string;
    category: string;
    confidentiality: ConfidentialityLevel;
  }>;
  teamMembers: Array<{
    id: string;
    loginId: string;
    fullName: string;
    department: string | null;
  }>;
}

/**
 * Executes permission-aware global search.
 * Never returns confidential records to unauthorized users.
 */
export async function executeGlobalSearch(
  actor: AuthenticatedActor,
  params: {
    query: string;
    confidentiality?: ConfidentialityLevel;
    limit?: number;
  }
): Promise<GlobalSearchResults> {
  const q = params.query.trim();
  const limit = Math.min(params.limit ?? 15, 30);

  if (!q) {
    return {
      surveys: [],
      tasks: [],
      negotiations: [],
      costs: [],
      findings: [],
      teamMembers: [],
    };
  }

  const confFilter = params.confidentiality
    ? { confidentiality: params.confidentiality }
    : {};

  // 1. Surveys
  let surveys: GlobalSearchResults["surveys"] = [];
  if (hasPermission(actor, "survey:view")) {
    const grantedIds = await getGrantedConfidentialEntityIds(actor, "SURVEY");
    const scope = buildSurveyScopeWhere(actor, grantedIds);
    surveys = await prisma.survey.findMany({
      where: {
        AND: [
          scope,
          confFilter,
          {
            OR: [
              { referenceNo: { contains: q, mode: "insensitive" } },
              { title: { contains: q, mode: "insensitive" } },
              { locationName: { contains: q, mode: "insensitive" } },
              { city: { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      },
      take: limit,
      select: {
        id: true,
        referenceNo: true,
        title: true,
        locationName: true,
        status: true,
        confidentiality: true,
      },
    });
  }

  // 2. Tasks
  let tasks: GlobalSearchResults["tasks"] = [];
  if (hasPermission(actor, "task:view")) {
    const grantedTaskIds = await getGrantedConfidentialEntityIds(actor, "TASK");
    const scope = buildTaskScopeWhere(actor, grantedTaskIds);
    tasks = await prisma.task.findMany({
      where: {
        AND: [
          scope,
          confFilter,
          {
            OR: [
              { referenceNo: { contains: q, mode: "insensitive" } },
              { title: { contains: q, mode: "insensitive" } },
            ],
          },
        ],
      },
      take: limit,
      select: {
        id: true,
        referenceNo: true,
        title: true,
        status: true,
        confidentiality: true,
      },
    });
  }

  // 3. Negotiations (strict per-record ACL verification)
  const negotiations: GlobalSearchResults["negotiations"] = [];
  if (hasPermission(actor, "negotiation:view")) {
    const rawEntries = await prisma.negotiationEntry.findMany({
      where: {
        ...confFilter,
        thread: { deletedAt: null },
        OR: [
          { subject: { contains: q, mode: "insensitive" } },
          { thread: { title: { contains: q, mode: "insensitive" } } },
        ],
      },
      take: limit * 2,
      include: {
        thread: {
          select: {
            id: true,
            title: true,
            createdById: true,
            confidentiality: true,
          },
        },
      },
    });

    for (const entry of rawEntries) {
      if (negotiations.length >= limit) break;
      const okThread = await canAccessConfidentialRecord({
        actor,
        entityType: "NEGOTIATION_THREAD",
        entityId: entry.thread.id,
        confidentiality: entry.thread.confidentiality,
        ownerOrCreatorIds: [entry.thread.createdById],
      });
      const okEntry = await canAccessConfidentialRecord({
        actor,
        entityType: "NEGOTIATION_ENTRY",
        entityId: entry.id,
        confidentiality: entry.confidentiality,
        ownerOrCreatorIds: [entry.createdById],
      });
      if (okThread && okEntry) {
        negotiations.push({
          id: entry.id,
          threadTitle: entry.thread.title,
          subject: entry.subject,
          stage: entry.stage,
          confidentiality: entry.confidentiality,
        });
      }
    }
  }

  // 4. Cost Estimates
  const costs: GlobalSearchResults["costs"] = [];
  if (hasPermission(actor, "cost:view")) {
    const rawCosts = await prisma.costEstimate.findMany({
      where: {
        deletedAt: null,
        ...confFilter,
        title: { contains: q, mode: "insensitive" },
      },
      take: limit * 2,
      include: {
        survey: {
          select: {
            id: true,
            referenceNo: true,
            ownerId: true,
            createdById: true,
            confidentiality: true,
          },
        },
      },
    });

    for (const c of rawCosts) {
      if (costs.length >= limit) break;
      const okCost = await canAccessConfidentialRecord({
        actor,
        entityType: "COST_ESTIMATE",
        entityId: c.id,
        confidentiality: c.confidentiality,
        ownerOrCreatorIds: [c.createdById],
      });
      const okSurvey = await canAccessConfidentialRecord({
        actor,
        entityType: "SURVEY",
        entityId: c.survey.id,
        confidentiality: c.survey.confidentiality,
        ownerOrCreatorIds: [c.survey.ownerId, c.survey.createdById],
      });
      if (okCost && okSurvey) {
        costs.push({
          id: c.id,
          title: c.title,
          currency: c.currency,
          surveyRef: c.survey.referenceNo,
          confidentiality: c.confidentiality,
        });
      }
    }
  }

  // 5. Research Findings
  const findings: GlobalSearchResults["findings"] = [];
  if (hasPermission(actor, "research:view")) {
    const rawFindings = await prisma.researchFinding.findMany({
      where: {
        deletedAt: null,
        ...confFilter,
        OR: [
          { title: { contains: q, mode: "insensitive" } },
          { category: { contains: q, mode: "insensitive" } },
        ],
      },
      take: limit * 2,
      include: {
        survey: {
          select: { id: true, ownerId: true, createdById: true, confidentiality: true },
        },
      },
    });

    for (const f of rawFindings) {
      if (findings.length >= limit) break;
      const okFinding = await canAccessConfidentialRecord({
        actor,
        entityType: "RESEARCH_FINDING",
        entityId: f.id,
        confidentiality: f.confidentiality,
        ownerOrCreatorIds: [f.authorId],
      });
      const okSurvey = await canAccessConfidentialRecord({
        actor,
        entityType: "SURVEY",
        entityId: f.survey.id,
        confidentiality: f.survey.confidentiality,
        ownerOrCreatorIds: [f.survey.ownerId, f.survey.createdById],
      });
      if (okFinding && okSurvey) {
        findings.push({
          id: f.id,
          surveyId: f.surveyId,
          title: f.title,
          category: f.category,
          confidentiality: f.confidentiality,
        });
      }
    }
  }

  // 6. Team Members
  let teamMembers: GlobalSearchResults["teamMembers"] = [];
  if (hasPermission(actor, "users:view") && !params.confidentiality) {
    teamMembers = await prisma.user.findMany({
      where: {
        isActive: true,
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { loginId: { contains: q, mode: "insensitive" } },
          { department: { contains: q, mode: "insensitive" } },
        ],
      },
      take: limit,
      select: {
        id: true,
        loginId: true,
        fullName: true,
        department: true,
      },
    });
  }

  return { surveys, tasks, negotiations, costs, findings, teamMembers };
}
