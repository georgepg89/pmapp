"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BellRing,
  CalendarDays,
  Check,
  Clock,
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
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
  createScheduleEntryAction,
  deleteScheduleEntryAction,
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

export function ScheduleClient({
  currentUserId,
  currentUserName,
  teamMembers,
  venues,
  entries,
}: {
  currentUserId: string;
  currentUserName: string;
  teamMembers: Array<{ id: string; fullName: string; loginId: string; roleLabel: string }>;
  venues: Array<{ id: string; referenceNo: string; title: string }>;
  entries: ScheduleEntryItem[];
}) {
  const router = useRouter();
  const formRef = React.useRef<HTMLDivElement>(null);
  const [viewTab, setViewTab] = React.useState<"upcoming" | "mine" | "past">("upcoming");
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
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const nowMs = Date.now();
  const todayKey = getIstDateKey(new Date(nowMs).toISOString());
  const tomorrowKey = getIstDateKey(new Date(nowMs + 24 * 60 * 60 * 1000).toISOString());

  const upcomingEntries = React.useMemo(
    () => entries.filter((e) => getIstDateKey(e.startAt) >= todayKey),
    [entries, todayKey]
  );

  const pastEntries = React.useMemo(
    () => [...entries.filter((e) => getIstDateKey(e.startAt) < todayKey)].reverse(),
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
    const base =
      viewTab === "upcoming"
        ? upcomingEntries
        : viewTab === "mine"
          ? myEntries
          : pastEntries;

    if (memberFilter === "ALL") return base;
    return base.filter(
      (e) =>
        e.createdById === memberFilter ||
        e.participants.some((p) => p.userId === memberFilter)
    );
  }, [viewTab, upcomingEntries, myEntries, pastEntries, memberFilter]);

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

      {/* Grouped Schedule List */}
      {groupedByDay.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No appointments or work plans scheduled here yet. Click{" "}
            <strong>+ Add Appointment / Plan</strong> to add your coming days schedule.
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
              <div className="space-y-2.5">
                {group.items.map((item) => {
                  const myPart = item.participants.find((p) => p.userId === currentUserId);
                  const isThreadOpen = Boolean(openThreadIds[item.id]) || item.comments.length > 0;
                  return (
                    <Card key={item.id} id={`schedule-card-${item.id}`}>
                      <CardContent className="p-4 space-y-3">
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge
                                variant={
                                  item.entryType === "CALL_MEETING"
                                    ? "warning"
                                    : item.entryType === "SITE_VISIT" ||
                                        item.entryType === "HOTEL_VISIT"
                                      ? "default"
                                      : "secondary"
                                }
                              >
                                {ENTRY_TYPE_LABELS[item.entryType]}
                              </Badge>
                              <span className="text-base font-semibold">{item.title}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                {formatDateTimeIST(item.startAt)}
                                {item.endAt ? ` → ${formatDateTimeIST(item.endAt)}` : ""}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-primary" />
                                {item.location}
                              </span>
                              <span>
                                Planned by <strong className="text-foreground">{item.createdByName}</strong>
                              </span>
                              {item.survey && (
                                <Link
                                  href={`/surveys/${item.survey.id}`}
                                  className="font-medium text-primary hover:underline"
                                >
                                  Venue: {item.survey.referenceNo} — {item.survey.title}
                                </Link>
                              )}
                            </div>
                          </div>

                          {item.canDelete && (
                            <div className="flex items-center gap-1.5 self-start">
                              <button
                                type="button"
                                onClick={() => startEditing(item)}
                                className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1 text-xs font-medium text-foreground hover:bg-accent"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === item.id}
                                onClick={() => handleDelete(item)}
                                className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-medium text-red-700 hover:bg-red-600 hover:text-white disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                {deletingId === item.id ? "Removing..." : "Delete"}
                              </button>
                            </div>
                          )}
                        </div>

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
