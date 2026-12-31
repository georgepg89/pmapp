"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Calendar, Pencil, RotateCcw, Trash2, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTimeIST } from "@/lib/utils";
import {
  addTaskCommentAction,
  deleteTaskAction,
  editTaskAction,
  editTaskCommentAction,
  postTaskUpdateAction,
  reassignTaskAction,
  reopenTaskAction,
} from "@/modules/tasks/actions";

export function TaskDetailClient({
  task,
  permissions,
  teamMembers = [],
  assignableUsers = [],
  surveys = [],
  canEdit = false,
  canReassign = false,
  canReopen = false,
  canDelete = false,
}: {
  task: {
    id: string;
    referenceNo: string;
    title: string;
    description: string | null;
    status: string;
    priority: string;
    dueDate: string | null;
    confidentiality: string;
    reopenReason: string | null;
    survey: { id: string; referenceNo: string; title: string } | null;
    assignees: Array<{ id: string; fullName: string }>;
    updates: Array<{
      id: string;
      authorName: string;
      previousStatus: string | null;
      newStatus: string | null;
      progressPercent: number | null;
      summary: string;
      createdAt: string;
    }>;
    comments: Array<{
      id: string;
      authorName: string;
      body: string;
      isClarificationRequest: boolean;
      createdAt: string;
      isEdited?: boolean;
      canEdit?: boolean;
    }>;
  };
  permissions: string[];
  teamMembers?: Array<{ id: string; fullName: string; roleLabel: string }>;
  assignableUsers?: Array<{ id: string; fullName: string; roleLabel: string }>;
  surveys?: Array<{ id: string; referenceNo: string; title: string }>;
  canEdit?: boolean;
  canReassign?: boolean;
  canReopen?: boolean;
  canDelete?: boolean;
}) {
  const router = useRouter();
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);

  const [newStatus, setNewStatus] = React.useState(task.status);
  const [progressPercent, setProgressPercent] = React.useState("");
  const [summary, setSummary] = React.useState("");
  const [commentBody, setCommentBody] = React.useState("");
  const [targetUserId, setTargetUserId] = React.useState("");
  const [isClarification, setIsClarification] = React.useState(false);
  const [editingCommentId, setEditingCommentId] = React.useState<string | null>(null);
  const [editingCommentBody, setEditingCommentBody] = React.useState("");
  const [savingCommentEdit, setSavingCommentEdit] = React.useState(false);
  const [reopenReason, setReopenReason] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [showReassign, setShowReassign] = React.useState(false);
  const [reassignIds, setReassignIds] = React.useState<string[]>(() =>
    task.assignees.map((a) => a.id)
  );
  const [newDueDate, setNewDueDate] = React.useState(() =>
    task.dueDate ? task.dueDate.slice(0, 10) : ""
  );
  const [reassignNote, setReassignNote] = React.useState("");
  const [savingReassign, setSavingReassign] = React.useState(false);
  const [showEditTask, setShowEditTask] = React.useState(false);
  const [editTitle, setEditTitle] = React.useState(task.title);
  const [editDescription, setEditDescription] = React.useState(task.description ?? "");
  const [editPriority, setEditPriority] = React.useState(task.priority);
  const [editDueDate, setEditDueDate] = React.useState(() =>
    task.dueDate ? task.dueDate.slice(0, 10) : ""
  );
  const [editSurveyId, setEditSurveyId] = React.useState(task.survey?.id ?? "");
  const [editConfidentiality, setEditConfidentiality] = React.useState(task.confidentiality);
  const [savingTaskEdit, setSavingTaskEdit] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  function openEditTaskForm() {
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditPriority(task.priority);
    setEditDueDate(task.dueDate ? task.dueDate.slice(0, 10) : "");
    setEditSurveyId(task.survey?.id ?? "");
    setEditConfidentiality(task.confidentiality);
    setShowEditTask((v) => !v);
  }

  async function handleSaveTaskEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editTitle.trim()) {
      setFeedback({ type: "err", text: "Task title cannot be empty." });
      return;
    }
    setSavingTaskEdit(true);
    setFeedback(null);
    const res = await editTaskAction({
      taskId: task.id,
      title: editTitle.trim(),
      description: editDescription.trim(),
      priority: editPriority,
      dueDate: editDueDate || null,
      surveyId: editSurveyId || null,
      confidentiality: editConfidentiality,
    });
    setSavingTaskEdit(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setShowEditTask(false);
    setFeedback({ type: "ok", text: "✓ Task details updated." });
    router.refresh();
  }

  async function handleReassign(e: React.FormEvent) {
    e.preventDefault();
    if (reassignIds.length === 0) {
      setFeedback({ type: "err", text: "Please select at least one user to assign." });
      return;
    }
    setSavingReassign(true);
    setFeedback(null);
    const res = await reassignTaskAction({
      taskId: task.id,
      assigneeIds: reassignIds,
      dueDate: newDueDate || null,
      note: reassignNote,
    });
    setSavingReassign(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setShowReassign(false);
    setReassignNote("");
    setFeedback({
      type: "ok",
      text: "✓ Task reassigned and due date updated! The assigned team member(s) have been notified.",
    });
    router.refresh();
  }

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await postTaskUpdateAction({
      taskId: task.id,
      newStatus,
      progressPercent: progressPercent ? Number(progressPercent) : null,
      summary,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setSummary("");
    setFeedback({ type: "ok", text: "Progress update recorded." });
    router.refresh();
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await addTaskCommentAction({
      taskId: task.id,
      targetUserId: targetUserId || null,
      body: commentBody,
      isClarificationRequest: isClarification,
      confidentiality: task.confidentiality,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    const targetPerson = teamMembers.find((m) => m.id === targetUserId);
    setCommentBody("");
    setTargetUserId("");
    setIsClarification(false);
    setFeedback({
      type: "ok",
      text: targetPerson
        ? `Query/comment sent directly to ${targetPerson.fullName}${isClarification ? " (and ICC, ICCA & ADMIN)" : ""}.`
        : isClarification
          ? "Urgent query posted — ICC, ICCA & ADMIN have been alerted to assist."
          : "Query/comment posted — ICC, ICCA and task members have been notified.",
    });
    router.refresh();
  }

  async function handleSaveCommentEdit(commentId: string) {
    if (!editingCommentBody.trim()) return;
    setSavingCommentEdit(true);
    setFeedback(null);
    const res = await editTaskCommentAction({
      commentId,
      body: editingCommentBody.trim(),
    });
    setSavingCommentEdit(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setEditingCommentId(null);
    setEditingCommentBody("");
    setFeedback({ type: "ok", text: "✓ Comment updated." });
    router.refresh();
  }

  async function handleReopen(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await reopenTaskAction({ taskId: task.id, reason: reopenReason });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setReopenReason("");
    setFeedback({ type: "ok", text: "Task reopened with audit reason." });
    router.refresh();
  }

  async function handleDelete() {
    const confirmed = window.confirm(
      `Delete task ${task.referenceNo} — "${task.title}"?\n\nThis will permanently remove the task, its updates, and its comments. This action cannot be undone.`
    );
    if (!confirmed) return;

    setDeleting(true);
    setFeedback(null);
    const res = await deleteTaskAction(task.id);
    setDeleting(false);

    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }

    router.push("/tasks");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            href="/tasks"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Tasks
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">
            <span className="font-mono text-base text-primary">{task.referenceNo}</span>{" "}
            {task.title}
          </h1>
          {task.survey && (
            <p className="text-xs text-muted-foreground">
              Linked Survey:{" "}
              <Link href={`/surveys/${task.survey.id}`} className="text-primary hover:underline">
                {task.survey.referenceNo} — {task.survey.title}
              </Link>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={task.status === "COMPLETED" ? "success" : "outline"}>
            {task.status}
          </Badge>
          <Badge variant="secondary">{task.priority}</Badge>
          <Badge variant="outline">{task.confidentiality}</Badge>
          {canDelete && (
            <Button
              type="button"
              size="sm"
              variant="destructive"
              disabled={deleting}
              onClick={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deleting ? "Deleting..." : "Delete Task"}
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-md border p-3 text-sm ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <CardTitle>Task Progress &amp; Status</CardTitle>
              {canEdit && task.status !== "COMPLETED" && (
                <button
                  type="button"
                  onClick={openEditTaskForm}
                  className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-primary hover:bg-accent"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  {showEditTask ? "Cancel Edit" : "Edit Task"}
                </button>
              )}
            </div>
            {showEditTask && canEdit && task.status !== "COMPLETED" ? (
              <form
                onSubmit={handleSaveTaskEdit}
                className="mt-3 space-y-3 rounded-md border border-border bg-muted/30 p-3"
              >
                <div className="text-xs font-semibold text-foreground">Edit Task Details</div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Task Title *
                  </label>
                  <Input
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    placeholder="Task title"
                    className="h-9 bg-card text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground">
                    Task Description / Instructions
                  </label>
                  <textarea
                    rows={4}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="Describe task details and instructions..."
                    className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm text-foreground"
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Priority
                    </label>
                    <select
                      value={editPriority}
                      onChange={(e) => setEditPriority(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Due Date
                    </label>
                    <Input
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                      className="h-9 bg-card text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Linked Venue (optional)
                    </label>
                    <select
                      value={editSurveyId}
                      onChange={(e) => setEditSurveyId(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs"
                    >
                      <option value="">No Venue Linked (General)</option>
                      {surveys.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.referenceNo} — {s.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-muted-foreground">
                      Visibility
                    </label>
                    <select
                      value={editConfidentiality}
                      onChange={(e) => setEditConfidentiality(e.target.value)}
                      className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-xs"
                    >
                      <option value="GENERAL">General (All Team)</option>
                      <option value="INTERNAL">Internal (All Team)</option>
                      <option value="CONFIDENTIAL">Confidential (Assigned &amp; Admins Only)</option>
                      <option value="HIGHLY_CONFIDENTIAL">Highly Confidential</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button type="submit" size="sm" disabled={savingTaskEdit}>
                    {savingTaskEdit ? "Saving..." : "Save Changes"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowEditTask(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <CardDescription className="whitespace-pre-wrap">
                {task.description ?? "No description provided."}
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <div>
                Assignees:{" "}
                <strong className="text-foreground">
                  {task.assignees.map((a) => a.fullName).join(", ") || "None"}
                </strong>{" "}
                • Due:{" "}
                <strong className="text-foreground">
                  {task.dueDate ? task.dueDate.slice(0, 10) : "Unscheduled"}
                </strong>
              </div>
              {canReassign && (
                <button
                  type="button"
                  onClick={() => {
                    setReassignIds(task.assignees.map((a) => a.id));
                    setNewDueDate(task.dueDate ? task.dueDate.slice(0, 10) : "");
                    setShowReassign((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  {showReassign ? "Cancel" : "Reassign / Due Date"}
                </button>
              )}
            </div>

            {showReassign && canReassign && (
              <form
                onSubmit={handleReassign}
                className="space-y-3 rounded-md border border-blue-200 bg-blue-50/50 p-3"
              >
                <div className="text-xs font-semibold text-blue-950">
                  Reassign Task &amp; Update Due Date
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-medium text-blue-900">
                    Select Assignee(s) *
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {assignableUsers.map((u) => {
                      const active = reassignIds.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() =>
                            setReassignIds((prev) =>
                              prev.includes(u.id)
                                ? prev.filter((id) => id !== u.id)
                                : [...prev, u.id]
                            )
                          }
                          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-white text-foreground hover:bg-accent"
                          }`}
                        >
                          {active ? "✓ " : ""}
                          {u.fullName}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="flex items-center gap-1 text-[11px] font-medium text-blue-900">
                      <Calendar className="h-3 w-3" /> New Due Date
                    </label>
                    <Input
                      type="date"
                      value={newDueDate}
                      onChange={(e) => setNewDueDate(e.target.value)}
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-blue-900">
                      Note / Reason (optional)
                    </label>
                    <Input
                      placeholder="e.g. Handing over for follow-up..."
                      value={reassignNote}
                      onChange={(e) => setReassignNote(e.target.value)}
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="submit" size="sm" disabled={savingReassign}>
                    <UserPlus className="h-3.5 w-3.5" />
                    {savingReassign ? "Saving..." : "Save Reassignment"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowReassign(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}

            {task.status === "COMPLETED" && canReopen ? (
              <form onSubmit={handleReopen} className="space-y-2 border-t pt-3">
                <p className="text-xs font-medium text-amber-800">
                  This task is completed. Reopening requires a documented reason.
                </p>
                <div className="flex gap-2">
                  <Input
                    required
                    placeholder="Reason for reopening..."
                    value={reopenReason}
                    onChange={(e) => setReopenReason(e.target.value)}
                  />
                  <Button type="submit" size="sm" variant="outline">
                    <RotateCcw className="h-3.5 w-3.5" /> Reopen
                  </Button>
                </div>
              </form>
            ) : (
              task.status !== "COMPLETED" &&
              canEdit && (
                <form onSubmit={handleUpdate} className="space-y-3 border-t pt-3">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                    >
                      <option value="OPEN">Open</option>
                      <option value="ASSIGNED">Assigned</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="AWAITING_RESPONSE">Awaiting Response</option>
                      <option value="UNDER_REVIEW">Under Review</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Progress %"
                      value={progressPercent}
                      onChange={(e) => setProgressPercent(e.target.value)}
                    />
                  </div>
                  <Input
                    required
                    placeholder="Progress update summary *"
                    value={summary}
                    onChange={(e) => setSummary(e.target.value)}
                  />
                  <Button type="submit" size="sm">
                    Post Progress Update
                  </Button>
                </form>
              )
            )}

            <div className="space-y-2 border-t pt-3 text-xs">
              <div className="font-semibold uppercase text-muted-foreground">Update Log</div>
              {task.updates.map((u) => (
                <div key={u.id} className="rounded-md bg-muted/40 p-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">
                      {u.authorName}{" "}
                      {u.newStatus && u.newStatus !== u.previousStatus
                        ? `(${u.previousStatus} → ${u.newStatus})`
                        : ""}
                      {u.progressPercent != null ? ` • ${u.progressPercent}%` : ""}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      {formatDateTimeIST(u.createdAt)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-foreground">{u.summary}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Task Queries, Discussions &amp; ICC/ICCA Help</CardTitle>
            <CardDescription>
              Send a query to a specific team member or leave it on default to alert task members, ICC &amp; ICCA.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {canEdit && (
              <form onSubmit={handleComment} className="space-y-2.5">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
                  <label
                    htmlFor="comment-target-user"
                    className="shrink-0 text-xs font-medium text-muted-foreground"
                  >
                    Send / Notify:
                  </label>
                  <select
                    id="comment-target-user"
                    className="h-8 w-full rounded-md border border-input bg-card px-2 text-xs sm:max-w-xs"
                    value={targetUserId}
                    onChange={(e) => setTargetUserId(e.target.value)}
                  >
                    <option value="">All Task Members + ICC &amp; ICCA (Default)</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                        {m.roleLabel ? ` (${m.roleLabel})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
                <textarea
                  required
                  rows={2}
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                  placeholder={
                    targetUserId
                      ? "Write your question or message for the selected user..."
                      : "Ask a query about this task or post an update (ICC & ICCA will be alerted)..."
                  }
                  value={commentBody}
                  onChange={(e) => setCommentBody(e.target.value)}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-amber-800">
                    <input
                      type="checkbox"
                      checked={isClarification}
                      onChange={(e) => setIsClarification(e.target.checked)}
                    />
                    Flag as urgent query / request assistance from ICC &amp; ICCA
                  </label>
                  <Button type="submit" size="sm">
                    Send Query / Comment
                  </Button>
                </div>
              </form>
            )}

            <div className="space-y-2 border-t pt-3 text-xs">
              {task.comments.length === 0 ? (
                <p className="text-muted-foreground">No discussion messages yet.</p>
              ) : (
                task.comments.map((c) => {
                  const isEditingThis = editingCommentId === c.id;
                  return (
                    <div key={c.id} className="rounded-md border border-border p-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">{c.authorName}</span>
                        <div className="flex items-center gap-2">
                          {c.isClarificationRequest && (
                            <Badge variant="warning">Clarification Request</Badge>
                          )}
                          <span className="font-mono text-[10px] text-muted-foreground">
                            {formatDateTimeIST(c.createdAt)}
                            {c.isEdited ? " (edited)" : ""}
                          </span>
                          {c.canEdit && !isEditingThis && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(c.id);
                                setEditingCommentBody(c.body);
                              }}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10"
                            >
                              <Pencil className="h-3 w-3" /> Edit
                            </button>
                          )}
                        </div>
                      </div>
                      {isEditingThis ? (
                        <div className="mt-2 space-y-2">
                          <textarea
                            rows={2}
                            className="w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm"
                            value={editingCommentBody}
                            onChange={(e) => setEditingCommentBody(e.target.value)}
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={savingCommentEdit || !editingCommentBody.trim()}
                              onClick={() => handleSaveCommentEdit(c.id)}
                            >
                              {savingCommentEdit ? "Saving..." : "Save"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setEditingCommentId(null);
                                setEditingCommentBody("");
                              }}
                            >
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 whitespace-pre-wrap text-sm">{c.body}</p>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
