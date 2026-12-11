"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createTaskAction } from "@/modules/tasks/actions";

interface TaskRow {
  id: string;
  referenceNo: string;
  title: string;
  surveyRef: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  confidentiality: string;
  assignees: string[];
}

export function TasksListClient({
  tasks,
  surveys,
  teamMembers,
  permissions,
}: {
  tasks: TaskRow[];
  surveys: Array<{ id: string; referenceNo: string; title: string }>;
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  permissions: string[];
}) {
  const router = useRouter();
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [search, setSearch] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [surveyId, setSurveyId] = React.useState("");
  const [priority, setPriority] = React.useState("MEDIUM");
  const [dueDate, setDueDate] = React.useState("");
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [assigneeIds, setAssigneeIds] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const nowIso = new Date().toISOString().slice(0, 10);

  const filtered = tasks.filter((t) => {
    if (statusFilter !== "ALL" && t.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      t.referenceNo.toLowerCase().includes(q) ||
      t.title.toLowerCase().includes(q) ||
      (t.surveyRef ?? "").toLowerCase().includes(q)
    );
  });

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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Tasks & Follow-Ups</h1>
          <p className="text-sm text-muted-foreground">
            Track survey-linked and standalone tasks, progress updates, reviews, and archival history.
          </p>
        </div>
        {permSet.has("task:create") && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Create Task"}
          </Button>
        )}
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
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Tasks ({filtered.length})</CardTitle>
            <CardDescription>Completed tasks are retained permanently in historical records.</CardDescription>
          </div>
          <div className="flex gap-2">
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
              className="w-56"
              placeholder="Filter tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                <th className="py-2 pr-4">Task ID</th>
                <th className="py-2 pr-4">Title & Survey</th>
                <th className="py-2 pr-4">Assignees</th>
                <th className="py-2 pr-4">Due Date</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.map((t) => {
                const isOverdue =
                  t.dueDate &&
                  t.dueDate.slice(0, 10) < nowIso &&
                  t.status !== "COMPLETED" &&
                  t.status !== "CANCELLED";
                return (
                  <tr key={t.id} className="hover:bg-muted/40">
                    <td className="py-2.5 pr-4 font-mono text-xs font-medium">{t.referenceNo}</td>
                    <td className="py-2.5 pr-4">
                      <div className="font-medium">{t.title}</div>
                      {t.surveyRef && (
                        <div className="text-xs text-muted-foreground">Survey: {t.surveyRef}</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {t.assignees.length > 0 ? t.assignees.join(", ") : "Unassigned"}
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      {t.dueDate ? (
                        <span className={isOverdue ? "font-semibold text-destructive" : ""}>
                          {t.dueDate.slice(0, 10)} {isOverdue ? "(Overdue)" : ""}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge variant={t.status === "COMPLETED" ? "success" : "outline"}>
                        {t.status}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-right">
                      <Link
                        href={`/tasks/${t.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Open →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
