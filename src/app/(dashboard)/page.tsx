import Link from "next/link";
import { requireSession } from "@/lib/auth/session";
import { getRoleAwareDashboardData } from "@/modules/dashboard/service";
import { Badge } from "@/components/ui/badge";
import { formatDateTimeIST, formatRoleLabel } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { DashboardCharts } from "./dashboard-charts";

export default async function DashboardHomePage() {
  const actor = await requireSession();
  const data = await getRoleAwareDashboardData(actor);

  const personaLabel: Record<typeof data.persona, string> = {
    ADMIN: "Administrator Control Dashboard",
    PROJECT_MANAGER: "Project Manager Operations Dashboard",
    MANAGEMENT: "Executive Management Overview",
    TEAM_MEMBER: "My Workspace & Task Dashboard",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {personaLabel[data.persona]}
          </h1>
          <p className="text-sm text-muted-foreground">
            Welcome back, {actor.fullName} ({actor.loginId}). All metrics reflect your exact RBAC & confidentiality scope.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {actor.roles.map((r) => (
            <Badge key={r}>{formatRoleLabel(r)}</Badge>
          ))}
        </div>
      </div>

      {/* Actionable Unread Alerts & Task Queries */}
      {data.unreadAlerts.length > 0 && (
        <Card className="border-amber-300 bg-amber-50/50">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base text-amber-950">
                Unread Alerts &amp; Task Queries ({data.unreadAlerts.length})
              </CardTitle>
              <CardDescription className="text-amber-900/80">
                New task assignments and team queries awaiting your attention or assistance.
              </CardDescription>
            </div>
            <Link
              href="/notifications"
              className="text-xs font-medium text-primary hover:underline"
            >
              View all alerts →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.unreadAlerts.slice(0, 5).map((alert) => {
              const isQueryAlert = alert.type === "TASK_QUERY_ALERT";
              const isNewTask = alert.type === "TASK_ASSIGNED";
              return (
                <div
                  key={alert.id}
                  className="flex flex-col justify-between gap-2 rounded-md border border-amber-200 bg-card px-3.5 py-2.5 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {isQueryAlert ? (
                        <Badge variant="warning">Query Alert</Badge>
                      ) : isNewTask ? (
                        <Badge variant="default">New Task</Badge>
                      ) : (
                        <Badge variant="outline">{alert.type.replace(/_/g, " ")}</Badge>
                      )}
                      <span className="text-sm font-semibold">{alert.title}</span>
                    </div>
                    <p className="text-xs text-muted-foreground">{alert.message}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatDateTimeIST(alert.createdAt)}
                    </span>
                    {alert.actionUrl && (
                      <Link
                        href={alert.actionUrl}
                        className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                      >
                        {isQueryAlert ? "Assist →" : "Open →"}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* My Assigned Tasks Quick Follow-Up Panel */}
      {data.myAssignedTasks.length > 0 && (
        <Card className="border-blue-200 bg-blue-50/30">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base">
                My Assigned Tasks ({data.myAssignedTasks.length} open)
              </CardTitle>
              <CardDescription>
                Tasks assigned directly to you — open any item to update progress or ask ICC / ICCA.
              </CardDescription>
            </div>
            <Link
              href="/my-tasks"
              className="text-xs font-medium text-primary hover:underline"
            >
              View all My Tasks →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2">
            {data.myAssignedTasks.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between gap-2 rounded-md border border-border bg-card px-3.5 py-2.5 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-primary">
                      {t.referenceNo}
                    </span>
                    <span className="text-sm font-medium">{t.title}</span>
                    <Badge variant="outline">{t.status.replace(/_/g, " ")}</Badge>
                    {t.isOverdue && <Badge variant="destructive">Overdue</Badge>}
                    {!t.isOverdue && t.isDueToday && <Badge variant="warning">Due Today</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Priority: {t.priority} • Due:{" "}
                    {t.dueDate ? t.dueDate.slice(0, 10) : "No due date"}
                  </div>
                </div>
                <Link
                  href={`/tasks/${t.id}`}
                  className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-center text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  Follow Up →
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Project Kochi 10,000-Attendee Event Readiness Banner */}
      <Card className="border-primary/20 bg-primary/[0.03]">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>
                Project Kochi — Event Readiness ({data.eventReadiness.targetAttendees.toLocaleString()} Attendees)
              </CardTitle>
              <CardDescription>
                Live progress across Indoor/Outdoor Venues (10,000 pax), Hotel Room Blocks ({data.eventReadiness.stayTargetAttendees.toLocaleString()} stay pax), and Attendee Activities &amp; Tours
              </CardDescription>
            </div>
            <Badge variant="default">
              Total: {data.eventReadiness.targetAttendees.toLocaleString()} Pax • Stay: {data.eventReadiness.stayTargetAttendees.toLocaleString()} Pax
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <Link
            href="/surveys"
            className="rounded-md border border-border bg-card p-3.5 transition-colors hover:border-primary/50"
          >
            <div className="text-xs text-muted-foreground">Venues Under Evaluation</div>
            <div className="mt-1 text-lg font-bold">
              {data.eventReadiness.indoorVenues} Indoor • {data.eventReadiness.outdoorVenues}{" "}
              Outdoor
              {data.eventReadiness.hybridVenues > 0
                ? ` • ${data.eventReadiness.hybridVenues} Hybrid`
                : ""}
            </div>
            <div className="mt-1 text-xs text-primary">Compare venues (10,000 pax) →</div>
          </Link>

          <Link
            href="/hotels"
            className="rounded-md border border-border bg-card p-3.5 transition-colors hover:border-primary/50"
          >
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Hotel Stay Target ({data.eventReadiness.hotelCount} hotels)</span>
              <span className="font-semibold text-foreground">
                {data.eventReadiness.hotelCoveragePercent}%
              </span>
            </div>
            <div className="mt-1 text-lg font-bold">
              {data.eventReadiness.totalBlockedBeds.toLocaleString()} /{" "}
              {data.eventReadiness.stayTargetAttendees.toLocaleString()} stay pax
            </div>
            <div className="mt-1 text-[11px] text-muted-foreground">
              Remaining {(data.eventReadiness.targetAttendees - data.eventReadiness.stayTargetAttendees).toLocaleString()} self-arranged
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
              <div
                className="h-full bg-primary"
                style={{ width: `${data.eventReadiness.hotelCoveragePercent}%` }}
              />
            </div>
          </Link>

          <Link
            href="/activities"
            className="rounded-md border border-border bg-card p-3.5 transition-colors hover:border-primary/50"
          >
            <div className="text-xs text-muted-foreground">
              Attendee Activities &amp; Kochi Tours
            </div>
            <div className="mt-1 text-lg font-bold">
              {data.eventReadiness.confirmedActivities} Confirmed /{" "}
              {data.eventReadiness.totalActivities} Planned
            </div>
            <div className="mt-1 text-xs text-primary">Coordinate activities →</div>
          </Link>
        </CardContent>
      </Card>

      {/* Role-Aware KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.persona === "TEAM_MEMBER" ? (
          <>
            <KpiCard label="My Assigned Tasks" value={data.kpis.myTasks} href="/my-tasks" />
            <KpiCard label="Tasks Due Today" value={data.kpis.dueTodayTasks} href="/my-tasks" />
            <KpiCard
              label="Overdue Tasks"
              value={data.kpis.overdueTasks}
              href="/my-tasks"
              highlight={data.kpis.overdueTasks > 0}
            />
            <KpiCard
              label="Upcoming (7 Days)"
              value={data.kpis.upcomingDeadlines}
              href="/timeline"
            />
          </>
        ) : (
          <>
            <KpiCard
              label="Total / Active Surveys"
              value={`${data.kpis.totalSurveys} / ${data.kpis.activeSurveys}`}
              href="/surveys"
            />
            <KpiCard
              label="Total / Overdue Tasks"
              value={`${data.kpis.totalTasks} / ${data.kpis.overdueTasks}`}
              href="/tasks"
              highlight={data.kpis.overdueTasks > 0}
            />
            <KpiCard
              label="Pending Cost Approvals"
              value={data.kpis.pendingCostApprovals}
              href="/costs"
              highlight={data.kpis.pendingCostApprovals > 0}
            />
            <KpiCard
              label="Delayed Milestones"
              value={data.kpis.delayedMilestones}
              href="/timeline"
              highlight={data.kpis.delayedMilestones > 0}
            />
          </>
        )}
      </div>

      {/* Cost Totals by Currency */}
      {data.costByCurrency.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Authorized Cost Overview</CardTitle>
            <CardDescription>Latest estimate totals grouped by currency</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4">
            {data.costByCurrency.map((row) => (
              <div key={row.currency} className="rounded-md border border-border bg-muted/30 px-4 py-2.5">
                <div className="text-xs text-muted-foreground">{row.currency}</div>
                <div className="text-lg font-bold text-primary">{row.total}</div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recharts Visualizations */}
      <DashboardCharts
        surveyChartData={data.surveyChartData}
        taskChartData={data.taskChartData}
      />

      {/* Recent Audit Activity (Admin / Management) */}
      {data.recentActivities.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Recent Team Activity</CardTitle>
              <CardDescription>Latest centralized audit entries</CardDescription>
            </div>
            <Link href="/admin/audit" className="text-xs font-medium text-primary hover:underline">
              View full log →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-border text-xs">
            {data.recentActivities.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between py-2">
                <div>
                  <Badge variant="outline">{ev.action}</Badge>{" "}
                  <span className="ml-2 text-muted-foreground">
                    {ev.actorName} • {ev.entityType}
                  </span>
                </div>
                <span className="font-mono text-muted-foreground">
                  {formatDateTimeIST(ev.createdAt)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  href,
  highlight = false,
}: {
  label: string;
  value: string | number;
  href: string;
  highlight?: boolean;
}) {
  return (
    <Link href={href}>
      <Card className="transition-colors hover:border-primary/50">
        <CardHeader className="pb-2">
          <CardDescription>{label}</CardDescription>
          <CardTitle className={`text-2xl ${highlight ? "text-destructive" : ""}`}>
            {value}
          </CardTitle>
        </CardHeader>
        <CardContent className="text-xs text-primary">Open workspace →</CardContent>
      </Card>
    </Link>
  );
}
