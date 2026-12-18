"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MapPin, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createSurveyAction } from "@/modules/surveys/actions";

interface SurveySummary {
  id: string;
  referenceNo: string;
  title: string;
  locationName: string;
  city: string;
  country: string;
  venueType: string;
  seatingCapacity: number | null;
  parkingCapacity: number | null;
  distanceFromAirportKm: string | null;
  surveyDate: string;
  status: string;
  priority: string;
  confidentiality: string;
  ownerName: string;
  latestCostLabel: string | null;
  subVenueCount: number;
  selectedSubVenueCount: number;
  negotiationStage: string | null;
  checklistCount: number;
  taskCount: number;
}

export function SurveysListClient({
  surveys,
  teamMembers,
  canCreate,
}: {
  surveys: SurveySummary[];
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  canCreate: boolean;
}) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("ALL");
  const [venueTypeFilter, setVenueTypeFilter] = React.useState("ALL");
  const [showCreate, setShowCreate] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [locationName, setLocationName] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [city, setCity] = React.useState("Kochi");
  const [state, setState] = React.useState("Kerala");
  const [country, setCountry] = React.useState("India");
  const [venueType, setVenueType] = React.useState("INDOOR");
  const [seatingCapacity, setSeatingCapacity] = React.useState("10000");
  const [parkingCapacity, setParkingCapacity] = React.useState("");
  const [distanceFromAirportKm, setDistanceFromAirportKm] = React.useState("");
  const [surveyDate, setSurveyDate] = React.useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [priority, setPriority] = React.useState("HIGH");
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [description, setDescription] = React.useState("");
  const [assignedMemberIds, setAssignedMemberIds] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const filtered = surveys.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    if (venueTypeFilter !== "ALL" && s.venueType !== venueTypeFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.referenceNo.toLowerCase().includes(q) ||
      s.title.toLowerCase().includes(q) ||
      s.locationName.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q)
    );
  });

  const indoorCount = surveys.filter((s) => s.venueType === "INDOOR").length;
  const outdoorCount = surveys.filter((s) => s.venueType === "OUTDOOR").length;
  const hybridCount = surveys.filter((s) => s.venueType === "HYBRID").length;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);

    const res = await createSurveyAction({
      title,
      locationName,
      address,
      city,
      state,
      country,
      venueType,
      seatingCapacity: seatingCapacity ? Number(seatingCapacity) : null,
      parkingCapacity: parkingCapacity ? Number(parkingCapacity) : null,
      distanceFromAirportKm: distanceFromAirportKm ? Number(distanceFromAirportKm) : null,
      surveyDate,
      priority,
      confidentiality,
      description,
      assignedMemberIds,
    });

    setSaving(false);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }

    router.push(`/surveys/${res.data.id}?tab=checklist`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Kochi Venues & Site Surveys
          </h1>
          <p className="text-sm text-muted-foreground">
            Compare Indoor &amp; Outdoor venues for 10,000 attendees — inspections, Hall Rent/AV/Bio Toilets costs, and negotiations.
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "Add Candidate Venue"}
          </Button>
        )}
      </div>

      {/* Venue Type Summary Pills */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">Total Venues: {surveys.length}</Badge>
        <Badge variant="default">Indoor: {indoorCount}</Badge>
        <Badge variant="success">Outdoor: {outdoorCount}</Badge>
        <Badge variant="secondary">Indoor + Outdoor (Hybrid): {hybridCount}</Badge>
        <Badge variant="warning">Target Capacity: 10,000 Attendees</Badge>
      </div>

      {showCreate && canCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Add Candidate Event Venue (Kochi)</CardTitle>
            <CardDescription>
              Capture Indoor/Outdoor type, seating & parking capacity, and site visit details.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-3 md:grid-cols-3">
              {feedback && (
                <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 md:col-span-3">
                  {feedback}
                </div>
              )}
              <Input
                required
                placeholder="Venue Name / Survey Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                required
                placeholder="Area / Landmark in Kochi (e.g. Bolgatty, Angamaly) *"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-sm"
                value={venueType}
                onChange={(e) => setVenueType(e.target.value)}
              >
                <option value="INDOOR">Venue Type: Indoor Hall / Convention Centre</option>
                <option value="OUTDOOR">Venue Type: Outdoor Ground / Lawn</option>
                <option value="HYBRID">Venue Type: Hybrid (Indoor + Outdoor)</option>
              </select>

              <Input
                type="number"
                min={0}
                placeholder="Seating Capacity (e.g. 10000)"
                value={seatingCapacity}
                onChange={(e) => setSeatingCapacity(e.target.value)}
              />
              <Input
                type="number"
                min={0}
                placeholder="Parking Capacity (cars / buses)"
                value={parkingCapacity}
                onChange={(e) => setParkingCapacity(e.target.value)}
              />
              <Input
                type="number"
                step="any"
                min={0}
                placeholder="Distance from Kochi Airport (km)"
                value={distanceFromAirportKm}
                onChange={(e) => setDistanceFromAirportKm(e.target.value)}
              />

              <Input
                required
                className="md:col-span-2"
                placeholder="Full Street Address *"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Input
                type="date"
                required
                value={surveyDate}
                onChange={(e) => setSurveyDate(e.target.value)}
              />
              <Input
                required
                placeholder="City *"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Input
                placeholder="State"
                value={state}
                onChange={(e) => setState(e.target.value)}
              />
              <Input
                required
                placeholder="Country *"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
              />
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-sm"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
              >
                <option value="LOW">Priority: Low</option>
                <option value="MEDIUM">Priority: Medium</option>
                <option value="HIGH">Priority: High</option>
                <option value="CRITICAL">Priority: Top Contender (Critical)</option>
              </select>
              <select
                className="h-9 rounded-md border border-input bg-card px-2 text-sm"
                value={confidentiality}
                onChange={(e) => setConfidentiality(e.target.value)}
              >
                <option value="GENERAL">Confidentiality: General</option>
                <option value="INTERNAL">Confidentiality: Internal</option>
                <option value="CONFIDENTIAL">Confidentiality: Confidential</option>
                <option value="HIGHLY_CONFIDENTIAL">Confidentiality: Highly Confidential</option>
              </select>
              <Input
                placeholder="Notes / Initial Impression"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="space-y-1.5 md:col-span-3">
                <label className="text-xs font-medium text-muted-foreground">
                  Assign Visit Team
                </label>
                <div className="flex flex-wrap gap-2">
                  {teamMembers.map((m) => {
                    const selected = assignedMemberIds.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() =>
                          setAssignedMemberIds((prev) =>
                            prev.includes(m.id)
                              ? prev.filter((id) => id !== m.id)
                              : [...prev, m.id]
                          )
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-card hover:bg-accent"
                        }`}
                      >
                        {m.fullName} ({m.loginId})
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="md:col-span-3">
                <Button type="submit" disabled={saving}>
                  {saving ? "Adding..." : "Save Candidate Venue"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Venue Comparison Matrix ({filtered.length})</CardTitle>
            <CardDescription>
              Compare Indoor/Outdoor venues by capacity, parking, latest cost estimate, and negotiation status.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              value={venueTypeFilter}
              onChange={(e) => setVenueTypeFilter(e.target.value)}
            >
              <option value="ALL">All Venue Types</option>
              <option value="INDOOR">Indoor Only</option>
              <option value="OUTDOOR">Outdoor Only</option>
              <option value="HYBRID">Hybrid</option>
            </select>
            <select
              className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PLANNED">Planned</option>
              <option value="IN_PROGRESS">Site Visit In Progress</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="APPROVED">Approved</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Finalized</option>
            </select>
            <Input
              className="w-52"
              placeholder="Search venue, area..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <MapPin className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No venues match your filters yet.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="py-2.5 pr-3">Venue & Area</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Capacity / Parking</th>
                  <th className="py-2.5 pr-3">Latest Estimate</th>
                  <th className="py-2.5 pr-3">Negotiation</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((s) => {
                  const meets10k = (s.seatingCapacity ?? 0) >= 10000;
                  return (
                    <tr key={s.id} className="hover:bg-muted/40">
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-primary">{s.referenceNo}</span>
                          <span className="font-medium">{s.title}</span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {s.locationName} • {s.city}
                          {s.distanceFromAirportKm ? ` • ${s.distanceFromAirportKm} km from Airport` : ""}
                          {s.subVenueCount > 0
                            ? ` • ${s.selectedSubVenueCount}/${s.subVenueCount} Sub-Venues Selected`
                            : ""}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge
                          variant={
                            s.venueType === "OUTDOOR"
                              ? "success"
                              : s.venueType === "HYBRID"
                                ? "secondary"
                                : "default"
                          }
                        >
                          {s.venueType}
                        </Badge>
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        {s.seatingCapacity ? (
                          <div className={meets10k ? "font-semibold text-emerald-700" : "font-medium"}>
                            {s.seatingCapacity.toLocaleString()} pax {meets10k ? "✓" : ""}
                          </div>
                        ) : (
                          <div className="text-muted-foreground">Capacity TBD</div>
                        )}
                        <div className="text-muted-foreground">
                          Parking: {s.parkingCapacity ? `${s.parkingCapacity} vehicles` : "TBD"}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono text-xs">
                        {s.latestCostLabel ?? <span className="text-muted-foreground">Not estimated</span>}
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        {s.negotiationStage ? (
                          <Badge variant="outline">{s.negotiationStage}</Badge>
                        ) : (
                          <span className="text-muted-foreground">Not started</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <Badge variant="outline">{s.status}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/surveys/${s.id}?tab=checklist`}
                            className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                          >
                            Field Checklist →
                          </Link>
                          <Link
                            href={`/surveys/${s.id}?tab=overview`}
                            className="text-xs font-medium text-primary hover:underline"
                          >
                            Profile
                          </Link>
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
