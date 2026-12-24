"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FileText, Link2, MapPin, Plus, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTimeIST } from "@/lib/utils";
import { createSurveyAction, deleteSurveyAction } from "@/modules/surveys/actions";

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
  createdByName: string;
  lastUpdatedByName: string | null;
  lastUpdatedAt: string;
  latestCostLabel: string | null;
  subVenueCount: number;
  selectedSubVenueCount: number;
  negotiationStage: string | null;
  checklistCount: number;
  taskCount: number;
  canDelete: boolean;
  shareSig?: string;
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
  const [seatingCapacity] = React.useState("");
  const [parkingCapacity] = React.useState("");
  const [distanceFromAirportKm] = React.useState("");
  const [surveyDate, setSurveyDate] = React.useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [priority, setPriority] = React.useState("HIGH");
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [description, setDescription] = React.useState("");
  const [assignedMemberIds, setAssignedMemberIds] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  async function handleDeleteVenue(s: SurveySummary) {
    const ok = window.confirm(
      `Delete venue "${s.referenceNo} — ${s.title}"?\n\nThis removes the venue profile you are not proceeding with from active venue lists.`
    );
    if (!ok) return;
    setDeletingId(s.id);
    setFeedback(null);
    const res = await deleteSurveyAction(s.id);
    setDeletingId(null);
    if (!res.ok) {
      setFeedback(res.error.message);
      return;
    }
    router.refresh();
  }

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

  const [shareFeedback, setShareFeedback] = React.useState<string | null>(null);

  async function copyVenueFormLink(survey?: SurveySummary) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://pmapp-nu.vercel.app";
    const url =
      survey && survey.shareSig
        ? `${origin}/venue-questionnaire?v=${encodeURIComponent(survey.id)}&sig=${encodeURIComponent(survey.shareSig)}`
        : `${origin}/venue-questionnaire`;
    try {
      await navigator.clipboard.writeText(url);
      setShareFeedback(
        survey
          ? `✓ Venue Questionnaire link copied for "${survey.title}"! Share it on WhatsApp or Email: ${url}`
          : `✓ Universal Venue Questionnaire link copied! Share it with any venue: ${url}`
      );
    } catch {
      window.prompt("Copy this Venue Questionnaire link:", url);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Kochi Venues & Site Surveys
          </h1>
          <p className="text-sm text-muted-foreground">
            Compare Indoor, Exhibition &amp; Outdoor venues — multi-sub-venue inspections, combined ₹ cost calculations, and negotiations.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void copyVenueFormLink()}
            title="Copy public Venue Questionnaire link to share with any venue"
          >
            <Link2 className="h-4 w-4" />
            Copy Venue Form Link
          </Button>
          {canCreate && (
            <Button onClick={() => setShowCreate((v) => !v)}>
              <Plus className="h-4 w-4" />
              {showCreate ? "Cancel" : "Add Candidate Venue"}
            </Button>
          )}
        </div>
      </div>

      {shareFeedback && (
        <div className="flex items-center justify-between gap-2 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-sm font-medium text-emerald-900">
          <span className="break-all">{shareFeedback}</span>
          <button
            type="button"
            onClick={() => setShareFeedback(null)}
            className="shrink-0 text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Venue Type Summary Pills */}
      <div className="flex flex-wrap gap-2">
        <Badge variant="outline">Total Venues: {surveys.length}</Badge>
        <Badge variant="default">Indoor: {indoorCount}</Badge>
        <Badge variant="success">Outdoor: {outdoorCount}</Badge>
        <Badge variant="secondary">Indoor + Outdoor (Hybrid): {hybridCount}</Badge>
      </div>

      {showCreate && canCreate && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Add New Venue for Field Inspection</CardTitle>
            <CardDescription>
              Enter the venue name and location — you will add Indoor, Exhibition, or Outdoor sub-venues on the next screen.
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
                placeholder="Venue Name * (e.g. Bolgatty Palace / Adlux)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                required
                placeholder="Area / Locality * (e.g. Mulavukad, Angamaly)"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
              <Input
                required
                placeholder="City *"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Input
                required
                className="md:col-span-2"
                placeholder="Address / Landmark *"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Input
                type="date"
                required
                value={surveyDate}
                onChange={(e) => setSurveyDate(e.target.value)}
              />
              <div className="space-y-1.5 md:col-span-3">
                <label className="text-xs font-medium text-muted-foreground">
                  Assign Field Inspection Team (optional)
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
                        {m.fullName}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="md:col-span-3">
                <Button type="submit" disabled={saving}>
                  {saving ? "Creating..." : "Add Venue & Start Field Checklist →"}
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
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          Added by <span className="font-medium text-foreground">{s.createdByName}</span>
                          {s.lastUpdatedByName ? (
                            <>
                              {" "}
                              • Last updated by{" "}
                              <span className="font-medium text-foreground">{s.lastUpdatedByName}</span>{" "}
                              ({formatDateTimeIST(s.lastUpdatedAt)})
                            </>
                          ) : null}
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
                          <div className="font-medium">
                            {s.seatingCapacity.toLocaleString()} pax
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
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={`/api/surveys/${s.id}/questionnaire-docx`}
                            className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                            title={`Download Word (.docx) Questionnaire for ${s.title}`}
                          >
                            <FileText className="h-3 w-3" />
                            Word
                          </a>
                          <button
                            type="button"
                            onClick={() => void copyVenueFormLink(s)}
                            className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                            title={`Copy pre-filled questionnaire link for ${s.title}`}
                          >
                            <Link2 className="h-3 w-3" />
                            Share Form
                          </button>
                          <Link
                            href={`/surveys/${s.id}?tab=checklist`}
                            className="inline-flex items-center rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                          >
                            Open Venue →
                          </Link>
                          {s.canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === s.id}
                              onClick={() => handleDeleteVenue(s)}
                              className="rounded-md border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                              title="Delete venue profile"
                              aria-label={`Delete ${s.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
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
