"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDateTimeIST } from "@/lib/utils";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  SurveyOverviewData,
  SurveyOverviewTab,
} from "./components/survey-overview-tab";
import {
  ChecklistResponseRow,
} from "./components/survey-checklist-tab";
import {
  type SubVenueInspectionItem,
  SurveySubVenueInspectionTab,
} from "./components/survey-subvenue-inspection-tab";
import type { VenueGeneralDetails } from "@/modules/surveys/sub-venue-spec";
import {
  ObservationRow,
  SurveyObservationsTab,
} from "./components/survey-observations-tab";
import {
  AttachmentRow,
  ResearchFindingRow,
  SurveyAttachmentsTab,
  SurveyResearchTab,
} from "./components/survey-research-files-tab";
import {
  SurveyCostEstimateItem,
  SurveyCostTab,
} from "./components/survey-cost-tab";

const TABS = [
  { id: "overview", label: "A. Overview" },
  { id: "checklist", label: "B. Field Checklist & Sub-Venues" },
  { id: "proscons", label: "C. Pros & Cons" },
  { id: "notes", label: "D. General Notes" },
  { id: "research", label: "E. Research" },
  { id: "files", label: "F. Documents" },
  { id: "costs", label: "G. Cost Estimation" },
  { id: "negotiations", label: "H. Negotiations" },
  { id: "tasks", label: "I. Tasks" },
  { id: "milestones", label: "J. Timeline" },
  { id: "activity", label: "K. Activity" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function SurveyProfileTabs({
  initialTab,
  survey,
  inspectionDetails,
  subVenues,
  checklistResponses,
  observations,
  findings,
  attachments,
  costEstimates,
  costCategories,
  negotiationThreads,
  tasks,
  milestones,
  activityHistory,
  templates,
  teamMembers,
  roles,
  permissions,
}: {
  initialTab?: string;
  survey: SurveyOverviewData;
  inspectionDetails: VenueGeneralDetails;
  subVenues: SubVenueInspectionItem[];
  checklistResponses: ChecklistResponseRow[];
  observations: ObservationRow[];
  findings: ResearchFindingRow[];
  attachments: AttachmentRow[];
  costEstimates: SurveyCostEstimateItem[];
  costCategories: Array<{ id: string; code: string; name: string }>;
  negotiationThreads: Array<{ id: string; title: string; currentStage: string }>;
  tasks: Array<{ id: string; referenceNo: string; title: string; status: string }>;
  milestones: Array<{ id: string; title: string; status: string; dueDate: string }>;
  activityHistory: Array<{ id: string; action: string; actorName: string; createdAt: string }>;
  templates: Array<{ id: string; name: string; category: string }>;
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  roles: Array<{ id: string; code: string; name: string }>;
  permissions: string[];
}) {
  const validTab = TABS.find((t) => t.id === initialTab)?.id ?? "checklist";
  const [activeTab, setActiveTab] = React.useState<TabId>(validTab);
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/surveys"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Surveys
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-primary">
              {survey.referenceNo}
            </span>
            <h1 className="text-2xl font-semibold tracking-tight">{survey.title}</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {survey.locationName} • {survey.city}, {survey.country}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{survey.status}</Badge>
          <Badge variant="secondary">{survey.priority}</Badge>
          <Badge
            variant={
              survey.confidentiality === "HIGHLY_CONFIDENTIAL"
                ? "destructive"
                : survey.confidentiality === "CONFIDENTIAL"
                  ? "warning"
                  : "default"
            }
          >
            {survey.confidentiality}
          </Badge>
        </div>
      </div>

      {/* Section Navigation */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-border pb-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "overview" && (
        <SurveyOverviewTab
          survey={survey}
          teamMembers={teamMembers}
          roles={roles}
          canEdit={permSet.has("survey:edit")}
          canManageConfidential={permSet.has("confidential:manage_grants")}
        />
      )}

      {activeTab === "checklist" && (
        <SurveySubVenueInspectionTab
          survey={{
            id: survey.id,
            referenceNo: survey.referenceNo,
            title: survey.title,
            locationName: survey.locationName,
            address: survey.address,
            city: survey.city,
          }}
          inspectionDetails={inspectionDetails}
          subVenues={subVenues}
          legacyResponses={checklistResponses}
          templates={templates}
          canEdit={permSet.has("checklist_response:edit") || permSet.has("survey:edit")}
        />
      )}

      {activeTab === "proscons" && (
        <SurveyObservationsTab
          surveyId={survey.id}
          items={observations}
          mode="PROS_CONS"
          canCreate={permSet.has("observation:create")}
        />
      )}

      {activeTab === "notes" && (
        <SurveyObservationsTab
          surveyId={survey.id}
          items={observations}
          mode="NOTES"
          canCreate={permSet.has("observation:create")}
        />
      )}

      {activeTab === "research" && (
        <SurveyResearchTab
          surveyId={survey.id}
          findings={findings}
          canCreate={permSet.has("research:create")}
        />
      )}

      {activeTab === "files" && (
        <SurveyAttachmentsTab
          surveyId={survey.id}
          attachments={attachments}
          canUpload={permSet.has("attachment:upload")}
          canDownload={permSet.has("attachment:download")}
        />
      )}

      {activeTab === "costs" && (
        <SurveyCostTab
          surveyId={survey.id}
          estimates={costEstimates}
          categories={costCategories}
          permissions={permissions}
        />
      )}

      {activeTab === "negotiations" && (
        <Card>
          <CardHeader>
            <CardTitle>Negotiation History ({negotiationThreads.length})</CardTitle>
            <CardDescription>
              Commercial threads and counterparty discussions linked to this survey.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {negotiationThreads.length === 0 ? (
              <p className="text-muted-foreground">No negotiation threads created yet.</p>
            ) : (
              negotiationThreads.map((n) => (
                <div key={n.id} className="flex items-center justify-between border-b py-2 last:border-0">
                  <Link href={`/negotiations?surveyId=${survey.id}`} className="font-medium text-primary hover:underline">
                    {n.title}
                  </Link>
                  <Badge variant="outline">{n.currentStage}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "tasks" && (
        <Card>
          <CardHeader>
            <CardTitle>Tasks & Follow-Ups ({tasks.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {tasks.length === 0 ? (
              <p className="text-muted-foreground">No tasks linked to this survey yet.</p>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between border-b py-2 last:border-0">
                  <Link href={`/tasks/${t.id}`} className="font-medium text-primary hover:underline">
                    {t.referenceNo} — {t.title}
                  </Link>
                  <Badge variant="outline">{t.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "milestones" && (
        <Card>
          <CardHeader>
            <CardTitle>Timeline & Milestones ({milestones.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {milestones.length === 0 ? (
              <p className="text-muted-foreground">No milestones scheduled yet.</p>
            ) : (
              milestones.map((m) => (
                <div key={m.id} className="flex items-center justify-between border-b py-2 last:border-0">
                  <div>
                    <div className="font-medium">{m.title}</div>
                    <div className="text-xs text-muted-foreground">Due {m.dueDate.slice(0, 10)}</div>
                  </div>
                  <Badge variant="outline">{m.status}</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "activity" && (
        <Card>
          <CardHeader>
            <CardTitle>Survey Activity History ({activityHistory.length})</CardTitle>
            <CardDescription>Append-only audit trail for this location survey.</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-border text-xs">
            {activityHistory.length === 0 ? (
              <p className="py-4 text-muted-foreground">No audit events recorded yet.</p>
            ) : (
              activityHistory.map((ev) => (
                <div key={ev.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <Badge variant="outline">{ev.action}</Badge>{" "}
                    <span className="ml-2 text-muted-foreground">{ev.actorName}</span>
                  </div>
                  <span className="font-mono text-muted-foreground">
                    {formatDateTimeIST(ev.createdAt)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
