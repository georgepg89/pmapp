"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Calendar,
  Columns3,
  GanttChartSquare,
  List,
  Plus,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createMilestoneAction,
  updateMilestoneStatusAction,
} from "@/modules/milestones/actions";

interface MilestoneView {
  id: string;
  surveyId: string;
  surveyRef: string;
  surveyTitle: string;
  title: string;
  category: string;
  startDate: string;
  dueDate: string;
  status: string;
  priority: string;
  assignedToId: string | null;
  assignedToName: string | null;
}

interface TaskTimelineView {
  id: string;
  referenceNo: string;
  title: string;
  surveyId: string | null;
  surveyRef: string | null;
  surveyTitle: string | null;
  status: string;
  priority: string;
  startDate: string;
  dueDate: string;
  hasExplicitDueDate: boolean;
  progressPercent: number;
  latestUpdateSummary: string | null;
  assignees: Array<{ id: string; fullName: string; loginId: string }>;
}

interface UnifiedWorkItem {
  kind: "MILESTONE" | "TASK";
  id: string;
  referenceLabel: string;
  title: string;
  subtitle: string;
  surveyId: string | null;
  surveyRef: string | null;
  startDate: string;
  dueDate: string;
  hasExplicitDueDate: boolean;
  status: string;
  kanbanColumn: "NOT_STARTED" | "IN_PROGRESS" | "ON_HOLD" | "DELAYED" | "COMPLETED";
  priority: string;
  progressPercent: number;
  latestSummary: string | null;
  assignees: Array<{ id: string; fullName: string }>;
  href: string | null;
}

const MILESTONE_STATUSES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "ON_HOLD",
  "DELAYED",
  "COMPLETED",
] as const;

const KANBAN_COLUMNS = [
  { key: "NOT_STARTED", label: "Not Started / Open" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "ON_HOLD", label: "On Hold / Review" },
  { key: "DELAYED", label: "Delayed / Overdue" },
  { key: "COMPLETED", label: "Completed" },
] as const;

function milestoneProgress(status: string): number {
  if (status === "COMPLETED") return 100;
  if (status === "IN_PROGRESS") return 50;
  if (status === "ON_HOLD" || status === "DELAYED") return 35;
  return 0;
}

function mapTaskToKanban(
  status: string,
  isOverdue: boolean
): UnifiedWorkItem["kanbanColumn"] {
  if (status === "COMPLETED") return "COMPLETED";
  if (isOverdue) return "DELAYED";
  if (status === "IN_PROGRESS" || status === "REOPENED") return "IN_PROGRESS";
  if (status === "AWAITING_RESPONSE" || status === "UNDER_REVIEW") return "ON_HOLD";
  return "NOT_STARTED";
}

function mapMilestoneToKanban(
  status: string,
  isOverdue: boolean
): UnifiedWorkItem["kanbanColumn"] {
  if (status === "COMPLETED") return "COMPLETED";
  if (status === "DELAYED" || isOverdue) return "DELAYED";
  if (status === "IN_PROGRESS") return "IN_PROGRESS";
  if (status === "ON_HOLD") return "ON_HOLD";
  return "NOT_STARTED";
}

