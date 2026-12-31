import { ConfidentialityLevel, ExportFormat, Prisma } from "@prisma/client";
import { nextReferenceNumber, prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  assertPermission,
  AuthorizationError,
  buildSurveyScopeWhere,
  buildTaskScopeWhere,
  canAccessConfidentialRecord,
  getGrantedConfidentialEntityIds,
} from "@/lib/authz/permissions";
import { recordActivityLog } from "@/lib/audit/logger";
import type { RequestMetadata } from "@/modules/users/service";

export interface WeeklyReportPayload {
  referenceNo: string;
  title: string;
  companyName: string;
  periodStart: string;
  periodEnd: string;
  generatedAt: string;
  preparedBy: string;
  maxConfidentiality: ConfidentialityLevel;
  executiveSummary: {
    totalActiveSurveys: number;
    newSurveysInPeriod: number;
    completedSurveysInPeriod: number;
    awaitingEvaluation: number;
    overallProgressPercent: number;
  };
  surveyEvaluations: Array<{
    referenceNo: string;
    title: string;
    status: string;
    evaluation: string;
    advantages: string[];
    disadvantages: string[];
    risks: string[];
  }>;
  taskSummary: {
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
  };
  costSummary: {
    bySurvey: Array<{
      surveyRef: string;
      estimateTitle: string;
      currency: string;
      status: string;
      grandTotal: string;
    }>;
    byCategory: Array<{
      categoryName: string;
      totalAmount: string;
    }>;
    approvedCount: number;
    pendingApprovalCount: number;
  };
  negotiationSummary: Array<{
    surveyRef: string;
    threadTitle: string;
    stage: string;
    proposedAmount: string | null;
    counterOfferAmount: string | null;
    nextAction: string | null;
    followUpDate: string | null;
  }>;
  upcomingActivities: Array<{
    surveyRef: string;
    title: string;
    dueDate: string;
    status: string;
  }>;
  teamPerformance: Array<{
    memberName: string;
    assigned: number;
    completed: number;
    outstanding: number;
  }>;
  managementAttention: string[];
  venueChecklistCosts?: Array<{
    surveyRef: string;
    venueTitle: string;
    selectedSubVenues: number;
    totalSeating: number;
    grandTotalInr: number;
  }>;
  hotelSummary?: {
    totalHotels: number;
    activeHotels: number;
    totalBlockableRooms: number;
    byStatus: Array<{ status: string; count: number }>;
  };
}

const CONF_RANK: Record<ConfidentialityLevel, number> = {
  GENERAL: 0,
  INTERNAL: 1,
  CONFIDENTIAL: 2,
  HIGHLY_CONFIDENTIAL: 3,
};

function higherConfidentiality(
  a: ConfidentialityLevel,
  b: ConfidentialityLevel
): ConfidentialityLevel {
  return CONF_RANK[b] > CONF_RANK[a] ? b : a;
}

/**
 * Generates and stores a Weekly Management Report strictly scoped to the actor's
 * permissions and confidentiality grants.
 */
