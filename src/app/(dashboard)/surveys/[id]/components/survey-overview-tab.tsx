"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  grantConfidentialAccessAction,
  revokeConfidentialAccessAction,
  updateSurveyAction,
} from "@/modules/surveys/actions";

export interface SurveyOverviewData {
  id: string;
  referenceNo: string;
  title: string;
  locationName: string;
  address: string;
  city: string;
  state: string | null;
  country: string;
  latitude: string | null;
  longitude: string | null;
  venueType: string;
  seatingCapacity: number | null;
  parkingCapacity: number | null;
  distanceFromAirportKm: string | null;
  surveyDate: string;
  ownerId: string;
  ownerName: string;
  status: string;
  priority: string;
  confidentiality: string;
  description: string | null;
  overallEvaluation: string | null;
  createdByName: string;
  createdAt: string;
  updatedByName: string | null;
  updatedAt: string;
  assignedMembers: Array<{ id: string; fullName: string; loginId: string }>;
  confidentialGrants: Array<{
    id: string;
    granteeLabel: string;
    canView: boolean;
    canEdit: boolean;
    canExport: boolean;
  }>;
}

export function SurveyOverviewTab({
  survey,
  teamMembers,
  roles,
  canEdit,
  canManageConfidential,
}: {
  survey: SurveyOverviewData;
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  roles: Array<{ id: string; code: string; name: string }>;
  canEdit: boolean;
  canManageConfidential: boolean;
}) {
  const router = useRouter();
  const [status, setStatus] = React.useState(survey.status);
  const [priority, setPriority] = React.useState(survey.priority);
  const [confidentiality, setConfidentiality] = React.useState(survey.confidentiality);
  const [venueType, setVenueType] = React.useState(survey.venueType);
  const [seatingCapacity, setSeatingCapacity] = React.useState(
    survey.seatingCapacity != null ? String(survey.seatingCapacity) : ""
  );
  const [parkingCapacity, setParkingCapacity] = React.useState(
    survey.parkingCapacity != null ? String(survey.parkingCapacity) : ""
  );
  const [distanceFromAirportKm, setDistanceFromAirportKm] = React.useState(
    survey.distanceFromAirportKm ?? ""
  );
  const [overallEvaluation, setOverallEvaluation] = React.useState(
    survey.overallEvaluation ?? ""
  );
  const [description, setDescription] = React.useState(survey.description ?? "");

  const [grantMode, setGrantMode] = React.useState<"USER" | "ROLE">("USER");
  const [granteeUserId, setGranteeUserId] = React.useState("");
  const [granteeRoleId, setGranteeRoleId] = React.useState("");
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  async function handleSaveOverview(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await updateSurveyAction({
      surveyId: survey.id,
      title: survey.title,
      locationName: survey.locationName,
      address: survey.address,
      city: survey.city,
      state: survey.state ?? "",
      country: survey.country,
      latitude: survey.latitude ? Number(survey.latitude) : null,
      longitude: survey.longitude ? Number(survey.longitude) : null,
      venueType,
      seatingCapacity: seatingCapacity ? Number(seatingCapacity) : null,
      parkingCapacity: parkingCapacity ? Number(parkingCapacity) : null,
      distanceFromAirportKm: distanceFromAirportKm ? Number(distanceFromAirportKm) : null,
      surveyDate: survey.surveyDate.slice(0, 10),
      ownerId: survey.ownerId,
      status,
      priority,
      confidentiality,
      description,
      overallEvaluation,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Survey overview updated." });
    router.refresh();
  }

  async function handleAddGrant(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const res = await grantConfidentialAccessAction({
      entityType: "SURVEY",
      entityId: survey.id,
      granteeUserId: grantMode === "USER" ? granteeUserId : null,
      granteeRoleId: grantMode === "ROLE" ? granteeRoleId : null,
      canView: true,
      canEdit: false,
      canExport: true,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setGranteeUserId("");
    setGranteeRoleId("");
    setFeedback({ type: "ok", text: "Confidential access grant recorded." });
    router.refresh();
  }

  async function handleRevokeGrant(grantId: string) {
    setFeedback(null);
    const res = await revokeConfidentialAccessAction(grantId, survey.id);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setFeedback({ type: "ok", text: "Access grant revoked." });
    router.refresh();
  }

  return (
    <div className="space-y-6">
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
            <CardTitle>Location & Evaluation Details</CardTitle>
            <CardDescription>
              Created by {survey.createdByName} on {survey.createdAt.slice(0, 10)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-xs text-muted-foreground">Location Name</span>
                <div className="font-medium">{survey.locationName}</div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Survey Date</span>
                <div className="font-medium">{survey.surveyDate.slice(0, 10)}</div>
              </div>
              <div className="col-span-2">
                <span className="text-xs text-muted-foreground">Address</span>
                <div>
                  {survey.address}, {survey.city}
                  {survey.state ? `, ${survey.state}` : ""}, {survey.country}
                </div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">GPS Coordinates</span>
                <div className="font-mono text-xs">
                  {survey.latitude && survey.longitude
                    ? `${survey.latitude}, ${survey.longitude}`
                    : "Not specified"}
                </div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Owner</span>
                <div className="font-medium">{survey.ownerName}</div>
              </div>
            </div>

            <form onSubmit={handleSaveOverview} className="space-y-3 border-t border-border pt-4">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <select
                  disabled={!canEdit}
                  className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                  value={venueType}
                  onChange={(e) => setVenueType(e.target.value)}
                >
                  <option value="INDOOR">Indoor</option>
                  <option value="OUTDOOR">Outdoor</option>
                  <option value="HYBRID">Hybrid</option>
                </select>
                <Input
                  disabled={!canEdit}
                  type="number"
                  min={0}
                  placeholder="Capacity (pax)"
                  value={seatingCapacity}
                  onChange={(e) => setSeatingCapacity(e.target.value)}
                />
                <Input
                  disabled={!canEdit}
                  type="number"
                  min={0}
                  placeholder="Parking slots"
                  value={parkingCapacity}
                  onChange={(e) => setParkingCapacity(e.target.value)}
                />
                <Input
                  disabled={!canEdit}
                  type="number"
                  step="any"
                  min={0}
                  placeholder="Airport (km)"
                  value={distanceFromAirportKm}
                  onChange={(e) => setDistanceFromAirportKm(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  disabled={!canEdit}
                  className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="DRAFT">Draft</option>
                  <option value="PLANNED">Planned</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="UNDER_REVIEW">Under Review</option>
                  <option value="APPROVED">Approved</option>
                  <option value="ON_HOLD">On Hold</option>
                  <option value="COMPLETED">Completed</option>
                </select>
                <select
                  disabled={!canEdit}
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
                  disabled={!canEdit}
                  className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                  value={confidentiality}
                  onChange={(e) => setConfidentiality(e.target.value)}
                >
                  <option value="GENERAL">General</option>
                  <option value="INTERNAL">Internal</option>
                  <option value="CONFIDENTIAL">Confidential</option>
                  <option value="HIGHLY_CONFIDENTIAL">Highly Confidential</option>
                </select>
              </div>
              <Input
                disabled={!canEdit}
                placeholder="General Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <textarea
                disabled={!canEdit}
                rows={3}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                placeholder="Overall site evaluation summary..."
                value={overallEvaluation}
                onChange={(e) => setOverallEvaluation(e.target.value)}
              />
              {canEdit && <Button type="submit">Save Overview</Button>}
            </form>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Assigned Survey Team ({survey.assignedMembers.length})</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {survey.assignedMembers.map((m) => (
                <Badge key={m.id} variant="secondary">
                  {m.fullName} ({m.loginId})
                </Badge>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-primary" /> Confidentiality Access Control
              </CardTitle>
              <CardDescription>
                Explicit grants required when survey classification is Confidential or Highly Confidential.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {canManageConfidential && (
                <form onSubmit={handleAddGrant} className="flex flex-wrap gap-2">
                  <select
                    className="h-9 rounded-md border border-input bg-card px-2 text-xs"
                    value={grantMode}
                    onChange={(e) => setGrantMode(e.target.value as "USER" | "ROLE")}
                  >
                    <option value="USER">Team Member</option>
                    <option value="ROLE">Role</option>
                  </select>
                  {grantMode === "USER" ? (
                    <select
                      required
                      className="h-9 flex-1 rounded-md border border-input bg-card px-2 text-xs"
                      value={granteeUserId}
                      onChange={(e) => setGranteeUserId(e.target.value)}
                    >
                      <option value="">Select user...</option>
                      {teamMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName} ({m.loginId})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      required
                      className="h-9 flex-1 rounded-md border border-input bg-card px-2 text-xs"
                      value={granteeRoleId}
                      onChange={(e) => setGranteeRoleId(e.target.value)}
                    >
                      <option value="">Select role...</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <Button type="submit" size="sm">
                    Grant Access
                  </Button>
                </form>
              )}

              <div className="divide-y divide-border text-xs">
                {survey.confidentialGrants.length === 0 ? (
                  <p className="text-muted-foreground">No explicit confidential grants configured.</p>
                ) : (
                  survey.confidentialGrants.map((g) => (
                    <div key={g.id} className="flex items-center justify-between py-2">
                      <span>{g.granteeLabel}</span>
                      {canManageConfidential && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleRevokeGrant(g.id)}
                        >
                          Revoke
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
