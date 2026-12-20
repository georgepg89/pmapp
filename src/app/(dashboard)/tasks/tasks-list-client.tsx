"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, Plus, RotateCcw, Trash2, UserCheck, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createTaskAction,
  deleteTaskAction,
  reopenTaskAction,
} from "@/modules/tasks/actions";

export type TaskViewTab = "mine" | "created" | "all";

interface TaskRow {
  id: string;
  referenceNo: string;
  title: string;
  surveyRef: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  confidentiality: string;
  createdById: string;
  createdByName: string;
  assigneeIds: string[];
  assignees: string[];
  latestProgress: number | null;
  latestUpdateSummary: string | null;
  canReopen: boolean;
  canDelete: boolean;
}

export function TasksListClient({
  currentUserId,
  currentUserName,
  initialView,
  tasks,
  surveys,
  teamMembers,
  permissions,
}: {
  currentUserId: string;
  currentUserName: string;
  initialView: TaskViewTab;
  tasks: TaskRow[];
  surveys: Array<{ id: string; referenceNo: string; title: string }>;
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  permissions: string[];
}) {
  const router = useRouter();
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);
  const [viewTab, setViewTab] = React.useState<TaskViewTab>(initialView);
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [quickFilter, setQuickFilter] = React.useState<
    "ALL" | "OPEN" | "DUE_TODAY" | "OVERDUE" | "COMPLETED"
  >("ALL");
  const [assigneeFilter, setAssigneeFilter] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);

  React.useEffect(() => {
    setViewTab(initialView);
    setQuickFilter("ALL");
  }, [initialView]);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [surveyId, setSurveyId] = React.useState("");
  const [priority, setPriority] = React.useState("MEDIUM");
  const [dueDate, setDueDate] = React.useState("");
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [assigneeIds, setAssigneeIds] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [listFeedback, setListFeedback] = React.useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [reopeningId, setReopeningId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const nowIso = new Date().toISOString().slice(0, 10);

  const myAssignedTasks = React.useMemo(
    () => tasks.filter((t) => t.assigneeIds.includes(currentUserId)),
    [tasks, currentUserId]
  );

  const createdByMeTasks = React.useMemo(
    () => tasks.filter((t) => t.createdById === currentUserId),
    [tasks, currentUserId]
  );

  const scopedTasks = React.useMemo(() => {
    if (viewTab === "mine") return myAssignedTasks;
    if (viewTab === "created") return createdByMeTasks;
    return tasks;
  }, [viewTab, myAssignedTasks, createdByMeTasks, tasks]);

  const tabStats = React.useMemo(() => {
    let total = 0;
    let open = 0;
    let dueToday = 0;
    let overdue = 0;
    let completed = 0;
    for (const t of scopedTasks) {
      total += 1;
      if (t.status === "COMPLETED") {
        completed += 1;
        continue;
      }
      if (t.status === "CANCELLED") continue;
      open += 1;
      const d = t.dueDate?.slice(0, 10);
      if (d) {
        if (d < nowIso) overdue += 1;
        else if (d === nowIso) dueToday += 1;
      }
    }
    return { total, open, dueToday, overdue, completed };
  }, [scopedTasks, nowIso]);

  const filtered = scopedTasks.filter((t) => {
    if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
    if (quickFilter !== "ALL") {
      const isClosed = t.status === "COMPLETED" || t.status === "CANCELLED";
      const d = t.dueDate?.slice(0, 10);
      if (quickFilter === "OPEN" && isClosed) return false;
      if (quickFilter === "COMPLETED" && t.status !== "COMPLETED") return false;
      if (quickFilter === "DUE_TODAY" && (isClosed || d !== nowIso)) return false;
      if (quickFilter === "OVERDUE" && (isClosed || !d || d >= nowIso)) return false;
    }
    if (viewTab === "all" && assigneeFilter !== "ALL") {
      if (assigneeFilter === "UNASSIGNED" && t.assigneeIds.length > 0) return false;
      if (assigneeFilter !== "UNASSIGNED" && !t.assigneeIds.includes(assigneeFilter)) {
        return false;
      }
    }
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.referenceNo.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      (t.surveyRef ?? "").toLowerCase().includes(q) ||
      t.assignees.some((a) => a.toLowerCase().includes(q))
    );
  });

  function switchView(next: TaskViewTab) {
    setViewTab(next);
    setQuickFilter("ALL");
    if (next !== "all") setAssigneeFilter("ALL");
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await createTaskAction({
      title,
      description,
      surveyId: surveyId || null,
      priority,
      dueDate: dueDate || null,
      confidentiality,
      assigneeIds: permSet.has("task:assign") ? assigneeIds : [],
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    setShowCreate(false);
    setTitle("");
    setDescription("");
    setAssigneeIds([]);
    router.push(`/tasks/${res.data.id}`);
    router.refresh();
  }

  async function handleReopenTask(task: TaskRow) {
    const reason = window.prompt(
      `Reopen completed task ${task.referenceNo} — "${task.title}"?\n\nEnter a brief reason for reopening:`
    );
    if (reason === null) return;
    const trimmed = reason.trim();
    if (trimmed.length < 3) {
      setListFeedback({
        type: "err",
        text: "Please enter a brief reason (at least 3 characters) to reopen the task.",
      });
      return;
    }

    setReopeningId(task.id);
    setListFeedback(null);
    const res = await reopenTaskAction({ taskId: task.id, reason: trimmed });
    setReopeningId(null);

    if (!res.ok) {
      setListFeedback({ type: "err", text: res.error.message });
      return;
    }

    setListFeedback({
      type: "ok",
      text: `Reopened task ${task.referenceNo}.`,
    });
    router.refresh();
  }

  async function handleDeleteTask(task: TaskRow) {
    const confirmed = window.confirm(
      `Delete task ${task.referenceNo} — "${task.title}"?\n\nThis will permanently remove the task, its updates, and its comments. This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeletingId(task.id);
    setListFeedback(null);
    const res = await deleteTaskAction(task.id);
    setDeletingId(null);

    if (!res.ok) {
      setListFeedback({ type: "err", text: res.error.message });
      return;
    }

    setListFeedback({
      type: "ok",
      text: `Deleted task ${res.data.referenceNo}.`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            {viewTab === "mine"
              ? "My Assigned Tasks"
              : viewTab === "created"
                ? "Tasks I Created"
                : "Tasks & Follow-Ups"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {viewTab === "mine"
              ? `Tasks specifically assigned to ${currentUserName} for quick follow-up, progress updates, and ICC/ICCA queries.`
              : "Track survey-linked and standalone tasks, progress updates, reviews, and archival history."}
          </p>
        </div>
        {permSet.has("task:create") && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Create Task"}
          </Button>
        )}
      </div>

      {/* Dedicated View Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => switchView("mine")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
            viewTab === "mine"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "border border-border bg-card text-foreground hover:bg-accent"
          }`}
        >
          <UserCheck className="h-4 w-4" />
          Assigned to Me
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
              viewTab === "mine"
                ? "bg-white/20 text-white"
                : "bg-primary/10 text-primary"
            }`}
          >
            {myAssignedTasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => switchView("created")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
            viewTab === "created"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "border border-border bg-card text-foreground hover:bg-accent"
          }`}
        >
          <Clock className="h-4 w-4" />
          Created by Me
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
              viewTab === "created" ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
            }`}
          >
            {createdByMeTasks.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => switchView("all")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
            viewTab === "all"
              ? "bg-primary text-primary-foreground shadow-sm"
              : "border border-border bg-card text-foreground hover:bg-accent"
          }`}
        >
          <Users className="h-4 w-4" />
          All Team Tasks
          <span
            className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
              viewTab === "all" ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
            }`}
          >
            {tasks.length}
          </span>
        </button>
      </div>

      {/* Overview Summary Strip across My Tasks, Created by Me, and All Team Tasks */}
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => setQuickFilter("ALL")}
          className={`rounded-lg border p-3.5 text-left transition-colors ${
            quickFilter === "ALL"
              ? "border-primary bg-primary/5 ring-1 ring-primary"
              : "border-border bg-card hover:border-primary/40"
          }`}
        >
          <div className="text-xs text-muted-foreground">
            {viewTab === "mine"
              ? "My Total Tasks"
              : viewTab === "created"
                ? "Created Total"
                : "Total Team Tasks"}
          </div>
          <div className="mt-1 text-2xl font-bold">{tabStats.total}</div>
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter(quickFilter === "OPEN" ? "ALL" : "OPEN")}
          className={`rounded-lg border p-3.5 text-left transition-colors ${
            quickFilter === "OPEN"
              ? "border-blue-500 bg-blue-50 ring-1 ring-blue-500"
              : "border-blue-200 bg-blue-50/40 hover:border-blue-400"
          }`}
        >
          <div className="text-xs text-blue-900">Open / Active</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">{tabStats.open}</div>
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter(quickFilter === "DUE_TODAY" ? "ALL" : "DUE_TODAY")}
          className={`rounded-lg border p-3.5 text-left transition-colors ${
            quickFilter === "DUE_TODAY"
              ? "border-amber-500 bg-amber-100/70 ring-1 ring-amber-500"
              : "border-amber-200 bg-amber-50/50 hover:border-amber-400"
          }`}
        >
          <div className="text-xs text-amber-900">Due Today</div>
          <div className="mt-1 text-2xl font-bold text-amber-800">{tabStats.dueToday}</div>
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter(quickFilter === "OVERDUE" ? "ALL" : "OVERDUE")}
          className={`rounded-lg border p-3.5 text-left transition-colors ${
            quickFilter === "OVERDUE"
              ? "border-red-500 bg-red-100/70 ring-1 ring-red-500"
              : "border-red-200 bg-red-50/50 hover:border-red-400"
          }`}
        >
          <div className="text-xs text-red-900">Overdue</div>
          <div className="mt-1 text-2xl font-bold text-red-700">{tabStats.overdue}</div>
        </button>

        <button
          type="button"
          onClick={() => setQuickFilter(quickFilter === "COMPLETED" ? "ALL" : "COMPLETED")}
          className={`col-span-2 rounded-lg border p-3.5 text-left transition-colors sm:col-span-1 ${
            quickFilter === "COMPLETED"
              ? "border-emerald-500 bg-emerald-100/70 ring-1 ring-emerald-500"
              : "border-emerald-200 bg-emerald-50/50 hover:border-emerald-400"
          }`}
        >
          <div className="flex items-center gap-1 text-xs text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5" /> Completed
          </div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{tabStats.completed}</div>
        </button>
      </div>

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle>New Task</CardTitle>
            <CardDescription>Assigns reference number (TSK-YYYY-NNNN) and notifies assignees.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-3">
              {feedback && (
                <div className="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700 md:col-span-3">
                  {feedback}
                </div>
              )}
              <Input
                required
                className="md:col-span-2"
                placeholder="Task Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={surveyId}
                onChange={(e) => setSurveyId(e.target.value)}
              >
                <option value="">Standalone Task (No Survey)</option>
                {surveys.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.referenceNo} — {s.title}
                  </option>
                ))}
              </select>
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="CRITICAL">Critical</option>
              </select>
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={confidentiality}
                onChange={(e) => setConfidentiality(e.target.value)}
              >
                <option value="GENERAL">General</option>
                <option value="INTERNAL">Internal</option>
                <option value="CONFIDENTIAL">Confidential</option>
                <option value="HIGHLY_CONFIDENTIAL">Highly Confidential</option>
              </select>
              <textarea
                rows={2}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm md:col-span-3"
                placeholder="Task description and deliverables..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              {permSet.has("task:assign") && (
                <div className="space-y-1.5 md:col-span-3">
                  <label className="text-xs font-medium text-muted-foreground">Assignees</label>
                  <div className="flex flex-wrap gap-2">
                    {teamMembers.map((m) => {
                      const active = assigneeIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setAssigneeIds((prev) =>
                              prev.includes(m.id)
                                ? prev.filter((id) => id !== m.id)
                                : [...prev, m.id]
                            )
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card hover:bg-accent"
                          }`}
                        >
                          {m.fullName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="md:col-span-3">
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Create Task"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        {listFeedback && (
          <div className="px-6 pt-4">
            <div
              className={`rounded-md border px-3 py-2 text-xs font-medium ${
                listFeedback.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {listFeedback.text}
            </div>
          </div>
        )}
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              {viewTab === "mine"
                ? `My Assigned Tasks (${filtered.length})`
                : viewTab === "created"
                  ? `Tasks Created by Me (${filtered.length})`
                  : `All Team Tasks (${filtered.length})`}
            </CardTitle>
            <CardDescription>
              {viewTab === "mine"
                ? "Click Follow Up to post progress updates or ask ICC / ICCA for assistance."
                : "Completed tasks are retained permanently in historical records."}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {viewTab === "all" && (
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={assigneeFilter}
                onChange={(e) => setAssigneeFilter(e.target.value)}
              >
                <option value="ALL">All Assignees</option>
                <option value={currentUserId}>Assigned to Me</option>
                <option value="UNASSIGNED">Unassigned</option>
                {teamMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName} ({m.loginId})
                  </option>
                ))}
              </select>
            )}
            <select
              className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="OPEN">Open</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="AWAITING_RESPONSE">Awaiting Response</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="COMPLETED">Completed</option>
              <option value="REOPENED">Reopened</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <Input
              className="w-52"
              placeholder="Filter tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {viewTab === "mine"
                ? "No tasks are currently assigned to you matching these filters."
                : "No tasks match your current filters."}
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="py-2 pr-4">Task ID</th>
                  <th className="py-2 pr-4">Title &amp; Latest Update</th>
                  {viewTab !== "mine" && <th className="py-2 pr-4">Assignees</th>}
                  <th className="py-2 pr-4">Priority</th>
                  <th className="py-2 pr-4">Due Date</th>
                  <th className="py-2 pr-4">Progress &amp; Status</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((t) => {
                  const isOverdue =
                    t.dueDate &&
                    t.dueDate.slice(0, 10) < nowIso &&
                    t.status !== "COMPLETED" &&
                    t.status !== "CANCELLED";
                  const isDueToday =
                    t.dueDate &&
                    t.dueDate.slice(0, 10) === nowIso &&
                    t.status !== "COMPLETED" &&
                    t.status !== "CANCELLED";
                  return (
                    <tr key={t.id} className="hover:bg-muted/40">
                      <td className="py-2.5 pr-4 font-mono text-xs font-medium">{t.referenceNo}</td>
                      <td className="py-2.5 pr-4">
                        <div className="font-medium">{t.title}</div>
                        <div className="text-xs text-muted-foreground">
                          {t.surveyRef ? `Survey: ${t.surveyRef} • ` : ""}
                          Assigned by {t.createdByName}
                        </div>
                        {t.latestUpdateSummary && (
                          <div className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
                            Latest: {t.latestUpdateSummary}
                          </div>
                        )}
                      </td>
                      {viewTab !== "mine" && (
                        <td className="py-2.5 pr-4 text-xs">
                          {t.assignees.length > 0 ? t.assignees.join(", ") : "Unassigned"}
                        </td>
                      )}
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant={
                            t.priority === "CRITICAL" || t.priority === "HIGH"
                              ? "destructive"
                              : "secondary"
                          }
                        >
                          {t.priority}
                        </Badge>
                      </td>
                      <td className="py-2.5 pr-4 text-xs">
                        {t.dueDate ? (
                          <span
                            className={
                              isOverdue
                                ? "font-semibold text-destructive"
                                : isDueToday
                                  ? "font-semibold text-amber-700"
                                  : ""
                            }
                          >
                            {t.dueDate.slice(0, 10)}{" "}
                            {isOverdue ? "(Overdue)" : isDueToday ? "(Due Today)" : ""}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="space-y-1">
                          <Badge variant={t.status === "COMPLETED" ? "success" : "outline"}>
                            {t.status.replace(/_/g, " ")}
                          </Badge>
                          {t.latestProgress != null && (
                            <div className="flex items-center gap-1.5">
                              <div className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
                                <div
                                  className="h-full bg-primary"
                                  style={{ width: `${Math.min(100, Math.max(0, t.latestProgress))}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-muted-foreground">
                                {t.latestProgress}%
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <Link
                            href={`/tasks/${t.id}`}
                            className="inline-flex items-center rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground"
                          >
                            {t.status === "COMPLETED" || t.status === "CANCELLED"
                              ? "View →"
                              : viewTab === "mine"
                                ? "Follow Up →"
                                : "View →"}
                          </Link>
                          {t.status === "COMPLETED" && t.canReopen && (
                            <button
                              type="button"
                              disabled={reopeningId === t.id}
                              onClick={() => handleReopenTask(t)}
                              title="Reopen completed task"
                              className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 hover:bg-amber-600 hover:text-white disabled:opacity-50"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              {reopeningId === t.id ? "Reopening..." : "Reopen"}
                            </button>
                          )}
                          {t.canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === t.id}
                              onClick={() => handleDeleteTask(t)}
                              title="Delete task"
                              className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-600 hover:text-white disabled:opacity-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {deletingId === t.id ? "Deleting..." : "Delete"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
