"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellRing,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  CheckCircle2,
  CheckSquare,
  Clock,
  MapPin,
  MessageSquare,
  Pencil,
  PhoneCall,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTimeIST } from "@/lib/utils";
import {
  addScheduleCommentAction,
  completeScheduleEntryAction,
  createScheduleEntryAction,
  deleteScheduleEntryAction,
  reopenScheduleEntryAction,
  rescheduleScheduleEntryAction,
  respondScheduleInviteAction,
  updateScheduleEntryAction,
} from "@/modules/schedule/actions";

interface ScheduleParticipantItem {
  id: string;
  userId: string;
  fullName: string;
  responseStatus: "PENDING" | "ACCEPTED" | "DECLINED";
  responseNote: string | null;
  respondedAt: string | null;
}

interface ScheduleCommentItem {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

interface ScheduleEntryItem {
  id: string;
  title: string;
  entryType: "APPOINTMENT" | "SITE_VISIT" | "HOTEL_VISIT" | "CALL_MEETING" | "WORK_SCHEDULE";
  location: string;
  startAt: string;
  endAt: string | null;
  notes: string | null;
  survey: { id: string; referenceNo: string; title: string } | null;
  createdById: string;
  createdByName: string;
  completedAt: string | null;
  completedByName: string | null;
  followUpNotes: string | null;
  canComplete: boolean;
  canDelete: boolean;
  participants: ScheduleParticipantItem[];
  comments: ScheduleCommentItem[];
}

const ENTRY_TYPE_LABELS: Record<ScheduleEntryItem["entryType"], string> = {
  APPOINTMENT: "Appointment",
  SITE_VISIT: "Venue Visit",
  HOTEL_VISIT: "Hotel Visit",
  CALL_MEETING: "Joint Call / Meeting",
  WORK_SCHEDULE: "Work Plan / Schedule",
};

const ENTRY_TYPE_STYLES: Record<
  ScheduleEntryItem["entryType"],
  {
    borderClass: string;
    timeBgClass: string;
    timeTextClass: string;
    pillClass: string;
    dotClass: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  SITE_VISIT: {
    borderClass: "border-l-4 border-l-blue-600",
    timeBgClass: "bg-blue-50/90 border-blue-200/80",
    timeTextClass: "text-blue-900",
    pillClass: "bg-blue-600 text-white",
    dotClass: "bg-blue-600",
    Icon: MapPin,
  },
  HOTEL_VISIT: {
    borderClass: "border-l-4 border-l-emerald-600",
    timeBgClass: "bg-emerald-50/90 border-emerald-200/80",
    timeTextClass: "text-emerald-900",
    pillClass: "bg-emerald-600 text-white",
    dotClass: "bg-emerald-600",
    Icon: Building2,
  },
  CALL_MEETING: {
    borderClass: "border-l-4 border-l-amber-500",
    timeBgClass: "bg-amber-50/90 border-amber-200/80",
    timeTextClass: "text-amber-950",
    pillClass: "bg-amber-500 text-white",
    dotClass: "bg-amber-500",
    Icon: PhoneCall,
  },
  APPOINTMENT: {
    borderClass: "border-l-4 border-l-violet-600",
    timeBgClass: "bg-violet-50/90 border-violet-200/80",
    timeTextClass: "text-violet-900",
    pillClass: "bg-violet-600 text-white",
    dotClass: "bg-violet-600",
    Icon: CalendarDays,
  },
  WORK_SCHEDULE: {
    borderClass: "border-l-4 border-l-slate-500",
    timeBgClass: "bg-slate-100/90 border-slate-200/80",
    timeTextClass: "text-slate-900",
    pillClass: "bg-slate-600 text-white",
    dotClass: "bg-slate-500",
    Icon: Briefcase,
  },
};

function formatTimeOnlyIST(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })
    .format(new Date(iso))
    .toUpperCase();
}

function formatDurationLabel(startIso: string, endIso: string | null): string | null {
  if (!endIso) return null;
  const diffMin = Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000);
  if (diffMin <= 0) return null;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs} ${hrs === 1 ? "hr" : "hrs"}`;
  return `${mins} min`;
}

function getIstDateKey(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function toIstDateTimeInput(iso: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}`;
}

function getDefaultIstStartInput(): string {
  return toIstDateTimeInput(new Date(Date.now() + 60 * 60 * 1000).toISOString());
}

function formatIstDayHeading(dateKey: string, todayKey: string, tomorrowKey: string): string {
  const d = new Date(`${dateKey}T12:00:00+05:30`);
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
  if (dateKey === todayKey) return `Today — ${formatted}`;
  if (dateKey === tomorrowKey) return `Tomorrow — ${formatted}`;
  return formatted;
}

interface ScheduleTaskItem {
  id: string;
  referenceNo: string;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  startDate: string | null;
  assigneeIds: string[];
  assignees: string[];
}