export function TimelineWorkspaceClient({
  milestones,
  tasks,
  surveys,
  teamMembers,
  canManage,
}: {
  milestones: MilestoneView[];
  tasks: TaskTimelineView[];
  surveys: Array<{ id: string; referenceNo: string; title: string }>;
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  canManage: boolean;
}) {
  const router = useRouter();
  const [viewMode, setViewMode] = React.useState<
    "TIMELINE" | "BY_PERSON" | "CALENDAR" | "LIST" | "KANBAN"
  >("TIMELINE");
  const [kindFilter, setKindFilter] = React.useState<"ALL" | "MILESTONE" | "TASK">("ALL");
  const [surveyFilter, setSurveyFilter] = React.useState("ALL");
  const [personFilter, setPersonFilter] = React.useState("ALL");
  const [statusFilter, setStatusFilter] = React.useState("ALL");

  const [showCreate, setShowCreate] = React.useState(false);
  const [surveyId, setSurveyId] = React.useState(surveys[0]?.id ?? "");
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("Inspection");
  const [startDate, setStartDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [assignedToId, setAssignedToId] = React.useState("");
  const [feedback, setFeedback] = React.useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  // Merge milestones + user-assigned tasks into one unified chronological stream
  const unifiedItems = React.useMemo<UnifiedWorkItem[]>(() => {
    const mItems: UnifiedWorkItem[] = milestones.map((m) => {
      const overdue = m.dueDate.slice(0, 10) < todayIso && m.status !== "COMPLETED";
      return {
        kind: "MILESTONE",
        id: m.id,
        referenceLabel: m.surveyRef,
        title: m.title,
        subtitle: `${m.category} • ${m.surveyTitle}`,
        surveyId: m.surveyId,
        surveyRef: m.surveyRef,
        startDate: m.startDate,
        dueDate: m.dueDate,
        hasExplicitDueDate: true,
        status: m.status,
        kanbanColumn: mapMilestoneToKanban(m.status, overdue),
        priority: m.priority,
        progressPercent: milestoneProgress(m.status),
        latestSummary: null,
        assignees:
          m.assignedToId && m.assignedToName
            ? [{ id: m.assignedToId, fullName: m.assignedToName }]
            : [],
        href: `/surveys/${m.surveyId}`,
      };
    });

    const tItems: UnifiedWorkItem[] = tasks
      .filter((t) => t.status !== "CANCELLED")
      .map((t) => {
        const overdue =
          t.hasExplicitDueDate &&
          t.dueDate.slice(0, 10) < todayIso &&
          t.status !== "COMPLETED";
        return {
          kind: "TASK",
          id: t.id,
          referenceLabel: t.referenceNo,
          title: t.title,
          subtitle: t.surveyRef
            ? `Task • ${t.surveyRef} (${t.surveyTitle ?? ""})`
            : "Standalone Team Task",
          surveyId: t.surveyId,
          surveyRef: t.surveyRef,
          startDate: t.startDate,
          dueDate: t.dueDate,
          hasExplicitDueDate: t.hasExplicitDueDate,
          status: t.status,
          kanbanColumn: mapTaskToKanban(t.status, overdue),
          priority: t.priority,
          progressPercent: t.progressPercent,
          latestSummary: t.latestUpdateSummary,
          assignees: t.assignees.map((a) => ({ id: a.id, fullName: a.fullName })),
          href: `/tasks/${t.id}`,
        };
      });

    return [...mItems, ...tItems].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [milestones, tasks, todayIso]);

  const filtered = React.useMemo(() => {
    return unifiedItems.filter((item) => {
      if (kindFilter !== "ALL" && item.kind !== kindFilter) return false;
      if (surveyFilter !== "ALL" && item.surveyId !== surveyFilter) return false;
      if (
        personFilter !== "ALL" &&
        !item.assignees.some((a) => a.id === personFilter)
      ) {
        return false;
      }
      if (statusFilter !== "ALL" && item.kanbanColumn !== statusFilter) return false;
      return true;
    });
  }, [unifiedItems, kindFilter, surveyFilter, personFilter, statusFilter]);

  // Overall progress metrics
  const metrics = React.useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter((i) => i.status === "COMPLETED").length;
    const overdue = filtered.filter(
      (i) =>
        i.hasExplicitDueDate &&
        i.dueDate.slice(0, 10) < todayIso &&
        i.status !== "COMPLETED"
    ).length;
    const avgProgress =
      total > 0
        ? Math.round(
            filtered.reduce((acc, i) => acc + i.progressPercent, 0) / total
          )
        : 0;
    const milestoneCount = filtered.filter((i) => i.kind === "MILESTONE").length;
    const taskCount = filtered.filter((i) => i.kind === "TASK").length;

    return { total, completed, overdue, avgProgress, milestoneCount, taskCount };
  }, [filtered, todayIso]);

  // Group by Person for "By Person" individual progress view
  const byPerson = React.useMemo(() => {
    const groups = new Map<
      string,
      {
        personId: string;
        personName: string;
        items: UnifiedWorkItem[];
        completedCount: number;
        overdueCount: number;
        avgProgress: number;
      }
    >();

    for (const item of filtered) {
      const owners =
        item.assignees.length > 0
          ? item.assignees
          : [{ id: "__unassigned__", fullName: "Unassigned Work" }];

      for (const owner of owners) {
        const current = groups.get(owner.id) ?? {
          personId: owner.id,
          personName: owner.fullName,
          items: [],
          completedCount: 0,
          overdueCount: 0,
          avgProgress: 0,
        };
        current.items.push(item);
        if (item.status === "COMPLETED") current.completedCount += 1;
        if (
          item.hasExplicitDueDate &&
          item.dueDate.slice(0, 10) < todayIso &&
          item.status !== "COMPLETED"
        ) {
          current.overdueCount += 1;
        }
        groups.set(owner.id, current);
      }
    }

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        avgProgress:
          g.items.length > 0
            ? Math.round(
                g.items.reduce((sum, i) => sum + i.progressPercent, 0) / g.items.length
              )
            : 0,
      }))
      .sort((a, b) => {
        if (a.personId === "__unassigned__") return 1;
        if (b.personId === "__unassigned__") return -1;
        return a.personName.localeCompare(b.personName);
      });
  }, [filtered, todayIso]);

  // Group by YYYY-MM for Calendar view
  const byMonth = React.useMemo(() => {
    const map = new Map<string, UnifiedWorkItem[]>();
    for (const item of filtered) {
      const monthKey = item.dueDate.slice(0, 7);
      map.set(monthKey, [...(map.get(monthKey) ?? []), item]);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtered]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await createMilestoneAction({
      surveyId,
      title,
      category,
      startDate,
      dueDate,
      assignedToId: assignedToId || null,
      priority: "MEDIUM",
    });
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setShowCreate(false);
    setTitle("");
    router.refresh();
  }

  async function handleStatusChange(milestoneId: string, status: string) {
    await updateMilestoneStatusAction({ milestoneId, status });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Work Progress, Timeline &amp; Individual Tasks
          </h1>
          <p className="text-sm text-muted-foreground">
            Track overall project milestones together with every task assigned to each team member.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/tasks"
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-input bg-card px-3 text-sm font-medium hover:bg-accent"
          >
            Assign / Manage Tasks
          </Link>
          {canManage && surveys.length > 0 && (
            <Button onClick={() => setShowCreate((v) => !v)}>
              <Plus className="h-4 w-4" />
              {showCreate ? "Cancel" : "Add Milestone"}
            </Button>
          )}
        </div>
      </div>

      {/* Overall Work Progress Banner */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Overall Work Progress: {metrics.avgProgress}%</CardTitle>
              <CardDescription>
                {metrics.completed} of {metrics.total} items completed ({metrics.milestoneCount}{" "}
                milestones • {metrics.taskCount} assigned tasks)
              </CardDescription>
            </div>
            {metrics.overdue > 0 && (
              <Badge variant="destructive">{metrics.overdue} Overdue Item(s)</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${metrics.avgProgress}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>New Project Milestone</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-3">
              {feedback && (
                <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700 md:col-span-3">
                  {feedback}
                </div>
              )}
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={surveyId}
                onChange={(e) => setSurveyId(e.target.value)}
              >
                {surveys.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.referenceNo} — {s.title}
                  </option>
                ))}
              </select>
              <Input
                required
                placeholder="Milestone Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="Inspection">Venue Inspection</option>
                <option value="Research">Research</option>
                <option value="Negotiation">Negotiation</option>
                <option value="Cost Approval">Cost Approval</option>
                <option value="Hotel Booking">Hotel Booking</option>
                <option value="Activity Coordination">Activity Coordination</option>
              </select>
              <Input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
              <Input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={assignedToId}
                onChange={(e) => setAssignedToId(e.target.value)}
              >
                <option value="">Unassigned</option>
                {teamMembers.map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.fullName}
                  </option>
                ))}
              </select>
              <div className="md:col-span-3">
                <Button type="submit" size="sm">
                  Create Milestone
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* View Switcher & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-md border border-border bg-card p-1">
          <Button
            size="sm"
            variant={viewMode === "TIMELINE" ? "default" : "ghost"}
            onClick={() => setViewMode("TIMELINE")}
          >
            <GanttChartSquare className="h-3.5 w-3.5" /> Timeline
          </Button>
          <Button
            size="sm"
            variant={viewMode === "BY_PERSON" ? "default" : "ghost"}
            onClick={() => setViewMode("BY_PERSON")}
          >
            <Users className="h-3.5 w-3.5" /> By Person ({byPerson.length})
          </Button>
          <Button
            size="sm"
            variant={viewMode === "CALENDAR" ? "default" : "ghost"}
            onClick={() => setViewMode("CALENDAR")}
          >
            <Calendar className="h-3.5 w-3.5" /> Calendar
          </Button>
          <Button
            size="sm"
            variant={viewMode === "LIST" ? "default" : "ghost"}
            onClick={() => setViewMode("LIST")}
          >
            <List className="h-3.5 w-3.5" /> List
          </Button>
          <Button
            size="sm"
            variant={viewMode === "KANBAN" ? "default" : "ghost"}
            onClick={() => setViewMode("KANBAN")}
          >
            <Columns3 className="h-3.5 w-3.5" /> Kanban
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            className="h-9 rounded-md border border-input bg-card px-2 text-xs"
            value={kindFilter}
            onChange={(e) => setKindFilter(e.target.value as "ALL" | "MILESTONE" | "TASK")}
          >
            <option value="ALL">Milestones &amp; Tasks</option>
            <option value="MILESTONE">Milestones Only</option>
            <option value="TASK">Assigned Tasks Only</option>
          </select>
          <select
            className="h-9 rounded-md border border-input bg-card px-2 text-xs"
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
          >
            <option value="ALL">All Team Members</option>
            {teamMembers.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.fullName}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-input bg-card px-2 text-xs"
            value={surveyFilter}
            onChange={(e) => setSurveyFilter(e.target.value)}
          >
            <option value="ALL">All Venues / Surveys</option>
            {surveys.map((s) => (
              <option key={s.id} value={s.id}>
                {s.referenceNo}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-input bg-card px-2 text-xs"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Stages</option>
            {KANBAN_COLUMNS.map((col) => (
              <option key={col.key} value={col.key}>
                {col.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 1. UNIFIED TIMELINE VIEW */}
      {viewMode === "TIMELINE" && (
        <Card>
          <CardHeader>
            <CardTitle>Chronological Work &amp; Task Timeline ({filtered.length})</CardTitle>
            <CardDescription>
              Displays both project milestones and user-assigned tasks with individual progress bars.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No milestones or tasks match your current filters.
              </p>
            ) : (
              <div className="space-y-3 border-l-2 border-primary/30 pl-4">
                {filtered.map((item) => {
                  const overdue =
                    item.hasExplicitDueDate &&
                    item.dueDate.slice(0, 10) < todayIso &&
                    item.status !== "COMPLETED";
                  return (
                    <div
                      key={`${item.kind}-${item.id}`}
                      className={`rounded-md border p-3.5 ${
                        overdue ? "border-red-300 bg-red-50/40" : "border-border bg-card"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={item.kind === "TASK" ? "secondary" : "default"}>
                              {item.kind === "TASK" ? "Task" : "Milestone"}
                            </Badge>
                            <span className="font-mono text-xs text-primary">
                              {item.referenceLabel}
                            </span>
                            {item.href ? (
                              <Link
                                href={item.href}
                                className="font-medium text-sm hover:text-primary hover:underline"
                              >
                                {item.title}
                              </Link>
                            ) : (
                              <span className="font-medium text-sm">{item.title}</span>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.subtitle} •{" "}
                            {item.hasExplicitDueDate
                              ? `Due ${item.dueDate.slice(0, 10)}`
                              : "No due date set"}
                            {item.assignees.length > 0
                              ? ` • Assigned to: ${item.assignees
                                  .map((a) => a.fullName)
                                  .join(", ")}`
                              : " • Unassigned"}
                          </div>
                          {item.latestSummary && (
                            <div className="text-xs text-foreground">
                              Latest update: &ldquo;{item.latestSummary}&rdquo;
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          {overdue && <Badge variant="destructive">Overdue</Badge>}
                          <Badge variant={item.status === "COMPLETED" ? "success" : "outline"}>
                            {item.status.replace(/_/g, " ")}
                          </Badge>
                        </div>
                      </div>

                      {/* Progress Bar */}
                      <div className="mt-3 flex items-center gap-3">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-secondary">
                          <div
                            className={`h-full transition-all ${
                              item.status === "COMPLETED"
                                ? "bg-emerald-600"
                                : overdue
                                  ? "bg-destructive"
                                  : "bg-primary"
                            }`}
                            style={{ width: `${item.progressPercent}%` }}
                          />
                        </div>
                        <span className="w-10 text-right font-mono text-xs font-medium">
                          {item.progressPercent}%
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* 2. BY PERSON (INDIVIDUAL TASK & WORK PROGRESS) VIEW */}
      {viewMode === "BY_PERSON" && (
        <div className="grid gap-4 lg:grid-cols-2">
          {byPerson.length === 0 ? (
            <Card className="lg:col-span-2">
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No assigned tasks or milestones match your filters.
              </CardContent>
            </Card>
          ) : (
            byPerson.map((group) => (
              <Card key={group.personId}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle>{group.personName}</CardTitle>
                      <CardDescription>
                        {group.completedCount} / {group.items.length} completed
                        {group.overdueCount > 0 ? ` • ${group.overdueCount} overdue` : ""}
                      </CardDescription>
                    </div>
                    <Badge
                      variant={
                        group.avgProgress === 100
                          ? "success"
                          : group.overdueCount > 0
                            ? "destructive"
                            : "default"
                      }
                    >
                      {group.avgProgress}% avg
                    </Badge>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${group.avgProgress}%` }}
                    />
                  </div>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {group.items.map((item) => {
                    const overdue =
                      item.hasExplicitDueDate &&
                      item.dueDate.slice(0, 10) < todayIso &&
                      item.status !== "COMPLETED";
                    return (
                      <div
                        key={`${group.personId}-${item.kind}-${item.id}`}
                        className="rounded-md border border-border p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <Badge variant={item.kind === "TASK" ? "secondary" : "default"}>
                              {item.kind === "TASK" ? "Task" : "Milestone"}
                            </Badge>
                            {item.href ? (
                              <Link
                                href={item.href}
                                className="font-medium hover:text-primary hover:underline"
                              >
                                {item.title}
                              </Link>
                            ) : (
                              <span className="font-medium">{item.title}</span>
                            )}
                          </div>
                          <span className="font-mono font-semibold">{item.progressPercent}%</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
                          <span>
                            {item.referenceLabel} •{" "}
                            {item.hasExplicitDueDate
                              ? `Due ${item.dueDate.slice(0, 10)}`
                              : "Unscheduled"}
                          </span>
                          <span className={overdue ? "font-semibold text-destructive" : ""}>
                            {overdue ? "Overdue • " : ""}
                            {item.status.replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                          <div
                            className={`h-full ${
                              item.status === "COMPLETED"
                                ? "bg-emerald-600"
                                : overdue
                                  ? "bg-destructive"
                                  : "bg-primary"
                            }`}
                            style={{ width: `${item.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* 3. CALENDAR VIEW */}
      {viewMode === "CALENDAR" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {byMonth.map(([month, items]) => (
            <Card key={month}>
              <CardHeader>
                <CardTitle>{month}</CardTitle>
                <CardDescription>{items.length} scheduled item(s)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {items.map((item) => (
                  <div
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center justify-between rounded border border-border p-2"
                  >
                    <div>
                      <div className="font-medium">
                        {item.href ? (
                          <Link href={item.href} className="hover:text-primary hover:underline">
                            {item.title}
                          </Link>
                        ) : (
                          item.title
                        )}
                      </div>
                      <div className="text-muted-foreground">
                        {item.dueDate.slice(0, 10)} • {item.referenceLabel} •{" "}
                        {item.assignees.map((a) => a.fullName).join(", ") || "Unassigned"}
                      </div>
                    </div>
                    <Badge variant="outline">{item.progressPercent}%</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 4. LIST VIEW */}
      {viewMode === "LIST" && (
        <Card>
          <CardContent className="overflow-x-auto pt-5">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border uppercase text-muted-foreground">
                  <th className="py-2 pr-3">Type / Ref</th>
                  <th className="py-2 pr-3">Item</th>
                  <th className="py-2 pr-3">Assigned To</th>
                  <th className="py-2 pr-3">Due Date</th>
                  <th className="py-2 pr-3">Progress</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((item) => (
                  <tr key={`${item.kind}-${item.id}`}>
                    <td className="py-2.5 pr-3">
                      <Badge variant={item.kind === "TASK" ? "secondary" : "default"}>
                        {item.kind === "TASK" ? "Task" : "Milestone"}
                      </Badge>
                      <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                        {item.referenceLabel}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-medium">
                      {item.href ? (
                        <Link href={item.href} className="hover:text-primary hover:underline">
                          {item.title}
                        </Link>
                      ) : (
                        item.title
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {item.assignees.map((a) => a.fullName).join(", ") || "—"}
                    </td>
                    <td className="py-2.5 pr-3">
                      {item.hasExplicitDueDate ? item.dueDate.slice(0, 10) : "—"}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full bg-primary"
                            style={{ width: `${item.progressPercent}%` }}
                          />
                        </div>
                        <span className="font-mono">{item.progressPercent}%</span>
                      </div>
                    </td>
                    <td className="py-2.5">
                      {item.kind === "MILESTONE" && canManage ? (
                        <select
                          className="rounded border border-input bg-card px-1.5 py-0.5 text-xs"
                          value={item.status}
                          onChange={(e) => handleStatusChange(item.id, e.target.value)}
                        >
                          {MILESTONE_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge variant="outline">{item.status.replace(/_/g, " ")}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* 5. KANBAN VIEW */}
      {viewMode === "KANBAN" && (
        <div className="grid gap-4 md:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => {
            const colItems = filtered.filter((i) => i.kanbanColumn === col.key);
            return (
              <Card key={col.key} className="bg-muted/30">
                <CardHeader className="p-3">
                  <CardTitle className="text-xs uppercase">
                    {col.label} ({colItems.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 p-3 pt-0">
                  {colItems.map((item) => (
                    <div
                      key={`${item.kind}-${item.id}`}
                      className="rounded-md border border-border bg-card p-2.5 text-xs shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[10px] text-primary">
                          {item.referenceLabel}
                        </span>
                        <span className="font-mono text-[10px] font-semibold">
                          {item.progressPercent}%
                        </span>
                      </div>
                      <div className="mt-0.5 font-medium">
                        {item.href ? (
                          <Link href={item.href} className="hover:underline">
                            {item.title}
                          </Link>
                        ) : (
                          item.title
                        )}
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {item.assignees.map((a) => a.fullName).join(", ") || "Unassigned"}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