export async function generateWeeklyReport(
  actor: AuthenticatedActor,
  params: {
    title?: string;
    periodStart: Date;
    periodEnd: Date;
    isScheduled?: boolean;
    confidentialityCeiling?: ConfidentialityLevel;
  },
  meta: RequestMetadata
) {
  assertPermission(actor, "report:generate");

  const ceiling = params.confidentialityCeiling ?? "HIGHLY_CONFIDENTIAL";
  const now = new Date();
  const [grantedSurveyIds, grantedTaskIds] = await Promise.all([
    getGrantedConfidentialEntityIds(actor, "SURVEY"),
    getGrantedConfidentialEntityIds(actor, "TASK"),
  ]);

  const surveyScope = buildSurveyScopeWhere(actor, grantedSurveyIds);
  const taskScope = buildTaskScopeWhere(actor, grantedTaskIds);

  const [surveys, tasks, milestones, rawHotels] = await Promise.all([
    prisma.survey.findMany({
      where: surveyScope,
      include: {
        subVenues: {
          where: { deletedAt: null },
          select: {
            isSelectedForEvent: true,
            seatingCapacity: true,
            totalEstimatedCostInr: true,
          },
        },
        observations: { where: { deletedAt: null } },
        costEstimates: {
          where: { deletedAt: null },
          include: {
            versions: {
              orderBy: { versionNumber: "desc" },
              take: 1,
              include: {
                lineItems: { include: { category: true } },
              },
            },
          },
        },
        negotiationThreads: {
          where: { deletedAt: null },
          include: {
            entries: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
    }),
    prisma.task.findMany({
      where: taskScope,
      include: {
        assignments: { include: { user: { select: { id: true, fullName: true } } } },
      },
    }),
    prisma.projectMilestone.findMany({
      where: {
        deletedAt: null,
        survey: surveyScope,
        status: { notIn: ["COMPLETED", "CANCELLED"] },
      },
      orderBy: { dueDate: "asc" },
      take: 25,
      include: { survey: { select: { referenceNo: true } } },
    }),
    prisma.hotel.findMany({
      where: { deletedAt: null },
      select: {
        id: true,
        status: true,
        blockedRooms: true,
        confidentiality: true,
        createdById: true,
        inspectionResponses: true,
      },
    }),
  ]);

  let maxConfidentiality: ConfidentialityLevel = "GENERAL";
  const filteredSurveys = surveys.filter(
    (s) => CONF_RANK[s.confidentiality] <= CONF_RANK[ceiling]
  );

  const surveyEvaluations: WeeklyReportPayload["surveyEvaluations"] = [];
  const venueChecklistCosts: NonNullable<WeeklyReportPayload["venueChecklistCosts"]> = [];
  const costBySurvey: WeeklyReportPayload["costSummary"]["bySurvey"] = [];
  const categoryTotals = new Map<string, Prisma.Decimal>();
  let approvedCostCount = 0;
  let pendingCostCount = 0;
  const negotiationSummary: WeeklyReportPayload["negotiationSummary"] = [];
  const managementAttention: string[] = [];

  for (const s of filteredSurveys) {
    maxConfidentiality = higherConfidentiality(maxConfidentiality, s.confidentiality);

    const advantages: string[] = [];
    const disadvantages: string[] = [];
    const risks: string[] = [];

    for (const obs of s.observations) {
      if (CONF_RANK[obs.confidentiality] > CONF_RANK[ceiling]) continue;
      const ok = await canAccessConfidentialRecord({
        actor,
        entityType: "OBSERVATION",
        entityId: obs.id,
        confidentiality: obs.confidentiality,
        ownerOrCreatorIds: [obs.authorId],
        requiredAction: "export",
      });
      if (!ok) continue;

      maxConfidentiality = higherConfidentiality(maxConfidentiality, obs.confidentiality);
      if (obs.type === "ADVANTAGE") advantages.push(obs.title);
      if (obs.type === "DISADVANTAGE") disadvantages.push(obs.title);
      if (obs.type === "RISK") {
        risks.push(obs.title);
        managementAttention.push(`[Risk] ${s.referenceNo}: ${obs.title}`);
      }
    }

    surveyEvaluations.push({
      referenceNo: s.referenceNo,
      title: s.title,
      status: s.status,
      evaluation: s.overallEvaluation ?? "Evaluation in progress",
      advantages,
      disadvantages,
      risks,
    });

    const selectedSubVenues = s.subVenues.filter((sv) => sv.isSelectedForEvent);
    if (selectedSubVenues.length > 0) {
      venueChecklistCosts.push({
        surveyRef: s.referenceNo,
        venueTitle: s.title,
        selectedSubVenues: selectedSubVenues.length,
        totalSeating: selectedSubVenues.reduce((acc, sv) => acc + (sv.seatingCapacity ?? 0), 0),
        grandTotalInr: Math.round(
          selectedSubVenues.reduce((acc, sv) => acc + Number(sv.totalEstimatedCostInr ?? 0), 0)
        ),
      });
    }

    for (const est of s.costEstimates) {
      if (CONF_RANK[est.confidentiality] > CONF_RANK[ceiling]) continue;
      const okEst = await canAccessConfidentialRecord({
        actor,
        entityType: "COST_ESTIMATE",
        entityId: est.id,
        confidentiality: est.confidentiality,
        ownerOrCreatorIds: [est.createdById],
        requiredAction: "export",
      });
      if (!okEst) continue;

      const latest = est.versions[0];
      if (!latest) continue;
      maxConfidentiality = higherConfidentiality(maxConfidentiality, est.confidentiality);

      if (latest.status === "APPROVED") approvedCostCount += 1;
      if (latest.status === "SUBMITTED") {
        pendingCostCount += 1;
        managementAttention.push(
          `[Pending Cost Approval] ${s.referenceNo} - ${est.title} v${latest.versionNumber}`
        );
      }

      costBySurvey.push({
        surveyRef: s.referenceNo,
        estimateTitle: est.title,
        currency: est.currency,
        status: latest.status,
        grandTotal: latest.grandTotalAmount.toFixed(2),
      });

      for (const li of latest.lineItems) {
        const prev = categoryTotals.get(li.category.name) ?? new Prisma.Decimal(0);
        categoryTotals.set(li.category.name, prev.plus(li.lineTotal));
      }
    }

    for (const thread of s.negotiationThreads) {
      if (CONF_RANK[thread.confidentiality] > CONF_RANK[ceiling]) continue;
      const okThread = await canAccessConfidentialRecord({
        actor,
        entityType: "NEGOTIATION_THREAD",
        entityId: thread.id,
        confidentiality: thread.confidentiality,
        ownerOrCreatorIds: [thread.createdById],
        requiredAction: "export",
      });
      if (!okThread) continue;

      maxConfidentiality = higherConfidentiality(maxConfidentiality, thread.confidentiality);
      const latestEntry = thread.entries[0];
      negotiationSummary.push({
        surveyRef: s.referenceNo,
        threadTitle: thread.title,
        stage: thread.currentStage,
        proposedAmount: latestEntry?.proposedAmount?.toFixed(2) ?? null,
        counterOfferAmount: latestEntry?.counterOfferAmount?.toFixed(2) ?? null,
        nextAction: latestEntry?.nextAction ?? null,
        followUpDate: latestEntry?.followUpDate?.toISOString().slice(0, 10) ?? null,
      });
    }
  }

  const filteredTasks = tasks.filter(
    (t) => CONF_RANK[t.confidentiality] <= CONF_RANK[ceiling]
  );

  const memberPerf = new Map<
    string,
    { memberName: string; assigned: number; completed: number; outstanding: number }
  >();

  let completedTasks = 0;
  let overdueTasks = 0;

  for (const t of filteredTasks) {
    maxConfidentiality = higherConfidentiality(maxConfidentiality, t.confidentiality);
    const isCompleted = t.status === "COMPLETED";
    if (isCompleted) completedTasks += 1;
    if (!isCompleted && t.status !== "CANCELLED" && t.dueDate && t.dueDate < now) {
      overdueTasks += 1;
      if (t.priority === "CRITICAL" || t.priority === "HIGH") {
        managementAttention.push(`[Overdue ${t.priority} Task] ${t.referenceNo}: ${t.title}`);
      }
    }

    for (const a of t.assignments) {
      const prev = memberPerf.get(a.user.id) ?? {
        memberName: a.user.fullName,
        assigned: 0,
        completed: 0,
        outstanding: 0,
      };
      prev.assigned += 1;
      if (isCompleted) prev.completed += 1;
      else if (t.status !== "CANCELLED") prev.outstanding += 1;
      memberPerf.set(a.user.id, prev);
    }
  }

  const totalActiveSurveys = filteredSurveys.filter(
    (s) => !["COMPLETED", "ARCHIVED"].includes(s.status)
  ).length;
  const newSurveysInPeriod = filteredSurveys.filter(
    (s) => s.createdAt >= params.periodStart && s.createdAt <= params.periodEnd
  ).length;
  const completedSurveysInPeriod = filteredSurveys.filter(
    (s) =>
      s.status === "COMPLETED" &&
      s.updatedAt >= params.periodStart &&
      s.updatedAt <= params.periodEnd
  ).length;
  const awaitingEvaluation = filteredSurveys.filter((s) =>
    ["DRAFT", "PLANNED", "UNDER_REVIEW"].includes(s.status)
  ).length;

  const overallProgressPercent =
    filteredTasks.length > 0
      ? Math.round((completedTasks / filteredTasks.length) * 100)
      : 0;

  for (const m of milestones) {
    if (m.status === "DELAYED" || m.dueDate < now) {
      managementAttention.push(`[Delayed Milestone] ${m.survey.referenceNo}: ${m.title}`);
    }
  }

  // Confidentiality-filtered hotel summary
  const statusCounts = new Map<string, number>();
  let visibleHotelsCount = 0;
  let activeHotelsCount = 0;
  let totalBlockableRooms = 0;
  for (const h of rawHotels) {
    if (CONF_RANK[h.confidentiality] > CONF_RANK[ceiling]) continue;
    const okHotel = await canAccessConfidentialRecord({
      actor,
      entityType: "HOTEL",
      entityId: h.id,
      confidentiality: h.confidentiality,
      ownerOrCreatorIds: [h.createdById],
      requiredAction: "export",
    });
    if (!okHotel) continue;
    maxConfidentiality = higherConfidentiality(maxConfidentiality, h.confidentiality);
    visibleHotelsCount += 1;
    statusCounts.set(h.status, (statusCounts.get(h.status) ?? 0) + 1);
    if (h.status !== "REJECTED") {
      activeHotelsCount += 1;
      const resp = (h.inspectionResponses as Record<string, { value?: string | number } | undefined> | null) ?? {};
      const parseNum = (v: string | number | undefined) => {
        if (v === undefined || v === null) return 0;
        const n = Number(String(v).split("-")[0]?.replace(/[^0-9.]/g, "") ?? 0);
        return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
      };
      const blockableFromChecklist =
        parseNum(resp.singleRoomsBlockable?.value) +
        parseNum(resp.doubleRoomsBlockable?.value) +
        parseNum(resp.familyRoomsBlockable?.value) +
        parseNum(resp.suitesBlockable?.value);
      totalBlockableRooms += blockableFromChecklist > 0 ? blockableFromChecklist : h.blockedRooms;
    }
  }
  const hotelSummary: NonNullable<WeeklyReportPayload["hotelSummary"]> = {
    totalHotels: visibleHotelsCount,
    activeHotels: activeHotelsCount,
    totalBlockableRooms,
    byStatus: Array.from(statusCounts.entries()).map(([status, count]) => ({ status, count })),
  };

  return prisma.$transaction(async (tx) => {
    const referenceNo = await nextReferenceNumber(tx, "RPT");
    const periodLabel = `${params.periodStart.toISOString().slice(0, 10)} to ${params.periodEnd
      .toISOString()
      .slice(0, 10)}`;
    const reportTitle = params.title || `Weekly Management Report (${periodLabel})`;

    const payload: WeeklyReportPayload = {
      referenceNo,
      title: reportTitle,
      companyName: process.env.APP_NAME || "Project Kochi",
      periodStart: params.periodStart.toISOString().slice(0, 10),
      periodEnd: params.periodEnd.toISOString().slice(0, 10),
      generatedAt: now.toISOString(),
      preparedBy: actor.fullName,
      maxConfidentiality,
      executiveSummary: {
        totalActiveSurveys,
        newSurveysInPeriod,
        completedSurveysInPeriod,
        awaitingEvaluation,
        overallProgressPercent,
      },
      surveyEvaluations,
      taskSummary: {
        totalTasks: filteredTasks.length,
        completedTasks,
        pendingTasks: filteredTasks.length - completedTasks,
        overdueTasks,
      },
      costSummary: {
        bySurvey: costBySurvey,
        byCategory: Array.from(categoryTotals.entries()).map(([categoryName, total]) => ({
          categoryName,
          totalAmount: total.toFixed(2),
        })),
        approvedCount: approvedCostCount,
        pendingApprovalCount: pendingCostCount,
      },
      negotiationSummary,
      upcomingActivities: milestones.map((m) => ({
        surveyRef: m.survey.referenceNo,
        title: m.title,
        dueDate: m.dueDate.toISOString().slice(0, 10),
        status: m.status,
      })),
      teamPerformance: Array.from(memberPerf.values()),
      managementAttention: Array.from(new Set(managementAttention)).slice(0, 25),
      venueChecklistCosts,
      hotelSummary,
    };

    const saved = await tx.weeklyReport.create({
      data: {
        referenceNo,
        title: reportTitle,
        periodStart: params.periodStart,
        periodEnd: params.periodEnd,
        generatedById: actor.userId,
        isScheduled: Boolean(params.isScheduled),
        maxConfidentiality,
        summaryPayload: payload as unknown as Prisma.InputJsonValue,
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "WEEKLY_REPORT_GENERATED",
        entityType: "WeeklyReport",
        entityId: saved.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          referenceNo,
          maxConfidentiality,
          isScheduled: Boolean(params.isScheduled),
        },
      },
      tx
    );

    return saved;
  });
}

export async function listAuthorizedWeeklyReports(actor: AuthenticatedActor) {
  assertPermission(actor, "report:view");

  const reports = await prisma.weeklyReport.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      generatedBy: { select: { fullName: true, loginId: true } },
      exports: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });

  const authorized = [];
  for (const r of reports) {
    const ok = await canAccessConfidentialRecord({
      actor,
      entityType: "WEEKLY_REPORT",
      entityId: r.id,
      confidentiality: r.maxConfidentiality,
      ownerOrCreatorIds: [r.generatedById],
    });
    if (ok) authorized.push(r);
  }
  return authorized;
}

export async function getAuthorizedWeeklyReportForExport(
  actor: AuthenticatedActor,
  reportId: string,
  format: ExportFormat,
  meta: RequestMetadata
) {
  assertPermission(actor, "report:export");

  const report = await prisma.weeklyReport.findUnique({
    where: { id: reportId },
  });

  if (!report) {
    throw new AuthorizationError("Report not found.", "NOT_FOUND");
  }

  const ok = await canAccessConfidentialRecord({
    actor,
    entityType: "WEEKLY_REPORT",
    entityId: report.id,
    confidentiality: report.maxConfidentiality,
    ownerOrCreatorIds: [report.generatedById],
    requiredAction: "export",
  });

  if (!ok) {
    throw new AuthorizationError("Report not found.", "NOT_FOUND");
  }

  await prisma.$transaction(async (tx) => {
    await tx.reportGenerationHistory.create({
      data: {
        reportId: report.id,
        requestedById: actor.userId,
        format,
        status: "COMPLETED",
      },
    });

    await recordActivityLog(
      {
        userId: actor.userId,
        action: "WEEKLY_REPORT_EXPORTED",
        entityType: "WeeklyReport",
        entityId: report.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { format, maxConfidentiality: report.maxConfidentiality },
      },
      tx
    );
  });

  return report.summaryPayload as unknown as WeeklyReportPayload;
}