export function ScheduleClient({
  currentUserId,
  currentUserName,
  teamMembers,
  venues,
  tasks = [],
  entries,
}: {
  currentUserId: string;
  currentUserName: string;
  teamMembers: Array<{ id: string; fullName: string; loginId: string; roleLabel: string }>;
  venues: Array<{ id: string; referenceNo: string; title: string }>;
  tasks?: ScheduleTaskItem[];
  entries: ScheduleEntryItem[];
}) {
  const router = useRouter();
  const formRef = React.useRef<HTMLDivElement>(null);
  const [viewTab, setViewTab] = React.useState<"upcoming" | "mine" | "completed" | "past">(
    "upcoming"
  );
  const [selectedDate, setSelectedDate] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState<
    "ALL" | "SITE_VISIT" | "HOTEL_VISIT" | "CALL_MEETING" | "OTHER"
  >("ALL");
  const [memberFilter, setMemberFilter] = React.useState("ALL");
  const [showCreate, setShowCreate] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);

  // Create form state
  const [title, setTitle] = React.useState("");
  const [entryType, setEntryType] = React.useState<ScheduleEntryItem["entryType"]>("APPOINTMENT");
  const [location, setLocation] = React.useState("");
  const [startAt, setStartAt] = React.useState(() => getDefaultIstStartInput());
  const [endAt, setEndAt] = React.useState("");
  const [surveyId, setSurveyId] = React.useState("");
  const [notes, setNotes] = React.useState("");
  const [participantIds, setParticipantIds] = React.useState<string[]>([]);
  const [saving, setSaving] = React.useState(false);
  const [respondingId, setRespondingId] = React.useState<string | null>(null);
  const [editingResponseId, setEditingResponseId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [responseNotes, setResponseNotes] = React.useState<Record<string, string>>({});
  const [openThreadIds, setOpenThreadIds] = React.useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = React.useState<Record<string, string>>({});
  const [sendingCommentId, setSendingCommentId] = React.useState<string | null>(null);
  const [reschedulingId, setReschedulingId] = React.useState<string | null>(null);
  const [rescheduleStart, setRescheduleStart] = React.useState("");
  const [rescheduleEnd, setRescheduleEnd] = React.useState("");
  const [rescheduleReason, setRescheduleReason] = React.useState("");
  const [savingRescheduleId, setSavingRescheduleId] = React.useState<string | null>(null);
  const [closingId, setClosingId] = React.useState<string | null>(null);
  const [followUpDrafts, setFollowUpDrafts] = React.useState<Record<string, string>>({});
  const [savingCloseId, setSavingCloseId] = React.useState<string | null>(null);
  const [reopeningId, setReopeningId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const nowMs = Date.now();
  const todayKey = getIstDateKey(new Date(nowMs).toISOString());
  const tomorrowKey = getIstDateKey(new Date(nowMs + 24 * 60 * 60 * 1000).toISOString());

  const upcomingEntries = React.useMemo(
    () => entries.filter((e) => !e.completedAt && getIstDateKey(e.startAt) >= todayKey),
    [entries, todayKey]
  );

  const completedEntries = React.useMemo(
    () => [...entries.filter((e) => Boolean(e.completedAt))].reverse(),
    [entries]
  );

  const pastEntries = React.useMemo(
    () => [...entries.filter((e) => !e.completedAt && getIstDateKey(e.startAt) < todayKey)].reverse(),
    [entries, todayKey]
  );

  const myPendingInvites = React.useMemo(
    () =>
      upcomingEntries.filter((e) =>
        e.participants.some(
          (p) => p.userId === currentUserId && p.responseStatus === "PENDING"
        )
      ),
    [upcomingEntries, currentUserId]
  );

  const todayCount = React.useMemo(
    () => upcomingEntries.filter((e) => getIstDateKey(e.startAt) === todayKey).length,
    [upcomingEntries, todayKey]
  );

  const myEntries = React.useMemo(
    () =>
      upcomingEntries.filter(
        (e) =>
          e.createdById === currentUserId ||
          e.participants.some((p) => p.userId === currentUserId)
      ),
    [upcomingEntries, currentUserId]
  );

  const visibleEntries = React.useMemo(() => {
    // When a specific date is selected from the calendar, search across ALL entries (past & upcoming)
    const base = selectedDate
      ? entries.filter((e) => {
          const matchesDate = getIstDateKey(e.startAt) === selectedDate;
          if (!matchesDate) return false;
          if (viewTab === "mine") {
            return (
              e.createdById === currentUserId ||
              e.participants.some((p) => p.userId === currentUserId)
            );
          }
          return true;
        })
      : viewTab === "upcoming"
        ? upcomingEntries
        : viewTab === "mine"
          ? myEntries
          : viewTab === "completed"
            ? completedEntries
            : pastEntries;

    return base.filter((e) => {
      if (typeFilter === "SITE_VISIT" && e.entryType !== "SITE_VISIT") return false;
      if (typeFilter === "HOTEL_VISIT" && e.entryType !== "HOTEL_VISIT") return false;
      if (typeFilter === "CALL_MEETING" && e.entryType !== "CALL_MEETING") return false;
      if (
        typeFilter === "OTHER" &&
        e.entryType !== "APPOINTMENT" &&
        e.entryType !== "WORK_SCHEDULE"
      ) {
        return false;
      }
      if (memberFilter === "ALL") return true;
      return (
        e.createdById === memberFilter ||
        e.participants.some((p) => p.userId === memberFilter)
      );
    });
  }, [
    selectedDate,
    entries,
    currentUserId,
    viewTab,
    upcomingEntries,
    myEntries,
    completedEntries,
    pastEntries,
    typeFilter,
    memberFilter,
  ]);

  const tasksOnSelectedDate = React.useMemo(() => {
    if (!selectedDate) return [];
    return tasks.filter((t) => {
      const dueKey = t.dueDate ? t.dueDate.slice(0, 10) : null;
      const startKey = t.startDate ? t.startDate.slice(0, 10) : null;
      if (dueKey !== selectedDate && startKey !== selectedDate) return false;
      if (viewTab === "mine" && !t.assigneeIds.includes(currentUserId)) return false;
      if (memberFilter !== "ALL" && !t.assigneeIds.includes(memberFilter)) return false;
      return true;
    });
  }, [selectedDate, tasks, viewTab, currentUserId, memberFilter]);

  const groupedByDay = React.useMemo(() => {
    const groups: Array<{ dateKey: string; items: ScheduleEntryItem[] }> = [];
    const map = new Map<string, ScheduleEntryItem[]>();
    for (const item of visibleEntries) {
      const key = getIstDateKey(item.startAt);
      const list = map.get(key) ?? [];
      list.push(item);
      map.set(key, list);
    }
    for (const [dateKey, items] of map.entries()) {
      groups.push({ dateKey, items });
    }
    return groups;
  }, [visibleEntries]);

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setEntryType("APPOINTMENT");
    setLocation("");
    setStartAt(getDefaultIstStartInput());
    setEndAt("");
    setSurveyId("");
    setNotes("");
    setParticipantIds([]);
    setShowCreate(false);
  }

  function startEditing(item: ScheduleEntryItem) {
    setEditingId(item.id);
    setTitle(item.title);
    setEntryType(item.entryType);
    setLocation(item.location);
    setStartAt(toIstDateTimeInput(item.startAt));
    setEndAt(item.endAt ? toIstDateTimeInput(item.endAt) : "");
    setSurveyId(item.survey?.id ?? "");
    setNotes(item.notes ?? "");
    setParticipantIds(item.participants.map((p) => p.userId));
    setShowCreate(true);
    setFeedback(null);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    if (editingId) {
      const res = await updateScheduleEntryAction({
        scheduleId: editingId,
        title,
        entryType,
        location,
        startAt,
        endAt: endAt || null,
        surveyId: surveyId || null,
        notes,
        participantIds,
      });
      setSaving(false);
      if (!res.ok) {
        setFeedback({ type: "err", text: res.error.message });
        return;
      }
      resetForm();
      setFeedback({
        type: "ok",
        text: "✓ Appointment updated! Any newly invited or affected team members have been notified.",
      });
      router.refresh();
      return;
    }

    const res = await createScheduleEntryAction({
      title,
      entryType,
      location,
      startAt,
      endAt: endAt || null,
      surveyId: surveyId || null,
      notes,
      participantIds,
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    const hadInvitees = participantIds.length > 0;
    resetForm();
    setFeedback({
      type: "ok",
      text: hadInvitees
        ? "Appointment saved! Invited team members have been notified and alerted."
        : "Work schedule saved and is now visible to the whole team.",
    });
    router.refresh();
  }

  async function handleRespond(
    scheduleId: string,
    responseStatus: "ACCEPTED" | "DECLINED"
  ) {
    setRespondingId(`${scheduleId}:${responseStatus}`);
    setFeedback(null);
    const res = await respondScheduleInviteAction({
      scheduleId,
      responseStatus,
      responseNote: responseNotes[scheduleId] ?? "",
    });
    setRespondingId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setEditingResponseId(null);
    setFeedback({
      type: "ok",
      text:
        responseStatus === "ACCEPTED"
          ? "✓ Accepted! The organizer has been notified."
          : "Declined — the organizer has been notified.",
    });
    router.refresh();
  }

  async function handleDelete(entry: ScheduleEntryItem) {
    const ok = window.confirm(
      `Remove "${entry.title}" (${formatDateTimeIST(entry.startAt)}) from the team schedule?`
    );
    if (!ok) return;
    setDeletingId(entry.id);
    setFeedback(null);
    const res = await deleteScheduleEntryAction(entry.id);
    setDeletingId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: `Removed "${entry.title}" from schedule.` });
    router.refresh();
  }

  async function handlePostComment(scheduleId: string) {
    const body = (commentDrafts[scheduleId] ?? "").trim();
    if (!body) return;
    setSendingCommentId(scheduleId);
    setFeedback(null);
    const res = await addScheduleCommentAction({ scheduleId, body });
    setSendingCommentId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setCommentDrafts((prev) => ({ ...prev, [scheduleId]: "" }));
    setOpenThreadIds((prev) => ({ ...prev, [scheduleId]: true }));
    setFeedback({
      type: "ok",
      text: "✓ Question / reply sent! The organizer and invited members have been notified.",
    });
    router.refresh();
  }

  async function handleCompleteSchedule(scheduleId: string) {
    setSavingCloseId(scheduleId);
    setFeedback(null);
    const res = await completeScheduleEntryAction({
      scheduleId,
      followUpNotes: followUpDrafts[scheduleId] ?? "",
    });
    setSavingCloseId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setClosingId(null);
    setFeedback({
      type: "ok",
      text: "✓ Schedule closed as Completed and follow-up notes saved!",
    });
    router.refresh();
  }

  async function handleRescheduleSchedule(scheduleId: string) {
    if (!rescheduleStart.trim()) {
      setFeedback({ type: "err", text: "Please select the new date & time." });
      return;
    }
    if (rescheduleReason.trim().length < 2) {
      setFeedback({ type: "err", text: "Please enter a reason for rescheduling." });
      return;
    }
    setSavingRescheduleId(scheduleId);
    setFeedback(null);
    const res = await rescheduleScheduleEntryAction({
      scheduleId,
      startAt: rescheduleStart,
      endAt: rescheduleEnd || null,
      reason: rescheduleReason.trim(),
    });
    setSavingRescheduleId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setReschedulingId(null);
    setRescheduleReason("");
    setOpenThreadIds((prev) => ({ ...prev, [scheduleId]: true }));
    setFeedback({
      type: "ok",
      text: "✓ Appointment rescheduled! The new date/time and reason have been recorded and all team members notified.",
    });
    router.refresh();
  }

  async function handleReopenSchedule(scheduleId: string) {
    setReopeningId(scheduleId);
    setFeedback(null);
    const res = await reopenScheduleEntryAction(scheduleId);
    setReopeningId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Schedule reopened." });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
            <CalendarDays className="h-6 w-6 text-primary" />
            Business Activities &amp; Work Schedule
          </h1>
          <p className="text-sm text-muted-foreground">
            Plan upcoming business appointments, venue/hotel visits, joint calls, and coming days work schedules so the whole team stays aligned (all times in IST).
          </p>
        </div>
        <Button
          onClick={() => {
            if (showCreate) {
              resetForm();
            } else {
              setEditingId(null);
              setShowCreate(true);
            }
          }}
        >
          <Plus className="h-4 w-4" />
          {showCreate ? "Cancel" : "Add Appointment / Plan"}
        </Button>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setViewTab("upcoming")}
          className={`rounded-lg border p-3.5 text-left transition-colors ${
            viewTab === "upcoming"
              ? "border-primary bg-primary/5 ring-1 ring-primary"
              : "border-border bg-card hover:border-primary/40"
          }`}
        >
          <div className="text-xs text-muted-foreground">Upcoming Team Plans</div>
          <div className="mt-1 text-2xl font-bold">{upcomingEntries.length}</div>
          <div className="text-[11px] text-muted-foreground">{todayCount} scheduled for today</div>
        </button>

        <button
          type="button"
          onClick={() => setViewTab("mine")}
          className={`rounded-lg border p-3.5 text-left transition-colors ${
            myPendingInvites.length > 0
              ? "border-amber-400 bg-amber-50/70 hover:border-amber-500"
              : viewTab === "mine"
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border bg-card hover:border-primary/40"
          }`}
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-900">
            <BellRing className="h-3.5 w-3.5" />
            My Pending Invites
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-800">{myPendingInvites.length}</div>
          <div className="text-[11px] text-muted-foreground">
            {myPendingInvites.length > 0
              ? "Click to Accept or Decline joint calls/visits"
              : `No pending invites for ${currentUserName}`}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setViewTab("mine")}
          className="rounded-lg border border-blue-200 bg-blue-50/40 p-3.5 text-left transition-colors hover:border-blue-400"
        >
          <div className="text-xs text-blue-900">My Upcoming Schedule</div>
          <div className="mt-1 text-2xl font-bold text-blue-700">{myEntries.length}</div>
          <div className="text-[11px] text-blue-900/70">Created by me or invited to join</div>
        </button>
      </div>

      {feedback && (
        <div
          className={`rounded-md border p-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Pending Invites Action Banner */}
      {myPendingInvites.length > 0 && viewTab === "upcoming" && (
        <Card className="border-amber-300 bg-amber-50/60">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-amber-950">
              <BellRing className="h-4 w-4 text-amber-700" />
              You have {myPendingInvites.length} pending appointment / joint call invite
              {myPendingInvites.length > 1 ? "s" : ""}
            </CardTitle>
            <CardDescription className="text-amber-900/80">
              Accept or Decline below so the organizer knows you are joining.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {myPendingInvites.map((inv) => (
              <div
                key={`pending-${inv.id}`}
                className="flex flex-col gap-2 rounded-md border border-amber-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="warning">{ENTRY_TYPE_LABELS[inv.entryType]}</Badge>
                    <span className="font-semibold text-sm">{inv.title}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Invited by <strong>{inv.createdByName}</strong> • {formatDateTimeIST(inv.startAt)} •{" "}
                    {inv.location}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    className="h-8 w-44 text-xs"
                    placeholder="Optional note..."
                    value={responseNotes[inv.id] ?? ""}
                    onChange={(e) =>
                      setResponseNotes((prev) => ({ ...prev, [inv.id]: e.target.value }))
                    }
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={respondingId !== null}
                    onClick={() => handleRespond(inv.id, "ACCEPTED")}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={respondingId !== null}
                    onClick={() => handleRespond(inv.id, "DECLINED")}
                    className="border-red-200 text-red-700 hover:bg-red-50"
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setOpenThreadIds((prev) => ({ ...prev, [inv.id]: true }));
                      const el = document.getElementById(`schedule-card-${inv.id}`);
                      el?.scrollIntoView({ behavior: "smooth", block: "center" });
                    }}
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Ask Question{inv.comments.length > 0 ? ` (${inv.comments.length})` : ""}
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Create / Edit Appointment Form */}
      {showCreate && (
        <div ref={formRef}>
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>
              {editingId ? "Edit Appointment / Work Plan" : "Add Appointment / Coming Days Work Plan"}
            </CardTitle>
            <CardDescription>
              {editingId
                ? "Update the date, time, location, notes, or invited team members. Affected members will be notified automatically."
                : "Everyone on the team can see this schedule. Any team members you select below will receive an instant notification & mobile alert and can Accept or Decline."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Appointment / Work Plan Title *
                </label>
                <Input
                  required
                  placeholder="e.g. Adlux Venue Negotiation / Joint Call with Grand Hyatt"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">Type</label>
                <select
                  className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                  value={entryType}
                  onChange={(e) =>
                    setEntryType(e.target.value as ScheduleEntryItem["entryType"])
                  }
                >
                  <option value="APPOINTMENT">Appointment</option>
                  <option value="SITE_VISIT">Venue Visit</option>
                  <option value="HOTEL_VISIT">Hotel Visit</option>
                  <option value="CALL_MEETING">Joint Call / Meeting</option>
                  <option value="WORK_SCHEDULE">Work Plan / Schedule</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Where (Location / Call Link) *
                </label>
                <Input
                  required
                  placeholder="e.g. Bolgatty Palace, Kochi OR Phone / Zoom Call"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Linked Venue (Optional)
                </label>
                <select
                  className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                  value={surveyId}
                  onChange={(e) => setSurveyId(e.target.value)}
                >
                  <option value="">No specific venue</option>
                  {venues.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.referenceNo} — {v.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  Date &amp; Start Time (IST) *
                </label>
                <Input
                  required
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-muted-foreground">
                  End Time (Optional, IST)
                </label>
                <Input
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                />
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Who needs to join? (Selected members will be alerted and can Accept / Decline)
                </label>
                <div className="flex flex-wrap gap-2">
                  {teamMembers
                    .filter((m) => m.id !== currentUserId)
                    .map((m) => {
                      const active = participantIds.includes(m.id);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setParticipantIds((prev) =>
                              prev.includes(m.id)
                                ? prev.filter((id) => id !== m.id)
                                : [...prev, m.id]
                            )
                          }
                          className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            active
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border bg-card hover:bg-accent"
                          }`}
                        >
                          {m.fullName}
                          {m.roleLabel ? ` (${m.roleLabel})` : ""}
                        </button>
                      );
                    })}
                </div>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">
                  Agenda / Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                  placeholder="Contact person to meet, items to discuss, travel details..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                <Button type="submit" disabled={saving}>
                  {saving
                    ? "Saving & Sending Alerts..."
                    : editingId
                      ? "Save Changes"
                      : "Save to Team Schedule"}
                </Button>
                {editingId && (
                  <Button type="button" variant="outline" onClick={resetForm}>
                    Cancel Edit
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
        </div>
      )}

      {/* View Tabs & Member Filter */}
      <div className="flex flex-col gap-3 border-b border-border pb-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setViewTab("upcoming")}
            className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              viewTab === "upcoming"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card hover:bg-accent"
            }`}
          >
            All Team Upcoming ({upcomingEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab("mine")}
            className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              viewTab === "mine"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card hover:bg-accent"
            }`}
          >
            My Schedule &amp; Invites ({myEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab("completed")}
            className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              viewTab === "completed"
                ? "bg-emerald-600 text-white shadow-sm"
                : "border border-emerald-200 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-100"
            }`}
          >
            Completed ({completedEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setViewTab("past")}
            className={`rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              viewTab === "past"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "border border-border bg-card hover:bg-accent"
            }`}
          >
            Past ({pastEntries.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-md border border-input bg-card px-2 py-1">
            <CalendarDays className="h-3.5 w-3.5 text-primary" />
            <span className="text-xs font-medium text-muted-foreground">Date:</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="h-7 bg-transparent text-xs font-medium text-foreground focus:outline-none"
              title="Select any past, today, or future date"
            />
            {selectedDate ? (
              <button
                type="button"
                onClick={() => setSelectedDate("")}
                className="rounded px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
                title="Clear date filter"
              >
                × Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedDate(todayKey)}
                className="rounded bg-primary/10 px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary hover:text-primary-foreground"
              >
                Today
              </button>
            )}
          </div>

          <select
            className="h-9 rounded-md border border-input bg-card px-2.5 text-xs"
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
          >
            <option value="ALL">All Team Members</option>
            {teamMembers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} {m.roleLabel ? `(${m.roleLabel})` : ""}
              </option>
            ))}
          </select>
        </div>
      </div>

      {selectedDate && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3.5 py-2 text-xs text-blue-950">
          <span>
            Showing schedule &amp; tasks for{" "}
            <strong>{formatIstDayHeading(selectedDate, todayKey, tomorrowKey)}</strong> (
            {visibleEntries.length} appointment{visibleEntries.length === 1 ? "" : "s"},{" "}
            {tasksOnSelectedDate.length} task{tasksOnSelectedDate.length === 1 ? "" : "s"})
          </span>
          <button
            type="button"
            onClick={() => setSelectedDate("")}
            className="font-semibold text-blue-700 hover:underline"
          >
            Show All Dates
          </button>
        </div>
      )}

      {/* Color-Coded Type Filter Legend */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground">Filter by type:</span>
        {(
          [
            { id: "ALL", label: "All Types", dot: "" },
            { id: "SITE_VISIT", label: "Venue Visits", dot: "bg-blue-600" },
            { id: "HOTEL_VISIT", label: "Hotel Visits", dot: "bg-emerald-600" },
            { id: "CALL_MEETING", label: "Calls / Meetings", dot: "bg-amber-500" },
            { id: "OTHER", label: "Appointments & Plans", dot: "bg-violet-600" },
          ] as const
        ).map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTypeFilter(opt.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
              typeFilter === opt.id
                ? "border-primary bg-primary text-primary-foreground shadow-sm"
                : "border-border bg-card text-foreground hover:bg-accent"
            }`}
          >
            {opt.dot && (
              <span
                className={`h-2 w-2 rounded-full ${
                  typeFilter === opt.id ? "bg-white" : opt.dot
                }`}
              />
            )}
            {opt.label}
          </button>
        ))}
      </div>

      {/* Tasks Scheduled / Due on Selected Calendar Date */}
      {selectedDate && tasksOnSelectedDate.length > 0 && (
        <Card className="border-indigo-200 bg-indigo-50/30">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-indigo-950">
              <CheckSquare className="h-4 w-4 text-indigo-600" />
              Tasks on {formatIstDayHeading(selectedDate, todayKey, tomorrowKey)} (
              {tasksOnSelectedDate.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {tasksOnSelectedDate.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-indigo-100 bg-white px-3 py-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-primary">{t.referenceNo}</span>
                    <span className="font-semibold text-foreground">{t.title}</span>
                    <Badge variant={t.status === "COMPLETED" ? "success" : "outline"}>
                      {t.status.replace(/_/g, " ")}
                    </Badge>
                    <Badge
                      variant={
                        t.priority === "CRITICAL" || t.priority === "HIGH"
                          ? "destructive"
                          : "secondary"
                      }
                    >
                      {t.priority}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    Assignees: {t.assignees.length > 0 ? t.assignees.join(", ") : "Unassigned"}
                  </div>
                </div>
                <Link
                  href={`/tasks/${t.id}`}
                  className="rounded-md bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-primary-foreground"
                >
                  View →
                </Link>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Grouped Schedule List */}
      {groupedByDay.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            {selectedDate
              ? `No appointments scheduled on ${formatIstDayHeading(selectedDate, todayKey, tomorrowKey)}.`
              : "No appointments or work plans scheduled here yet. Click + Add Appointment / Plan to add your coming days schedule."}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-5">
          {groupedByDay.map((group) => (
            <div key={group.dateKey} className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
                <CalendarDays className="h-4 w-4" />
                {formatIstDayHeading(group.dateKey, todayKey, tomorrowKey)}
              </h2>
              <div className="space-y-3">
                {group.items.map((item) => {
                  const myPart = item.participants.find((p) => p.userId === currentUserId);
                  const isThreadOpen = Boolean(openThreadIds[item.id]) || item.comments.length > 0;
                  const style = ENTRY_TYPE_STYLES[item.entryType];
                  const TypeIcon = style.Icon;
                  const startTimeStr = formatTimeOnlyIST(item.startAt);
                  const endTimeStr = item.endAt ? formatTimeOnlyIST(item.endAt) : null;
                  const durationStr = formatDurationLabel(item.startAt, item.endAt);
                  const endOnDifferentDay =
                    item.endAt != null && getIstDateKey(item.endAt) !== getIstDateKey(item.startAt);

                  return (
                    <Card
                      key={item.id}
                      id={`schedule-card-${item.id}`}
                      className={`overflow-hidden shadow-sm ${style.borderClass}`}
                    >
                      <CardContent className="p-0">
                        <div className="flex flex-col sm:flex-row">
                          {/* Dedicated Left Time Block */}
                          <div
                            className={`flex shrink-0 flex-row items-center justify-between gap-2 border-b px-4 py-3 sm:w-40 sm:flex-col sm:items-start sm:justify-center sm:border-b-0 sm:border-r ${style.timeBgClass}`}
                          >
                            <div>
                              <div
                                className={`flex items-center gap-1.5 text-base font-bold leading-tight ${style.timeTextClass}`}
                              >
                                <Clock className="h-4 w-4 shrink-0 opacity-80" />
                                {startTimeStr}
                              </div>
                              {endTimeStr ? (
                                <div className="mt-0.5 text-xs font-medium text-muted-foreground">
                                  to {endTimeStr}
                                  {endOnDifferentDay
                                    ? ` (${formatDateTimeIST(item.endAt!).split(",")[0]})`
                                    : ""}
                                </div>
                              ) : (
                                <div className="mt-0.5 text-[11px] text-muted-foreground">
                                  Start time
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 sm:mt-1.5">
                              {durationStr && (
                                <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-foreground shadow-sm">
                                  {durationStr}
                                </span>
                              )}
                              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                IST
                              </span>
                            </div>
                          </div>

                          {/* Right Main Content */}
                          <div className="min-w-0 flex-1 space-y-3 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm ${style.pillClass}`}
                                  >
                                    <TypeIcon className="h-3 w-3" />
                                    {ENTRY_TYPE_LABELS[item.entryType]}
                                  </span>
                                  {item.completedAt && (
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                      <CheckCircle2 className="h-3 w-3" />
                                      Completed
                                    </span>
                                  )}
                                  {!item.completedAt &&
                                    (item.createdById === currentUserId ||
                                      myPart?.responseStatus === "ACCEPTED") && (
                                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                        <Check className="h-3 w-3" />
                                        You&apos;re Participating
                                      </span>
                                    )}
                                  <span className="text-base font-semibold text-foreground">
                                    {item.title}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                  <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                    <MapPin className="h-3.5 w-3.5 text-primary" />
                                    {item.location}
                                  </span>
                                  <span>
                                    Planned by{" "}
                                    <strong className="text-foreground">
                                      {item.createdByName}
                                    </strong>
                                  </span>
                                  {item.survey && (
                                    <Link
                                      href={`/surveys/${item.survey.id}`}
                                      className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700 hover:bg-blue-100"
                                    >
                                      Venue: {item.survey.referenceNo} — {item.survey.title}
                                    </Link>
                                  )}
                                </div>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                {item.canComplete && !item.completedAt && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (reschedulingId === item.id) {
                                          setReschedulingId(null);
                                        } else {
                                          setClosingId(null);
                                          setReschedulingId(item.id);
                                          setRescheduleStart(toIstDateTimeInput(item.startAt));
                                          setRescheduleEnd(
                                            item.endAt ? toIstDateTimeInput(item.endAt) : ""
                                          );
                                          setRescheduleReason("");
                                        }
                                      }}
                                      className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-600 hover:text-white"
                                    >
                                      <CalendarClock className="h-3.5 w-3.5" />
                                      Reschedule
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReschedulingId(null);
                                        setClosingId(closingId === item.id ? null : item.id);
                                        setFollowUpDrafts((prev) => ({
                                          ...prev,
                                          [item.id]: prev[item.id] ?? item.followUpNotes ?? "",
                                        }));
                                      }}
                                      className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-600 hover:text-white"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Completed
                                    </button>
                                  </>
                                )}
                                {item.canDelete && item.completedAt && (
                                  <button
                                    type="button"
                                    disabled={reopeningId === item.id}
                                    onClick={() => handleReopenSchedule(item.id)}
                                    className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-600 hover:text-white disabled:opacity-50"
                                  >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    {reopeningId === item.id ? "Reopening..." : "Reopen"}
                                  </button>
                                )}
                                {item.canDelete && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startEditing(item)}
                                      className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground hover:bg-accent"
                                    >
                                      <Pencil className="h-3.5 w-3.5" />
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingId === item.id}
                                      onClick={() => handleDelete(item)}
                                      className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-600 hover:text-white disabled:opacity-50"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      {deletingId === item.id ? "Removing..." : "Delete"}
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>

                            {/* Inline Reschedule Form */}
                            {reschedulingId === item.id && (
                              <div className="space-y-2.5 rounded-md border border-amber-300 bg-amber-50/70 p-3">
                                <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-950">
                                  <CalendarClock className="h-3.5 w-3.5 text-amber-700" />
                                  Reschedule Appointment (New Date, Time &amp; Reason)
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-medium text-amber-950">
                                      New Start Date &amp; Time (IST) *
                                    </label>
                                    <Input
                                      type="datetime-local"
                                      value={rescheduleStart}
                                      onChange={(e) => setRescheduleStart(e.target.value)}
                                      className="h-8 bg-white text-xs"
                                    />
                                  </div>
                                  <div className="space-y-1">
                                    <label className="text-[11px] font-medium text-amber-950">
                                      New End Date &amp; Time (IST, optional)
                                    </label>
                                    <Input
                                      type="datetime-local"
                                      value={rescheduleEnd}
                                      onChange={(e) => setRescheduleEnd(e.target.value)}
                                      className="h-8 bg-white text-xs"
                                    />
                                  </div>
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[11px] font-medium text-amber-950">
                                    Reason for Rescheduling *
                                  </label>
                                  <textarea
                                    rows={2}
                                    className="w-full rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-xs"
                                    placeholder="e.g. Hotel manager unavailable in the morning, moved to 4:00 PM..."
                                    value={rescheduleReason}
                                    onChange={(e) => setRescheduleReason(e.target.value)}
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={savingRescheduleId === item.id}
                                    onClick={() => handleRescheduleSchedule(item.id)}
                                    className="bg-amber-600 text-white hover:bg-amber-700"
                                  >
                                    <CalendarClock className="h-3.5 w-3.5" />
                                    {savingRescheduleId === item.id
                                      ? "Rescheduling..."
                                      : "Confirm Reschedule"}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setReschedulingId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Inline Close Schedule & Follow-Up Action Notes Form */}
                            {closingId === item.id && (
                              <div className="space-y-2 rounded-md border border-emerald-300 bg-emerald-50/70 p-3">
                                <div className="text-xs font-semibold text-emerald-950">
                                  {item.completedAt
                                    ? "Update Follow-Up Action Notes"
                                    : "Close Schedule as Completed & Add Follow-Up Notes"}
                                </div>
                                <textarea
                                  rows={2}
                                  className="w-full rounded-md border border-emerald-200 bg-white px-2.5 py-1.5 text-xs"
                                  placeholder="Enter outcome / follow-up action needed (e.g. Manager agreed to send revised quote by Thursday)..."
                                  value={followUpDrafts[item.id] ?? ""}
                                  onChange={(e) =>
                                    setFollowUpDrafts((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={savingCloseId === item.id}
                                    onClick={() => handleCompleteSchedule(item.id)}
                                    className="bg-emerald-600 hover:bg-emerald-700"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    {savingCloseId === item.id
                                      ? "Saving..."
                                      : item.completedAt
                                        ? "Save Follow-Up Notes"
                                        : "Confirm Completed"}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setClosingId(null)}
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              </div>
                            )}

                            {/* Completed Follow-Up Notes Summary Box */}
                            {item.completedAt && closingId !== item.id && (
                              <div className="rounded-md border border-emerald-200 bg-emerald-50/60 p-2.5 text-xs">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-emerald-900">
                                    ✓ Completed
                                    {item.completedByName ? ` by ${item.completedByName}` : ""} (
                                    {formatDateTimeIST(item.completedAt)})
                                  </span>
                                  {item.canComplete && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setClosingId(item.id);
                                        setFollowUpDrafts((prev) => ({
                                          ...prev,
                                          [item.id]: item.followUpNotes ?? "",
                                        }));
                                      }}
                                      className="text-[11px] font-medium text-emerald-800 hover:underline"
                                    >
                                      {item.followUpNotes ? "Edit Follow-Up Notes" : "+ Add Follow-Up Notes"}
                                    </button>
                                  )}
                                </div>
                                {item.followUpNotes && (
                                  <p className="mt-1 whitespace-pre-wrap text-emerald-950">
                                    <strong>Follow-Up Action:</strong> {item.followUpNotes}
                                  </p>
                                )}
                              </div>
                            )}

                        {item.notes && (
                          <p className="rounded-md bg-muted/40 p-2.5 text-xs text-foreground">
                            {item.notes}
                          </p>
                        )}

                        {/* Invited Participants & RSVP Status */}
                        {item.participants.length > 0 && (
                          <div className="space-y-2 border-t border-border pt-2.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="inline-flex items-center gap-1 font-medium text-muted-foreground">
                                <Users className="h-3.5 w-3.5" />
                                Joining:
                              </span>
                              {item.participants.map((p) => (
                                <span
                                  key={p.id}
                                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                                    p.responseStatus === "ACCEPTED"
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                      : p.responseStatus === "DECLINED"
                                        ? "border-red-200 bg-red-50 text-red-700"
                                        : "border-amber-200 bg-amber-50 text-amber-800"
                                  }`}
                                >
                                  {p.fullName} —{" "}
                                  {p.responseStatus === "ACCEPTED"
                                    ? "✓ Accepted"
                                    : p.responseStatus === "DECLINED"
                                      ? "✗ Declined"
                                      : "Pending"}
                                  {p.responseNote ? ` (${p.responseNote})` : ""}
                                </span>
                              ))}
                            </div>

                            {/* Accept / Decline Controls for Invited User */}
                            {myPart &&
                              (myPart.responseStatus === "PENDING" ||
                              editingResponseId === item.id ? (
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <span className="text-xs font-medium text-muted-foreground">
                                    Your response:
                                  </span>
                                  <Input
                                    className="h-8 w-48 text-xs"
                                    placeholder="Optional note (e.g. Joining 10m late)"
                                    value={responseNotes[item.id] ?? myPart.responseNote ?? ""}
                                    onChange={(e) =>
                                      setResponseNotes((prev) => ({
                                        ...prev,
                                        [item.id]: e.target.value,
                                      }))
                                    }
                                  />
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                      myPart.responseStatus === "ACCEPTED" ? "default" : "outline"
                                    }
                                    disabled={respondingId !== null}
                                    onClick={() => handleRespond(item.id, "ACCEPTED")}
                                    className={
                                      myPart.responseStatus === "ACCEPTED"
                                        ? "bg-emerald-600 hover:bg-emerald-700"
                                        : "border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                                    }
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    {myPart.responseStatus === "ACCEPTED" ? "Accepted" : "Accept"}
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant={
                                      myPart.responseStatus === "DECLINED"
                                        ? "destructive"
                                        : "outline"
                                    }
                                    disabled={respondingId !== null}
                                    onClick={() => handleRespond(item.id, "DECLINED")}
                                    className={
                                      myPart.responseStatus === "DECLINED"
                                        ? ""
                                        : "border-red-200 text-red-700 hover:bg-red-50"
                                    }
                                  >
                                    <X className="h-3.5 w-3.5" />
                                    {myPart.responseStatus === "DECLINED" ? "Declined" : "Decline"}
                                  </Button>
                                  {editingResponseId === item.id && (
                                    <button
                                      type="button"
                                      onClick={() => setEditingResponseId(null)}
                                      className="text-xs text-muted-foreground hover:underline"
                                    >
                                      Cancel
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <div className="pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => setEditingResponseId(item.id)}
                                    className="text-[11px] font-medium text-muted-foreground hover:text-primary hover:underline"
                                  >
                                    Change my response
                                  </button>
                                </div>
                              ))}
                          </div>
                        )}

                        {/* Q&A / Discussion Thread (ask questions before accepting, or reply in thread) */}
                        <div className="border-t border-border pt-2.5">
                          {!isThreadOpen ? (
                            <button
                              type="button"
                              onClick={() =>
                                setOpenThreadIds((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                              Ask a question / Discuss
                            </button>
                          ) : (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                                  <MessageSquare className="h-3.5 w-3.5 text-primary" />
                                  Questions &amp; Replies ({item.comments.length})
                                </span>
                                {item.comments.length === 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenThreadIds((prev) => ({ ...prev, [item.id]: false }))
                                    }
                                    className="text-[11px] text-muted-foreground hover:underline"
                                  >
                                    Hide
                                  </button>
                                )}
                              </div>

                              {item.comments.length > 0 && (
                                <div className="space-y-1.5">
                                  {item.comments.map((c) => {
                                    const isOrganizer = c.authorId === item.createdById;
                                    return (
                                      <div
                                        key={c.id}
                                        className={`rounded-md border px-3 py-2 text-xs ${
                                          isOrganizer
                                            ? "border-blue-200 bg-blue-50/50"
                                            : "border-border bg-muted/30"
                                        }`}
                                      >
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <span className="font-semibold text-foreground">
                                            {c.authorName}
                                            {isOrganizer && (
                                              <span className="ml-1.5 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-medium text-blue-800">
                                                Organizer
                                              </span>
                                            )}
                                          </span>
                                          <span className="font-mono text-[10px] text-muted-foreground">
                                            {formatDateTimeIST(c.createdAt)}
                                          </span>
                                        </div>
                                        <p className="mt-1 whitespace-pre-wrap text-foreground">
                                          {c.body}
                                        </p>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}

                              <div className="flex items-center gap-2">
                                <Input
                                  className="h-8 text-xs"
                                  placeholder="Ask a question before accepting or reply in this thread..."
                                  value={commentDrafts[item.id] ?? ""}
                                  onChange={(e) =>
                                    setCommentDrafts((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                      e.preventDefault();
                                      handlePostComment(item.id);
                                    }
                                  }}
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  disabled={
                                    sendingCommentId === item.id ||
                                    !(commentDrafts[item.id] ?? "").trim()
                                  }
                                  onClick={() => handlePostComment(item.id)}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  {sendingCommentId === item.id ? "Sending..." : "Send"}
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
