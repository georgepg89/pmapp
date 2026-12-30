"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Building2, Download, FileSpreadsheet, FileText, Presentation, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDateTimeIST } from "@/lib/utils";
import { deleteSurveyAction } from "@/modules/surveys/actions";
import {
  SurveyOverviewData,
  SurveyOverviewTab,
} from "./components/survey-overview-tab";
import type { ChecklistResponseRow } from "./components/survey-checklist-tab";
import {
  type SubVenueInspectionItem,
  SurveySubVenueInspectionTab,
} from "./components/survey-subvenue-inspection-tab";
import type { VenueGeneralDetails } from "@/modules/surveys/sub-venue-spec";
import type { ObservationRow } from "./components/survey-observations-tab";
import {
  AttachmentRow,
  ResearchFindingRow,
  SurveyAttachmentsTab,
} from "./components/survey-research-files-tab";
import type { SurveyCostEstimateItem } from "./components/survey-cost-tab";

const TABS = [
  { id: "checklist", label: "Field Checklist & Costs (₹)" },
  { id: "files", label: "Photos & Documents" },
  { id: "overview", label: "Venue Info & Team" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function SurveyProfileTabs({
  initialTab,
  linkedHotelCount = 0,
  canDelete = false,
  survey,
  inspectionDetails,
  subVenues,
  checklistResponses,
  attachments,
  templates,
  teamMembers,
  roles,
  permissions,
}: {
  initialTab?: string;
  linkedHotelCount?: number;
  canDelete?: boolean;
  survey: SurveyOverviewData;
  inspectionDetails: VenueGeneralDetails;
  subVenues: SubVenueInspectionItem[];
  checklistResponses: ChecklistResponseRow[];
  observations?: ObservationRow[];
  findings?: ResearchFindingRow[];
  attachments: AttachmentRow[];
  costEstimates?: SurveyCostEstimateItem[];
  costCategories?: Array<{ id: string; code: string; name: string }>;
  negotiationThreads?: Array<{ id: string; title: string; currentStage: string }>;
  tasks?: Array<{ id: string; referenceNo: string; title: string; status: string }>;
  milestones?: Array<{ id: string; title: string; status: string; dueDate: string }>;
  activityHistory?: Array<{ id: string; action: string; actorName: string; createdAt: string }>;
  templates: Array<{ id: string; name: string; category: string }>;
  teamMembers: Array<{ id: string; fullName: string; loginId: string }>;
  roles: Array<{ id: string; code: string; name: string }>;
  permissions: string[];
}) {
  const router = useRouter();
  const validTab = TABS.find((t) => t.id === initialTab)?.id ?? "checklist";
  const [activeTab, setActiveTab] = React.useState<TabId>(validTab);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const permSet = React.useMemo(() => new Set(permissions), [permissions]);

  async function handleDeleteThisVenue() {
    const ok = window.confirm(
      `Delete venue "${survey.referenceNo} — ${survey.title}"?\n\nUse this if you are not proceeding with this venue.`
    );
    if (!ok) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await deleteSurveyAction(survey.id);
    if (!res.ok) {
      setDeleting(false);
      setDeleteError(res.error.message);
      return;
    }
    router.push("/surveys");
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <Link
            href="/surveys"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Venues
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-primary">
              {survey.referenceNo}
            </span>
            <h1 className="text-2xl font-semibold tracking-tight">{survey.title}</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            {survey.locationName} • {survey.address}, {survey.city}
          </p>
          <p className="text-xs text-muted-foreground">
            Added by <span className="font-medium text-foreground">{survey.createdByName}</span>
            {survey.updatedByName ? (
              <>
                {" "}
                • Last updated by{" "}
                <span className="font-medium text-foreground">{survey.updatedByName}</span> (
                {formatDateTimeIST(survey.updatedAt)})
              </>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/hotels?venueId=${survey.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium hover:bg-accent"
          >
            <Building2 className="h-3.5 w-3.5 text-primary" />
            Nearby Hotels ({linkedHotelCount})
          </Link>
          <Link
            href={`/reports/venue/${survey.id}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#0A2E36] px-2.5 text-xs font-semibold text-white hover:bg-[#176C76]"
          >
            <Presentation className="h-3.5 w-3.5" />
            Presentation
          </Link>
          <a
            href={`/api/surveys/${survey.id}/venue-hotels-report?format=pdf`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#176C76] px-2.5 text-xs font-medium text-white hover:bg-[#0A2E36]"
          >
            <Download className="h-3.5 w-3.5" />
            PDF
          </a>
          <a
            href={`/api/surveys/${survey.id}/venue-hotels-report?format=docx`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium hover:bg-accent"
          >
            <FileText className="h-3.5 w-3.5 text-[#176C76]" />
            Word
          </a>
          <a
            href={`/api/surveys/${survey.id}/venue-hotels-report?format=xlsx`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-card px-2.5 text-xs font-medium hover:bg-accent"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Excel
          </a>
          {canDelete && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={deleting}
              onClick={handleDeleteThisVenue}
              className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deleting ? "Deleting..." : "Delete Venue"}
            </Button>
          )}
        </div>
      </div>

      {deleteError && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {deleteError}
        </div>
      )}

      {/* Clean 3-Tab Bar */}
      <div className="flex gap-2 overflow-x-auto border-b border-border pb-2">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`whitespace-nowrap rounded-md px-3.5 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            }`}
          >
            {tab.label}
            {tab.id === "files" && attachments.length > 0 ? ` (${attachments.length})` : ""}
          </button>
        ))}
      </div>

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

      {activeTab === "files" && (
        <SurveyAttachmentsTab
          surveyId={survey.id}
          attachments={attachments}
          canUpload={permSet.has("attachment:upload")}
          canDownload={permSet.has("attachment:download")}
        />
      )}

      {activeTab === "overview" && (
        <SurveyOverviewTab
          survey={survey}
          teamMembers={teamMembers}
          roles={roles}
          canEdit={permSet.has("survey:edit")}
          canManageConfidential={permSet.has("confidential:manage_grants")}
        />
      )}
    </div>
  );
}
