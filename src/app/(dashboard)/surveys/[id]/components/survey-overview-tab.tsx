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
  const [title, setTitle] = React.useState(survey.title);
  const [locationName, setLocationName] = React.useState(survey.locationName);
  const [address, setAddress] = React.useState(survey.address);
  const [city, setCity] = React.useState(survey.city);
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
      title,
      locationName,
      address,
      city,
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
            <CardTitle>Venue Information &amp; Status</CardTitle>
            <CardDescription>
              Created by {survey.createdByName} on {survey.createdAt.slice(0, 10)} • Owner:{" "}
              {survey.ownerName}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSaveOverview} className="space-y-3">
              <div className="grid gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Venue Name</label>
                  <Input
                    disabled={!canEdit}
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Area / Locality
                  </label>
                  <Input
                    disabled={!canEdit}
                    required
                    value={locationName}
                    onChange={(e) => setLocationName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Address</label>
                  <Input
                    disabled={!canEdit}
                    required
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">City</label>
                  <Input
                    disabled={!canEdit}
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Status</label>
                  <select
                    disabled={!canEdit}
                    className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="PLANNED">Planned</option>
                    <option value="IN_PROGRESS">Inspection In Progress</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="APPROVED">Shortlisted / Approved</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="COMPLETED">Finalized</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">
                    Airport Distance (km)
                  </label>
                  <Input
                    disabled={!canEdit}
                    type="number"
                    step="any"
                    min={0}
                    placeholder="e.g. 22"
                    value={distanceFromAirportKm}
                    onChange={(e) => setDistanceFromAirportKm(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Access Level</label>
                  <select
                    disabled={!canEdit}
                    className="h-9 w-full rounded-md border border-input bg-card px-2 text-xs"
                    value={confidentiality}
                    onChange={(e) => setConfidentiality(e.target.value)}
                  >
                    <option value="GENERAL">General</option>
                    <option value="INTERNAL">Internal Team</option>
                    <option value="CONFIDENTIAL">Confidential</option>
                    <option value="HIGHLY_CONFIDENTIAL">Highly Confidential</option>
                  </select>
                </div>
              </div>

              <textarea
                disabled={!canEdit}
                rows={3}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                placeholder="Overall venue evaluation notes..."
                value={overallEvaluation}
                onChange={(e) => setOverallEvaluation(e.target.value)}
              />
              {canEdit && <Button type="submit" size="sm">Save Venue Info</Button>}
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

          {(confidentiality === "CONFIDENTIAL" ||
            confidentiality === "HIGHLY_CONFIDENTIAL" ||
            survey.confidentialGrants.length > 0) && (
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
          )}
        </div>
      </div>
    </div>
  );
}
