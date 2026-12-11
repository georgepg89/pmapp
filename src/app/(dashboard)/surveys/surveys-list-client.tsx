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
  surveyDate: string;
  status: string;
  priority: string;
  confidentiality: string;
  ownerName: string;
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
  const [showCreate, setShowCreate] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [locationName, setLocationName] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [city, setCity] = React.useState("");
  const [state, setState] = React.useState("");
  const [country, setCountry] = React.useState("");
  const [surveyDate, setSurveyDate] = React.useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [priority, setPriority] = React.useState("MEDIUM");
  const [confidentiality, setConfidentiality] = React.useState("INTERNAL");
  const [description, setDescription] = React.useState("");
  const [assignedMemberIds, setAssignedMemberIds] = React.useState<string[]>([]);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);

  const filtered = surveys.filter((s) => {
    if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      s.referenceNo.toLowerCase().includes(q) ||
      s.title.toLowerCase().includes(q) ||
      s.locationName.toLowerCase().includes(q) ||
      s.city.toLowerCase().includes(q)
    );
  });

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

    router.push(`/surveys/${res.data.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Location Surveys</h1>
          <p className="text-sm text-muted-foreground">
            Manage site evaluations, inspections, research findings, costs, and negotiations.
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" />
            {showCreate ? "Cancel" : "New Location Survey"}
          </Button>
        )}
      </div>

      {showCreate && canCreate && (
        <Card>
          <CardHeader>
            <CardTitle>Create Location Survey</CardTitle>
            <CardDescription>
              Assigns a unique reference number (SRV-YYYY-NNNN) and confidentiality classification.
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
                placeholder="Survey Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                required
                placeholder="Location Name *"
                value={locationName}
                onChange={(e) => setLocationName(e.target.value)}
              />
              <Input
                type="date"
                required
                value={surveyDate}
                onChange={(e) => setSurveyDate(e.target.value)}
              />
              <Input
                required
                className="md:col-span-2"
                placeholder="Street Address *"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
              <Input
                required
                placeholder="City *"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
              <Input
                placeholder="State / Province"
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
                <option value="CRITICAL">Priority: Critical</option>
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
                className="md:col-span-2"
                placeholder="General Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <div className="space-y-1.5 md:col-span-3">
                <label className="text-xs font-medium text-muted-foreground">
                  Assign Team Members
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
                  {saving ? "Creating..." : "Create Survey"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Authorized Surveys ({filtered.length})</CardTitle>
            <CardDescription>
              Results are automatically filtered by your role and confidentiality grants.
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <select
              className="h-9 rounded-md border border-input bg-card px-2 text-xs"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="PLANNED">Planned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="APPROVED">Approved</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
            </select>
            <Input
              className="w-60"
              placeholder="Search ref #, title, city..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <MapPin className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No authorized location surveys match your filters.
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs uppercase text-muted-foreground">
                  <th className="py-2.5 pr-4">Ref #</th>
                  <th className="py-2.5 pr-4">Survey & Location</th>
                  <th className="py-2.5 pr-4">Owner</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-4">Confidentiality</th>
                  <th className="py-2.5 text-right">Profile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-muted/40">
                    <td className="py-3 pr-4 font-mono text-xs font-medium">{s.referenceNo}</td>
                    <td className="py-3 pr-4">
                      <div className="font-medium">{s.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {s.locationName} • {s.city}, {s.country}
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-xs">{s.ownerName}</td>
                    <td className="py-3 pr-4">
                      <Badge variant="outline">{s.status}</Badge>
                    </td>
                    <td className="py-3 pr-4">
                      <Badge
                        variant={
                          s.confidentiality === "HIGHLY_CONFIDENTIAL"
                            ? "destructive"
                            : s.confidentiality === "CONFIDENTIAL"
                              ? "warning"
                              : "secondary"
                        }
                      >
                        {s.confidentiality}
                      </Badge>
                    </td>
                    <td className="py-3 text-right">
                      <Link
                        href={`/surveys/${s.id}`}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        Open Profile →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
