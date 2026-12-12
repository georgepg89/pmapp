"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Compass, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createActivityAction,
  updateActivityStatusAction,
} from "@/modules/activities/actions";

const ACTIVITY_TYPES = [
  "TOURIST_ATTRACTION",
  "CULTURAL_PROGRAM",
  "EXCURSION",
  "TRANSPORT_SHUTTLE",
  "DINING_GALA",
  "VIP_HOSPITALITY",
  "WELLNESS_LEISURE",
  "OTHER",
] as const;

const ACTIVITY_STATUSES = [
  "PLANNED",
  "VENDOR_CONTACTED",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

const KOCHI_PRESETS = [
  {
    label: "Fort Kochi Heritage Tour",
    type: "TOURIST_ATTRACTION",
    location: "Fort Kochi & Chinese Fishing Nets",
    description: "Guided heritage walk covering Chinese Fishing Nets, St. Francis Church & Mattancherry",
    capacity: "200",
  },
  {
    label: "Backwater Houseboat Cruise",
    type: "EXCURSION",
    location: "Alleppey / Kumarakom / Kochi Backwaters",
    description: "Curated group backwater cruise experience with Kerala lunch",
    capacity: "300",
  },
  {
    label: "Kathakali & Cultural Evening",
    type: "CULTURAL_PROGRAM",
    location: "Main Venue / Kerala Folklore Theatre",
    description: "Traditional Kathakali, Mohiniyattam, and Chenda Melam cultural showcase",
    capacity: "1000",
  },
  {
    label: "Athirappilly Waterfalls Trip",
    type: "EXCURSION",
    location: "Athirappilly, Thrissur (70 km from Kochi)",
    description: "Half-day guided sightseeing excursion with AC Volvo coaches",
    capacity: "150",
  },
  {
    label: "Hotel ↔ Venue Shuttle Loop",
    type: "TRANSPORT_SHUTTLE",
    location: "Partner Hotels to Main Event Venue",
    description: "Dedicated fleet of AC buses shuttling attendees between partner hotels and main venue (10,000 pax event)",
    capacity: "2000",
  },
] as const;

interface ActivityRow {
  id: string;
  title: string;
  activityType: string;
  location: string;
  description: string | null;
  scheduledDate: string | null;
  timeSlot: string | null;
  capacity: number;
  expectedAttendees: number;
  vendorName: string | null;
  vendorContact: string | null;
  estimatedCost: string;
  currency: string;
  transportRequired: boolean;
  transportNotes: string | null;
  coordinatorName: string | null;
  status: string;
}

export function ActivitiesWorkspaceClient({
  activities,
  summary,
  teamMembers,
  canCreate,
  canEdit,
}: {
  activities: ActivityRow[];
  summary: {
    totalActivities: number;
    confirmedCount: number;
    totalExpectedParticipants: number;
    totalCostInr: string;
  };
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  canCreate: boolean;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [showCreate, setShowCreate] = React.useState(false);
  const [typeFilter, setTypeFilter] = React.useState("ALL");

  const [title, setTitle] = React.useState("");
  const [activityType, setActivityType] = React.useState("TOURIST_ATTRACTION");
  const [location, setLocation] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [scheduledDate, setScheduledDate] = React.useState("");
  const [timeSlot, setTimeSlot] = React.useState("09:00 AM - 01:00 PM");
  const [capacity, setCapacity] = React.useState("200");
  const [expectedAttendees, setExpectedAttendees] = React.useState("150");
  const [vendorName, setVendorName] = React.useState("");
  const [vendorContact, setVendorContact] = React.useState("");
  const [estimatedCost, setEstimatedCost] = React.useState("0");
  const [transportRequired, setTransportRequired] = React.useState(true);
  const [transportNotes, setTransportNotes] = React.useState("");
  const [coordinatorId, setCoordinatorId] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [saving, setSaving] = React.useState(false);

  const filtered = activities.filter(
    (a) => typeFilter === "ALL" || a.activityType === typeFilter
  );

  function applyPreset(preset: (typeof KOCHI_PRESETS)[number]) {
    setTitle(preset.label);
    setActivityType(preset.type);
    setLocation(preset.location);
    setDescription(preset.description);
    setCapacity(preset.capacity);
    setShowCreate(true);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    const res = await createActivityAction({
      title,
      activityType,
      location,
      description,
      scheduledDate: scheduledDate || null,
      timeSlot,
      capacity: Number(capacity || 100),
      expectedAttendees: Number(expectedAttendees || 0),
      vendorName,
      vendorContact,
      estimatedCost: Number(estimatedCost || 0),
      currency: "INR",
      transportRequired,
      transportNotes,
      coordinatorId: coordinatorId || null,
      status: "PLANNED",
    });
    setSaving(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setTitle("");
    setLocation("");
    setDescription("");
    setVendorName("");
    setVendorContact("");
    setTransportNotes("");
    setShowCreate(false);
    setFeedback({ type: "ok", text: "Activity added to Kochi attendee coordination plan." });
    router.refresh();
  }

  async function handleStatusChange(activityId: string, status: string) {
    await updateActivityStatusAction({ activityId, status });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Attendee Activities & Kochi Tourist Attractions
          </h1>
          <p className="text-sm text-muted-foreground">
            Coordinate sightseeing tours, cultural evenings, backwater trips, shuttles, and hospitality for attendees.
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Add Activity / Tour"}
          </Button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Planned Activities</CardDescription>
            <CardTitle className="text-2xl">{summary.totalActivities}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Confirmed / Ready</CardDescription>
            <CardTitle className="text-2xl text-emerald-700">
              {summary.confirmedCount}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Attendee Slots</CardDescription>
            <CardTitle className="text-2xl">
              {summary.totalExpectedParticipants.toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Estimated Activity Budget</CardDescription>
            <CardTitle className="text-xl text-primary">
              INR {Number(summary.totalCostInr).toLocaleString()}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Quick Kochi Presets */}
      {canCreate && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Kochi Quick Presets:</span>
          {KOCHI_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => applyPreset(p)}
              className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium hover:bg-primary hover:text-primary-foreground transition-colors"
            >
              + {p.label}
            </button>
          ))}
        </div>
      )}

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

      {showCreate && canCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Plan Attendee Activity / Tourist Excursion</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-4">
              <Input
                required
                className="md:col-span-2"
                placeholder="Activity / Attraction Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={activityType}
                onChange={(e) => setActivityType(e.target.value)}
              >
                {ACTIVITY_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace(/_/g, " ")}
                  </option>
                ))}
              </select>
              <Input
                required
                placeholder="Location in Kochi / Kerala *"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
              />

              <Input
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
              <Input
                placeholder="Time Slot (e.g. 09:00 AM - 01:00 PM)"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
              />
              <Input
                type="number"
                min={1}
                placeholder="Batch Capacity"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
              />
              <Input
                type="number"
                min={0}
                placeholder="Expected Attendees"
                value={expectedAttendees}
                onChange={(e) => setExpectedAttendees(e.target.value)}
              />

              <Input
                placeholder="Tour Operator / Vendor Name"
                value={vendorName}
                onChange={(e) => setVendorName(e.target.value)}
              />
              <Input
                placeholder="Vendor Phone / Contact"
                value={vendorContact}
                onChange={(e) => setVendorContact(e.target.value)}
              />
              <Input
                type="number"
                step="any"
                min={0}
                placeholder="Estimated Cost (INR)"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                value={coordinatorId}
                onChange={(e) => setCoordinatorId(e.target.value)}
              >
                <option value="">Assign Team Coordinator...</option>
                {teamMembers.map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.fullName} ({tm.loginId})
                  </option>
                ))}
              </select>

              <textarea
                rows={2}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm md:col-span-2"
                placeholder="Activity itinerary & coordination notes..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="space-y-2 md:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={transportRequired}
                    onChange={(e) => setTransportRequired(e.target.checked)}
                  />
                  Shuttle / Bus Transport Required
                </label>
                <Input
                  placeholder="Bus pickup points, coach count, guide notes..."
                  value={transportNotes}
                  onChange={(e) => setTransportNotes(e.target.value)}
                />
              </div>

              <div className="md:col-span-4">
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Activity"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Activity Coordination Board ({filtered.length})</CardTitle>
            <CardDescription>Assign coordinators, track transport, and confirm tourist vendors.</CardDescription>
          </div>
          <select
            className="h-9 rounded-md border border-input bg-card px-2 text-xs"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="ALL">All Activity Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {t.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <Compass className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No activities planned yet. Click a Kochi preset above or &ldquo;Add Activity / Tour&rdquo;.
            </div>
          ) : (
            filtered.map((act) => (
              <div
                key={act.id}
                className="flex flex-col gap-3 rounded-lg border border-border p-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{act.title}</span>
                    <Badge variant="secondary">{act.activityType.replace(/_/g, " ")}</Badge>
                    {act.transportRequired && <Badge variant="outline">Transport Needed</Badge>}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {act.location}
                    {act.scheduledDate ? ` • ${act.scheduledDate.slice(0, 10)}` : ""}
                    {act.timeSlot ? ` (${act.timeSlot})` : ""}
                  </div>
                  {act.description && <p className="text-xs text-foreground">{act.description}</p>}
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-muted-foreground">
                    <span>
                      Expected: <strong>{act.expectedAttendees}</strong> / {act.capacity} max
                    </span>
                    <span>
                      Cost: <strong>{act.currency} {Number(act.estimatedCost).toLocaleString()}</strong>
                    </span>
                    <span>Coordinator: {act.coordinatorName ?? "Unassigned"}</span>
                    {act.vendorName && (
                      <span>
                        Vendor: {act.vendorName} {act.vendorContact ? `(${act.vendorContact})` : ""}
                      </span>
                    )}
                  </div>
                  {act.transportNotes && (
                    <div className="text-xs text-amber-800">Transport: {act.transportNotes}</div>
                  )}
                </div>

                <div className="shrink-0">
                  {canEdit ? (
                    <select
                      className="rounded border border-input bg-card px-2 py-1 text-xs"
                      value={act.status}
                      onChange={(e) => handleStatusChange(act.id, e.target.value)}
                    >
                      {ACTIVITY_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <Badge variant="outline">{act.status}</Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
