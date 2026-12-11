"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Calendar, Columns3, GanttChartSquare, List, Plus } from "lucide-react";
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

const KANBAN_STATUSES = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "ON_HOLD",
  "DELAYED",
  "COMPLETED",
] as const;

export function TimelineWorkspaceClient({
  milestones,
  surveys,
  teamMembers,
  canManage,
}: {
  milestones: MilestoneView[];
  surveys: Array<{ id: string; referenceNo: string; title: string }>;
  teamMembers: Array<{ id: string; fullName: string }>;
  canManage: boolean;
}) {
  const router = useRouter();
  const [viewMode, setViewMode] = React.useState<"TIMELINE" | "CALENDAR" | "LIST" | "KANBAN">(
    "TIMELINE"
  );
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

  const filtered = milestones.filter((m) => {
    if (surveyFilter !== "ALL" && m.surveyId !== surveyFilter) return false;
    if (personFilter !== "ALL" && m.assignedToId !== personFilter) return false;
    if (statusFilter !== "ALL" && m.status !== statusFilter) return false;
    return true;
  });

  // Group by YYYY-MM for Calendar view
  const byMonth = React.useMemo(() => {
    const map = new Map<string, MilestoneView[]>();
    for (const m of filtered) {
      const monthKey = m.dueDate.slice(0, 7);
      map.set(monthKey, [...(map.get(monthKey) ?? []), m]);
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
          <h1 className="text-2xl font-semibold tracking-tight">Timeline & Milestones</h1>
          <p className="text-sm text-muted-foreground">
            Track survey inspections, research, negotiations, and cost approval milestones.
          </p>
        </div>
        {canManage && surveys.length > 0 && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Add Milestone"}
          </Button>
        )}
      </div>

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
                <option value="Inspection">Inspection</option>
                <option value="Research">Research</option>
                <option value="Negotiation">Negotiation</option>
                <option value="Cost Approval">Cost Approval</option>
                <option value="Project Delivery">Project Delivery</option>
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

      {/* View switcher & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-md border border-border bg-card p-1">
          <Button
            size="sm"
            variant={viewMode === "TIMELINE" ? "default" : "ghost"}
            onClick={() => setViewMode("TIMELINE")}
          >
            <GanttChartSquare className="h-3.5 w-3.5" /> Timeline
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
            value={surveyFilter}
            onChange={(e) => setSurveyFilter(e.target.value)}
          >
            <option value="ALL">All Surveys</option>
            {surveys.map((s) => (
              <option key={s.id} value={s.id}>
                {s.referenceNo}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-input bg-card px-2 text-xs"
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
          >
            <option value="ALL">All Owners</option>
            {teamMembers.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.fullName}
              </option>
            ))}
          </select>
          <select
            className="h-9 rounded-md border border-input bg-card px-2 text-xs"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All Statuses</option>
            {KANBAN_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TIMELINE VIEW */}
      {viewMode === "TIMELINE" && (
        <Card>
          <CardHeader>
            <CardTitle>Chronological Milestone Timeline ({filtered.length})</CardTitle>
            <CardDescription>Overdue milestones are highlighted in red.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground">No milestones match your filters.</p>
            ) : (
              <div className="space-y-3 border-l-2 border-primary/30 pl-4">
                {filtered.map((m) => {
                  const overdue =
                    m.dueDate.slice(0, 10) < todayIso && m.status !== "COMPLETED";
                  return (
                    <div
                      key={m.id}
                      className={`rounded-md border p-3 ${
                        overdue ? "border-red-300 bg-red-50/40" : "border-border bg-card"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-mono text-xs text-primary">{m.surveyRef}</span>{" "}
                          <span className="font-medium text-sm">{m.title}</span>
                          <div className="text-xs text-muted-foreground">
                            {m.category} • {m.startDate.slice(0, 10)} → {m.dueDate.slice(0, 10)}
                            {m.assignedToName ? ` • ${m.assignedToName}` : ""}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {overdue && <Badge variant="destructive">Overdue</Badge>}
                          <Badge variant={m.status === "COMPLETED" ? "success" : "outline"}>
                            {m.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* CALENDAR VIEW */}
      {viewMode === "CALENDAR" && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {byMonth.map(([month, items]) => (
            <Card key={month}>
              <CardHeader>
                <CardTitle>{month}</CardTitle>
                <CardDescription>{items.length} scheduled milestone(s)</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {items.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between rounded border border-border p-2"
                  >
                    <div>
                      <div className="font-medium">{m.title}</div>
                      <div className="text-muted-foreground">
                        {m.dueDate.slice(0, 10)} • {m.surveyRef}
                      </div>
                    </div>
                    <Badge variant="outline">{m.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* LIST VIEW */}
      {viewMode === "LIST" && (
        <Card>
          <CardContent className="overflow-x-auto pt-5">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Survey</th>
                  <th className="py-2 pr-4">Milestone</th>
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Due Date</th>
                  <th className="py-2 pr-4">Owner</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-4 font-mono">{m.surveyRef}</td>
                    <td className="py-2.5 pr-4 font-medium">{m.title}</td>
                    <td className="py-2.5 pr-4">{m.category}</td>
                    <td className="py-2.5 pr-4">{m.dueDate.slice(0, 10)}</td>
                    <td className="py-2.5 pr-4">{m.assignedToName ?? "—"}</td>
                    <td className="py-2.5">
                      {canManage ? (
                        <select
                          className="rounded border border-input bg-card px-1.5 py-0.5 text-xs"
                          value={m.status}
                          onChange={(e) => handleStatusChange(m.id, e.target.value)}
                        >
                          {KANBAN_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Badge variant="outline">{m.status}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* KANBAN VIEW */}
      {viewMode === "KANBAN" && (
        <div className="grid gap-4 md:grid-cols-5">
          {KANBAN_STATUSES.map((col) => {
            const colItems = filtered.filter((m) => m.status === col);
            return (
              <Card key={col} className="bg-muted/30">
                <CardHeader className="p-3">
                  <CardTitle className="text-xs uppercase">
                    {col.replace(/_/g, " ")} ({colItems.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 p-3 pt-0">
                  {colItems.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-md border border-border bg-card p-2.5 text-xs shadow-sm"
                    >
                      <div className="font-mono text-[10px] text-primary">{m.surveyRef}</div>
                      <div className="font-medium">{m.title}</div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        Due {m.dueDate.slice(0, 10)}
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
