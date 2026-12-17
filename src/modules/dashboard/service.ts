import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import type { AuthenticatedActor } from "@/lib/auth/session";
import {
  buildSurveyScopeWhere,
  buildTaskScopeWhere,
  getGrantedConfidentialEntityIds,
  hasPermission,
  hasRole,
} from "@/lib/authz/permissions";

export type DashboardPersona = "ADMIN" | "PROJECT_MANAGER" | "MANAGEMENT" | "TEAM_MEMBER";

export function resolveDashboardPersona(actor: AuthenticatedActor): DashboardPersona {
  if (hasRole(actor, "SUPER_ADMIN") || hasRole(actor, "ADMIN")) return "ADMIN";
  if (hasRole(actor, "MANAGEMENT_VIEWER")) return "MANAGEMENT";
  if (
    hasRole(actor, "ICC") ||
    hasRole(actor, "ICCA") ||
    hasRole(actor, "CN") ||
    hasRole(actor, "RC") ||
    hasRole(actor, "PROJECT_MANAGER")
  ) {
    return "PROJECT_MANAGER";
  }
  return "TEAM_MEMBER";
}

export async function getRoleAwareDashboardData(actor: AuthenticatedActor) {
  const persona = resolveDashboardPersona(actor);
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const startOfToday = new Date(`${todayIso}T00:00:00.000Z`);
  const endOfToday = new Date(`${todayIso}T23:59:59.999Z`);
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const [grantedSurveyIds, grantedTaskIds] = await Promise.all([
    getGrantedConfidentialEntityIds(actor, "SURVEY"),
    getGrantedConfidentialEntityIds(actor, "TASK"),
  ]);

  const surveyScope = buildSurveyScopeWhere(actor, grantedSurveyIds);
  const taskScope = buildTaskScopeWhere(actor, grantedTaskIds);

  const [
    surveys,
    tasks,
    milestones,
    pendingCostVersions,
    recentLogs,
    hotels,
    activities,
    unreadAlerts,
  ] = await Promise.all([
      hasPermission(actor, "survey:view")
        ? prisma.survey.findMany({
            where: surveyScope,
            select: {
              id: true,
              referenceNo: true,
              title: true,
              venueType: true,
              seatingCapacity: true,
              status: true,
              priority: true,
              costEstimates: {
                where: { deletedAt: null },
                select: {
                  currency: true,
                  versions: {
                    orderBy: { versionNumber: "desc" },
                    take: 1,
                    select: { grandTotalAmount: true, status: true },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),
      hasPermission(actor, "task:view")
        ? prisma.task.findMany({
            where: taskScope,
            select: {
              id: true,
              referenceNo: true,
              title: true,
              status: true,
              priority: true,
              dueDate: true,
              assignments: { select: { userId: true } },
            },
          })
        : Promise.resolve([]),
      hasPermission(actor, "survey:view")
        ? prisma.projectMilestone.findMany({
            where: { deletedAt: null, survey: surveyScope },
            select: { id: true, title: true, status: true, dueDate: true },
          })
        : Promise.resolve([]),
      hasPermission(actor, "cost:view")
        ? prisma.costEstimateVersion.count({
            where: { status: "SUBMITTED", estimate: { deletedAt: null, survey: surveyScope } },
          })
        : Promise.resolve(0),
      hasPermission(actor, "audit:view")
        ? prisma.activityLog.findMany({
            take: 10,
            orderBy: { createdAt: "desc" },
            include: { user: { select: { fullName: true, loginId: true } } },
          })
        : Promise.resolve([]),
      hasPermission(actor, "survey:view")
        ? prisma.hotel.findMany({
            where: { deletedAt: null, status: { not: "REJECTED" } },
            select: { blockedRooms: true, guestsPerRoom: true, status: true },
          })
        : Promise.resolve([]),
      hasPermission(actor, "survey:view")
        ? prisma.eventActivity.findMany({
            where: { deletedAt: null, status: { not: "CANCELLED" } },
            select: { status: true, expectedAttendees: true },
          })
        : Promise.resolve([]),
      prisma.notification.findMany({
        where: { recipientId: actor.userId, isRead: false },
        orderBy: { createdAt: "desc" },
        take: 8,
        select: {
          id: true,
          type: true,
          title: true,
          message: true,
          actionUrl: true,
          createdAt: true,
        },
      }),
    ]);

  const surveyStatusCounts = new Map<string, number>();
  const currencyTotals = new Map<string, Prisma.Decimal>();

  for (const s of surveys) {
    surveyStatusCounts.set(s.status, (surveyStatusCounts.get(s.status) ?? 0) + 1);
    for (const est of s.costEstimates) {
      const latest = est.versions[0];
      if (!latest) continue;
      const prev = currencyTotals.get(est.currency) ?? new Prisma.Decimal(0);
      currencyTotals.set(est.currency, prev.plus(latest.grandTotalAmount));
    }
  }

  const taskStatusCounts = new Map<string, number>();
  let overdueTasks = 0;
  let dueTodayTasks = 0;
  let upcomingDeadlines = 0;
  let myTasks = 0;
  const myAssignedOpenTasks: Array<{
    id: string;
    referenceNo: string;
    title: string;
    status: string;
    priority: string;
    dueDate: string | null;
    isOverdue: boolean;
    isDueToday: boolean;
  }> = [];

  for (const t of tasks) {
    taskStatusCounts.set(t.status, (taskStatusCounts.get(t.status) ?? 0) + 1);
    const isAssignedToMe = t.assignments.some((a) => a.userId === actor.userId);
    if (isAssignedToMe) myTasks += 1;

    const isOpen = t.status !== "COMPLETED" && t.status !== "CANCELLED";
    const isOverdue = Boolean(isOpen && t.dueDate && t.dueDate < startOfToday);
    const isDueToday = Boolean(
      isOpen && t.dueDate && t.dueDate >= startOfToday && t.dueDate <= endOfToday
    );

    if (isAssignedToMe && isOpen) {
      myAssignedOpenTasks.push({
        id: t.id,
        referenceNo: t.referenceNo,
        title: t.title,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate ? t.dueDate.toISOString() : null,
        isOverdue,
        isDueToday,
      });
    }

    if (isOpen && t.dueDate) {
      if (isOverdue) overdueTasks += 1;
      else if (isDueToday) dueTodayTasks += 1;
      else if (t.dueDate <= nextWeek) upcomingDeadlines += 1;
    }
  }

  myAssignedOpenTasks.sort((a, b) => {
    if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
    if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;
    return a.referenceNo.localeCompare(b.referenceNo);
  });

  const delayedMilestones = milestones.filter(
    (m) => m.status === "DELAYED" || (m.status !== "COMPLETED" && m.dueDate < startOfToday)
  ).length;

  const targetAttendees = 10000;
  const stayTargetAttendees = 1000;
  const totalBlockedBeds = hotels.reduce(
    (sum, h) => sum + h.blockedRooms * h.guestsPerRoom,
    0
  );
  const indoorVenues = surveys.filter((s) => s.venueType === "INDOOR").length;
  const outdoorVenues = surveys.filter((s) => s.venueType === "OUTDOOR").length;
  const hybridVenues = surveys.filter((s) => s.venueType === "HYBRID").length;
  const confirmedActivities = activities.filter(
    (a) => a.status === "CONFIRMED" || a.status === "COMPLETED"
  ).length;

  return {
    persona,
    eventReadiness: {
      targetAttendees,
      stayTargetAttendees,
      indoorVenues,
      outdoorVenues,
      hybridVenues,
      hotelCount: hotels.length,
      totalBlockedBeds,
      hotelCoveragePercent: Math.min(
        100,
        Math.round((totalBlockedBeds / stayTargetAttendees) * 100)
      ),
      totalActivities: activities.length,
      confirmedActivities,
    },
    kpis: {
      totalSurveys: surveys.length,
      activeSurveys: surveys.filter(
        (s) => !["COMPLETED", "ARCHIVED"].includes(s.status)
      ).length,
      pendingSurveys: surveys.filter((s) =>
        ["DRAFT", "PLANNED", "UNDER_REVIEW"].includes(s.status)
      ).length,
      totalTasks: tasks.length,
      myTasks,
      overdueTasks,
      dueTodayTasks,
      upcomingDeadlines,
      delayedMilestones,
      pendingCostApprovals: pendingCostVersions,
    },
    costByCurrency: Array.from(currencyTotals.entries()).map(([currency, total]) => ({
      currency,
      total: total.toFixed(2),
    })),
    surveyChartData: Array.from(surveyStatusCounts.entries()).map(([status, count]) => ({
      name: status.replace(/_/g, " "),
      count,
    })),
    taskChartData: Array.from(taskStatusCounts.entries()).map(([status, count]) => ({
      name: status.replace(/_/g, " "),
      count,
    })),
    recentActivities: recentLogs.map((l) => ({
      id: l.id,
      action: l.action,
      entityType: l.entityType,
      actorName: l.user ? `${l.user.fullName} (${l.user.loginId})` : "System",
      createdAt: l.createdAt.toISOString(),
    })),
    unreadAlerts: unreadAlerts.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      actionUrl: n.actionUrl,
      createdAt: n.createdAt.toISOString(),
    })),
    myAssignedTasks: myAssignedOpenTasks.slice(0, 6),
  };
}
