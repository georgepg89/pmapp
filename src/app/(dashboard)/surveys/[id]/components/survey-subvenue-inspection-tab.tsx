"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  MessageSquarePlus,
  Plus,
  Save,
  Trees,
  Trash2,
  Warehouse,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTimeIST } from "@/lib/utils";
import {
  createSubVenueAction,
  deleteSubVenueAction,
  saveSubVenueInspectionAction,
  saveVenueInspectionDetailsAction,
  toggleSubVenueSelectionAction,
} from "@/modules/surveys/actions";
import {
  computeCombinedSubVenuesSummary,
  computeSubVenueTotals,
  formatIndianFigures,
  formatInr,
  formatInrScaleHint,
  getSectionsForSubVenueType,
  SUB_VENUE_TYPE_LABELS,
  type SubVenueQuestion,
  type SubVenueResponsesMap,
  type SubVenueTypeCode,
  type VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";
import type { ChecklistResponseRow } from "./survey-checklist-tab";

export interface SubVenueInspectionItem {
  id: string;
  name: string;
  subVenueType: SubVenueTypeCode;
  isSelectedForEvent: boolean;
  usableAreaSqFt: string | null;
  seatingCapacity: number | null;
  parkingCapacity: number | null;
  quotedRentalInr: string;
  additionalCostInr: string;
  totalEstimatedCostInr: string;
  responses: SubVenueResponsesMap;
  inspectedByName: string | null;
  updatedAt: string;
}

function getNowIstDateTimeLocal(): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 16);
}

function isIsoDateTimeLocal(val: string | undefined): boolean {
  return Boolean(val && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(val));
}

export function SurveySubVenueInspectionTab({
  survey,
  inspectionDetails,
  subVenues,
  legacyResponses,
  templates,
  canEdit,
}: {
  survey: {
    id: string;
    referenceNo: string;
    title: string;
    locationName: string;
    address: string;
    city: string;
  };
  inspectionDetails: VenueGeneralDetails;
  subVenues: SubVenueInspectionItem[];
  legacyResponses: ChecklistResponseRow[];
  templates: Array<{ id: string; name: string; category: string }>;
  canEdit: boolean;
}) {
  const router = useRouter();
  const topRef = React.useRef<HTMLDivElement | null>(null);

  const initiallyHasGeneralSaved = Boolean(
    inspectionDetails.contactPersonName ||
      inspectionDetails.teamResponsiveness ||
      inspectionDetails.decisionMakerStatus ||
      inspectionDetails.availableDateFrom ||
      (inspectionDetails.availableDateRanges &&
        inspectionDetails.availableDateRanges.some((r) => r.from || r.to)) ||
      inspectionDetails.availableDates ||
      inspectionDetails.generalVenueComments
  );

  // Top-level Page 1 VENUE DETAILS state — starts collapsed once saved!
  const [generalSaved, setGeneralSaved] = React.useState(initiallyHasGeneralSaved);
  const [showGeneralDetails, setShowGeneralDetails] = React.useState(
    !initiallyHasGeneralSaved
  );
  const [generalForm, setGeneralForm] = React.useState<VenueGeneralDetails>(() => {
    const initialRanges =
      inspectionDetails.availableDateRanges &&
      inspectionDetails.availableDateRanges.length > 0
        ? inspectionDetails.availableDateRanges
        : [
            {
              from: inspectionDetails.availableDateFrom ?? "",
              to: inspectionDetails.availableDateTo ?? "",
            },
          ];
    return {
      inspectionDateTime:
        inspectionDetails.inspectionDateTime || getNowIstDateTimeLocal(),
      availableDateFrom: initialRanges[0]?.from ?? "",
      availableDateTo: initialRanges[0]?.to ?? "",
      availableDateRanges: initialRanges,
      contactPersonName: inspectionDetails.contactPersonName ?? "",
      contactPersonComments: inspectionDetails.contactPersonComments ?? "",
      teamResponsiveness: inspectionDetails.teamResponsiveness ?? "",
      teamResponsivenessComments: inspectionDetails.teamResponsivenessComments ?? "",
      decisionMakerStatus: inspectionDetails.decisionMakerStatus ?? "",
      decisionMakerComments: inspectionDetails.decisionMakerComments ?? "",
      availableDates: inspectionDetails.availableDates ?? "",
      availableDatesComments: inspectionDetails.availableDatesComments ?? "",
      generalVenueComments: inspectionDetails.generalVenueComments ?? "",
    };
  });
  const [savingGeneral, setSavingGeneral] = React.useState(false);

  // Optimistic selection map for instant combination calculator
  const [selectedMap, setSelectedMap] = React.useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    for (const sv of subVenues) {
      m[sv.id] = sv.isSelectedForEvent;
    }
    return m;
  });

  React.useEffect(() => {
    const m: Record<string, boolean> = {};
    for (const sv of subVenues) {
      m[sv.id] = sv.isSelectedForEvent;
    }
    setSelectedMap(m);
  }, [subVenues]);

  // Active sub-venue editor state — saved checklists stay CLOSED by default (only brand-new empty ones open)
  const [activeSubVenueId, setActiveSubVenueId] = React.useState<string>(() => {
    const brandNewEmpty = subVenues.find(
      (sv) => Object.keys(sv.responses ?? {}).length === 0
    );
    return brandNewEmpty?.id ?? "";
  });
  const [showAddSubForm, setShowAddSubForm] = React.useState(subVenues.length === 0);
  const [newSubName, setNewSubName] = React.useState("");
  const [newSubType, setNewSubType] = React.useState<SubVenueTypeCode>("INDOOR_HALL");
  const [creatingSub, setCreatingSub] = React.useState(false);

  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Active sub-venue draft state so live calculator reflects unsaved edits too
  const activeSubVenue = React.useMemo(
    () => subVenues.find((s) => s.id === activeSubVenueId) ?? null,
    [subVenues, activeSubVenueId]
  );

  const [draftName, setDraftName] = React.useState(activeSubVenue?.name ?? "");
  const [draftType, setDraftType] = React.useState<SubVenueTypeCode>(
    activeSubVenue?.subVenueType ?? "INDOOR_HALL"
  );
  const [draftResponses, setDraftResponses] = React.useState<SubVenueResponsesMap>(
    activeSubVenue?.responses ?? {}
  );
  const [dirtyKeys, setDirtyKeys] = React.useState<Set<string>>(() => new Set());
  const [isDirty, setIsDirty] = React.useState(false);
  const [savingSub, setSavingSub] = React.useState(false);

  React.useEffect(() => {
    if (activeSubVenue) {
      setDraftName(activeSubVenue.name);
      setDraftType(activeSubVenue.subVenueType);
      setDraftResponses(activeSubVenue.responses ?? {});
      setDirtyKeys(new Set());
      setIsDirty(false);
    }
  }, [activeSubVenue]);

  // Combined live summary (uses live draft values for active sub-venue!)
  const combinedSummary = React.useMemo(() => {
    return computeCombinedSubVenuesSummary(
      subVenues.map((sv) => ({
        id: sv.id,
        name: sv.id === activeSubVenueId ? draftName || sv.name : sv.name,
        subVenueType: sv.id === activeSubVenueId ? draftType : sv.subVenueType,
        isSelectedForEvent: selectedMap[sv.id] ?? sv.isSelectedForEvent,
        responses: sv.id === activeSubVenueId ? draftResponses : sv.responses,
      }))
    );
  }, [subVenues, activeSubVenueId, draftName, draftType, draftResponses, selectedMap]);

  async function handleSaveGeneral(e: React.FormEvent) {
    e.preventDefault();
    setSavingGeneral(true);
    setFeedback(null);
    const res = await saveVenueInspectionDetailsAction({
      surveyId: survey.id,
      ...generalForm,
    });
    setSavingGeneral(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setGeneralSaved(true);
    setShowGeneralDetails(false);
    setFeedback({ type: "ok", text: "✓ Venue contact & visit details saved." });
    router.refresh();
  }

  async function handleCreateSubVenue(e: React.FormEvent) {
    e.preventDefault();
    if (!newSubName.trim()) return;
    setCreatingSub(true);
    setFeedback(null);
    const res = await createSubVenueAction({
      surveyId: survey.id,
      name: newSubName.trim(),
      subVenueType: newSubType,
    });
    setCreatingSub(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    setNewSubName("");
    setShowAddSubForm(false);
    setActiveSubVenueId(res.data.id);
    setFeedback({
      type: "ok",
      text: `Created sub-venue checklist (${SUB_VENUE_TYPE_LABELS[newSubType]}). Fill in the questions below and tap Save when finished.`,
    });
    router.refresh();
  }

  async function handleToggleSelected(subVenueId: string, nextVal: boolean) {
    setSelectedMap((prev) => ({ ...prev, [subVenueId]: nextVal }));
    if (!canEdit) return;
    const res = await toggleSubVenueSelectionAction({
      subVenueId,
      isSelectedForEvent: nextVal,
    });
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    router.refresh();
  }

  async function handleSelectOnlyOne(targetId: string) {
    const nextMap: Record<string, boolean> = {};
    for (const sv of subVenues) {
      nextMap[sv.id] = sv.id === targetId;
    }
    setSelectedMap(nextMap);
    if (!canEdit) return;
    await Promise.all(
      subVenues.map((sv) =>
        toggleSubVenueSelectionAction({
          subVenueId: sv.id,
          isSelectedForEvent: sv.id === targetId,
        })
      )
    );
    router.refresh();
  }

  async function handleSelectAll() {
    const nextMap: Record<string, boolean> = {};
    for (const sv of subVenues) {
      nextMap[sv.id] = true;
    }
    setSelectedMap(nextMap);
    if (!canEdit) return;
    await Promise.all(
      subVenues.map((sv) =>
        toggleSubVenueSelectionAction({
          subVenueId: sv.id,
          isSelectedForEvent: true,
        })
      )
    );
    router.refresh();
  }

  async function handleSaveActiveSubVenue() {
    if (!activeSubVenue) return;
    setSavingSub(true);
    setFeedback(null);
    const res = await saveSubVenueInspectionAction({
      subVenueId: activeSubVenue.id,
      name: draftName.trim() || activeSubVenue.name,
      subVenueType: draftType,
      isSelectedForEvent: selectedMap[activeSubVenue.id] ?? activeSubVenue.isSelectedForEvent,
      responses: draftResponses,
      changedKeys: Array.from(dirtyKeys),
    });
    setSavingSub(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    const savedLabel = draftName.trim() || activeSubVenue.name;
    setDirtyKeys(new Set());
    setIsDirty(false);
    // Automatically collapse the checklist after saving so the screen stays clean and unconfusing
    setActiveSubVenueId("");
    setFeedback({
      type: "ok",
      text: `✓ Saved "${savedLabel}" — Total Estimated Cost: ${formatInr(
        res.data.totalEstimatedCostInr
      )}. Checklist closed (click "Edit / View" anytime to reopen).`,
    });
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    router.refresh();
  }

  async function handleDeleteSubVenue(subVenueId: string, subName: string) {
    if (!window.confirm(`Remove sub-venue checklist "${subName}"?`)) return;
    const res = await deleteSubVenueAction(subVenueId);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    if (activeSubVenueId === subVenueId) {
      setActiveSubVenueId("");
    }
    setFeedback({ type: "ok", text: `Removed sub-venue "${subName}".` });
    router.refresh();
  }

  function updateQuestionAnswer(
    key: string,
    patch: { value?: string | number | null; comment?: string | null }
  ) {
    setDraftResponses((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        ...patch,
      },
    }));
    setDirtyKeys((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      return next;
    });
    setIsDirty(true);
  }

  const activeTotals = React.useMemo(
    () => computeSubVenueTotals(draftType, draftResponses),
    [draftType, draftResponses]
  );

  const activeSections = React.useMemo(
    () => getSectionsForSubVenueType(draftType),
    [draftType]
  );

  return (
    <div ref={topRef} className="space-y-6">
      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 rounded-md border p-3 text-sm font-medium ${
            feedback.type === "ok"
              ? "border-emerald-300 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs opacity-70 hover:opacity-100"
            aria-label="Dismiss message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* PART 1: VENUE DETAILS (Top-Level Contact & Visit Header from Page 1 of Checklist) */}
      <Card className={generalSaved && !showGeneralDetails ? "border-emerald-200 bg-emerald-50/20" : ""}>
        <CardHeader
          className="cursor-pointer pb-3"
          onClick={() => setShowGeneralDetails((v) => !v)}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">
                  Venue Visit &amp; Contact Details — {survey.title}
                </CardTitle>
                {generalSaved && (
                  <Badge variant="success" className="gap-1">
                    <CheckCircle2 className="h-3 w-3" /> Saved
                  </Badge>
                )}
              </div>
              <CardDescription>
                {survey.locationName}, {survey.address}, {survey.city}
                {generalForm.contactPersonName
                  ? ` • Contact: ${generalForm.contactPersonName}`
                  : " • Tap to fill person contacted, responsiveness & available dates"}
              </CardDescription>
            </div>
            <Button type="button" variant="outline" size="sm">
              {showGeneralDetails ? (
                <>
                  Close <ChevronUp className="h-4 w-4" />
                </>
              ) : (
                <>
                  {generalSaved ? "Edit Visit Info" : "Fill Visit Info"}{" "}
                  <ChevronDown className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </CardHeader>

        {showGeneralDetails && (
          <CardContent>
            <form onSubmit={handleSaveGeneral} className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium">
                    <Calendar className="h-3.5 w-3.5 text-primary" />
                    Date &amp; Time of Inspection (IST)
                  </label>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        setGeneralForm((p) => ({
                          ...p,
                          inspectionDateTime: getNowIstDateTimeLocal(),
                        }))
                      }
                      className="text-[11px] font-medium text-primary hover:underline"
                    >
                      Set Current Date &amp; Time
                    </button>
                  )}
                </div>
                <Input
                  type="datetime-local"
                  disabled={!canEdit}
                  value={
                    isIsoDateTimeLocal(generalForm.inspectionDateTime)
                      ? generalForm.inspectionDateTime!.slice(0, 16)
                      : ""
                  }
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, inspectionDateTime: e.target.value }))
                  }
                />
                {generalForm.inspectionDateTime &&
                  !isIsoDateTimeLocal(generalForm.inspectionDateTime) && (
                    <p className="text-[11px] text-muted-foreground">
                      Previously recorded: {generalForm.inspectionDateTime} (pick from calendar above to standardize)
                    </p>
                  )}
              </div>

              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium">
                  <Calendar className="h-3.5 w-3.5 text-primary" />
                  Available Dates for Proposed Event (Multiple Ranges Allowed)
                </label>
                <div className="space-y-1.5">
                  {(generalForm.availableDateRanges ?? [{ from: "", to: "" }]).map(
                    (range, idx, arr) => (
                      <div key={`venue-range-${idx}`} className="flex items-center gap-1.5">
                        <div className="grid flex-1 grid-cols-2 gap-1.5">
                          <Input
                            type="date"
                            disabled={!canEdit}
                            aria-label={`Available from date ${idx + 1}`}
                            value={range.from}
                            onChange={(e) => {
                              const next = arr.map((r, i) =>
                                i === idx ? { ...r, from: e.target.value } : r
                              );
                              setGeneralForm((p) => ({
                                ...p,
                                availableDateRanges: next,
                                availableDateFrom: next[0]?.from ?? "",
                                availableDateTo: next[0]?.to ?? "",
                              }));
                            }}
                          />
                          <Input
                            type="date"
                            disabled={!canEdit}
                            aria-label={`Available to date ${idx + 1}`}
                            value={range.to}
                            onChange={(e) => {
                              const next = arr.map((r, i) =>
                                i === idx ? { ...r, to: e.target.value } : r
                              );
                              setGeneralForm((p) => ({
                                ...p,
                                availableDateRanges: next,
                                availableDateFrom: next[0]?.from ?? "",
                                availableDateTo: next[0]?.to ?? "",
                              }));
                            }}
                          />
                        </div>
                        {canEdit && arr.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = arr.filter((_, i) => i !== idx);
                              setGeneralForm((p) => ({
                                ...p,
                                availableDateRanges: next,
                                availableDateFrom: next[0]?.from ?? "",
                                availableDateTo: next[0]?.to ?? "",
                              }));
                            }}
                            className="rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                            title="Remove date range"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    )
                  )}
                </div>
                {canEdit && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setGeneralForm((p) => ({
                          ...p,
                          availableDateRanges: [
                            ...(p.availableDateRanges ?? [{ from: "", to: "" }]),
                            { from: "", to: "" },
                          ],
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/5 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/10"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Date Range
                    </button>
                  </div>
                )}
                <Input
                  disabled={!canEdit}
                  placeholder="Optional notes on available dates..."
                  value={generalForm.availableDates ?? ""}
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, availableDates: e.target.value }))
                  }
                  className="h-8 text-xs"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Name &amp; Designation of Person Contacted
                </label>
                <Input
                  disabled={!canEdit}
                  placeholder="e.g. Mr. Rajesh Menon — General Manager"
                  value={generalForm.contactPersonName ?? ""}
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, contactPersonName: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">
                  Event Management Team&apos;s Responsiveness &amp; Cooperation
                </label>
                <select
                  disabled={!canEdit}
                  className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                  value={generalForm.teamResponsiveness ?? ""}
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, teamResponsiveness: e.target.value }))
                  }
                >
                  <option value="">-- Select responsiveness --</option>
                  <option value="Excellent — Very Cooperative & Proactive">
                    Excellent — Very Cooperative &amp; Proactive
                  </option>
                  <option value="Good — Cooperative">Good — Cooperative</option>
                  <option value="Fair — Slow / Needs Follow-Up">
                    Fair — Slow / Needs Follow-Up
                  </option>
                  <option value="Poor — Uncooperative">Poor — Uncooperative</option>
                </select>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-medium">
                  Is Person Contacted an Authorised Decision-Maker? Is Senior Meeting Required?
                </label>
                <select
                  disabled={!canEdit}
                  className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                  value={generalForm.decisionMakerStatus ?? ""}
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, decisionMakerStatus: e.target.value }))
                  }
                >
                  <option value="">-- Select decision-maker status --</option>
                  <option value="Yes — Authorised Decision-Maker (No Further Escalation Needed)">
                    Yes — Authorised Decision-Maker (No Further Escalation Needed)
                  </option>
                  <option value="Venue Manager — Final Discount Requires MD / Board Meeting">
                    Venue Manager — Final Discount Requires MD / Board Meeting
                  </option>
                  <option value="Coordinator Only — Senior Decision-Maker Meeting Required">
                    Coordinator Only — Senior Decision-Maker Meeting Required
                  </option>
                </select>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-medium">
                  Comments / Observations (Contact, Dates &amp; General Venue Overview)
                </label>
                <textarea
                  disabled={!canEdit}
                  rows={2}
                  className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                  placeholder="Optional comments on contact person, senior meeting requirement, or overall campus notes..."
                  value={generalForm.generalVenueComments ?? ""}
                  onChange={(e) =>
                    setGeneralForm((p) => ({ ...p, generalVenueComments: e.target.value }))
                  }
                />
              </div>

              {canEdit && (
                <div className="md:col-span-2">
                  <Button type="submit" size="sm" disabled={savingGeneral}>
                    <Save className="h-4 w-4" />
                    {savingGeneral ? "Saving..." : "Save Venue Visit Details"}
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        )}
      </Card>

      {/* PART 2: COMBINED SUB-VENUE CALCULATOR & SELECTOR (1 or Multiple Sub-Venues in ₹) */}
      {subVenues.length > 0 && (
        <Card className="border-blue-300 bg-blue-50/40">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calculator className="h-5 w-5 text-blue-700" />
                <div>
                  <CardTitle className="text-base text-slate-900">
                    Combined Sub-Venue Calculator &amp; Event Selection (₹ INR)
                  </CardTitle>
                  <CardDescription>
                    Tick one sub-venue or combine multiple sub-venues below to instantly calculate total ₹ costs, seating, area, and facilities.
                  </CardDescription>
                </div>
              </div>
              {subVenues.length > 1 && (
                <Button type="button" size="sm" variant="outline" onClick={handleSelectAll}>
                  Select All ({subVenues.length})
                </Button>
              )}
            </div>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Grand Totals Banner */}
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-blue-300 bg-blue-700 p-3.5 text-white">
                <div className="text-xs text-blue-100">
                  Combined Grand Total ({combinedSummary.selectedCount} selected)
                </div>
                <div className="mt-1 text-2xl font-bold">
                  {formatInr(combinedSummary.grandTotalInr)}
                </div>
                <div className="mt-1 text-[11px] text-blue-100">
                  Rent: {formatInr(combinedSummary.totalQuotedRentalInr)} + Add-ons/Tax:{" "}
                  {formatInr(combinedSummary.totalAdditionalCostInr)}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-3.5">
                <div className="text-xs text-muted-foreground">Combined Seating Capacity</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {combinedSummary.totalSeatingCapacity.toLocaleString()} pax
                </div>
                <div className="mt-1 text-[11px] font-medium text-blue-700">
                  80% Planning Capacity:{" "}
                  <strong>
                    {Math.floor(combinedSummary.totalSeatingCapacity * 0.8).toLocaleString()} pax
                  </strong>
                </div>
                <div className="text-[11px] text-muted-foreground">
                  Extra Chairs to Hire:{" "}
                  <strong>{combinedSummary.totalAdditionalChairs.toLocaleString()}</strong>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-3.5">
                <div className="text-xs text-muted-foreground">Combined Usable Area</div>
                <div className="mt-1 text-2xl font-bold text-slate-900">
                  {combinedSummary.totalUsableAreaSqFt.toLocaleString()} sq. ft.
                </div>
                <div className="mt-1 text-[11px] text-muted-foreground">
                  {combinedSummary.totalTentAreaSqFt > 0
                    ? `German Tent: ${combinedSummary.totalTentAreaSqFt.toLocaleString()} sq. ft.`
                    : `Car Parking: ${combinedSummary.totalParkingCars.toLocaleString()} cars`}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-card p-3.5">
                <div className="text-xs text-muted-foreground">
                  Combined Facilities &amp; Parking
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">
                  Parking: {combinedSummary.totalParkingCars.toLocaleString()} cars
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  Toilets: {combinedSummary.totalMensToilets} M /{" "}
                  {combinedSummary.totalWomensToilets} W • Green Rooms:{" "}
                  {combinedSummary.totalGreenRooms}
                </div>
              </div>
            </div>

            {/* Sub-Venue Selection Table */}
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                    <th className="px-3 py-2.5">Include</th>
                    <th className="px-3 py-2.5">Sub-Venue</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5">Area / Seating</th>
                    <th className="px-3 py-2.5">Net Rental (₹)</th>
                    <th className="px-3 py-2.5">Add-ons &amp; Tax (₹)</th>
                    <th className="px-3 py-2.5">Sub-Venue Total (₹)</th>
                    <th className="px-3 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {combinedSummary.perSubVenue.map((sv) => {
                    const isActive = sv.id === activeSubVenueId;
                    const checked = sv.isSelectedForEvent;
                    const rawSv = subVenues.find((x) => x.id === sv.id);
                    return (
                      <tr
                        key={sv.id}
                        className={`${
                          isActive ? "bg-blue-50/70" : checked ? "" : "opacity-60"
                        }`}
                      >
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-blue-600"
                            checked={checked}
                            onChange={(e) => handleToggleSelected(sv.id, e.target.checked)}
                            title="Include this sub-venue in combined total"
                          />
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setActiveSubVenueId(isActive ? "" : sv.id)
                              }
                              className="font-semibold text-primary hover:underline"
                            >
                              {sv.name}
                            </button>
                            {sv.totals.answeredCount > 0 ? (
                              <Badge variant="success" className="gap-1 text-[10px]">
                                <CheckCircle2 className="h-3 w-3" /> Saved
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px]">
                                Pending
                              </Badge>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {sv.totals.answeredCount}/{sv.totals.totalQuestions} items filled
                            {rawSv?.inspectedByName ? (
                              <>
                                {" "}
                                • Updated by{" "}
                                <span className="font-medium text-foreground">
                                  {rawSv.inspectedByName}
                                </span>{" "}
                                ({formatDateTimeIST(rawSv.updatedAt)})
                              </>
                            ) : null}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <Badge
                            variant={sv.subVenueType === "OUTDOOR" ? "success" : "secondary"}
                          >
                            {SUB_VENUE_TYPE_LABELS[sv.subVenueType]}
                          </Badge>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-medium">
                            {sv.totals.seatingCapacity.toLocaleString()} pax
                          </div>
                          <div className="text-muted-foreground">
                            {sv.totals.usableAreaSqFt.toLocaleString()} sq. ft.
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {formatInr(sv.totals.quotedRentalInr)}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {formatInr(sv.totals.additionalCostInr)}
                        </td>
                        <td className="px-3 py-2.5 font-mono font-bold text-slate-900">
                          {formatInr(sv.totals.totalEstimatedCostInr)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {subVenues.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleSelectOnlyOne(sv.id)}
                                className="rounded border border-border px-2 py-1 text-[11px] font-medium hover:bg-accent"
                                title="Calculate using ONLY this sub-venue"
                              >
                                Use Only This
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setActiveSubVenueId(isActive ? "" : sv.id)
                              }
                              className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                                isActive
                                  ? "border border-border bg-muted text-foreground hover:bg-accent"
                                  : "bg-primary text-primary-foreground hover:bg-primary/90"
                              }`}
                            >
                              {isActive ? "Close" : sv.totals.answeredCount > 0 ? "Edit / View" : "Fill Checklist"}
                            </button>
                            {canEdit && (
                              <button
                                type="button"
                                onClick={() => handleDeleteSubVenue(sv.id, sv.name)}
                                className="rounded p-1 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                                title="Delete sub-venue"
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
            </div>
          </CardContent>
        </Card>
      )}

      {/* PART 3: ADD NEW SUB-VENUE CHECKLIST (Collapsed into a clean button once sub-venues exist) */}
      {canEdit &&
        (subVenues.length > 0 && !showAddSubForm ? (
          <div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setActiveSubVenueId("");
                setShowAddSubForm(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Add Another Sub-Venue Checklist (Indoor / Exhibition / Outdoor)
            </Button>
          </div>
        ) : (
          <Card className="border-dashed border-primary/40">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {subVenues.length === 0
                      ? "Step 1: Add Your First Sub-Venue to Start Inspection"
                      : "+ Add Another Sub-Venue Under This Venue"}
                  </CardTitle>
                  <CardDescription>
                    Choose the Sub-Venue Type — the app automatically loads the{" "}
                    <strong>Indoor / Exhibition Hall</strong> checklist or the{" "}
                    <strong>Outdoor Venue</strong> checklist with Indian Rupee (₹) cost fields.
                  </CardDescription>
                </div>
                {subVenues.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddSubForm(false)}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateSubVenue} className="space-y-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  {(
                    [
                      {
                        code: "INDOOR_HALL",
                        label: "Indoor Hall / Auditorium",
                        sub: "Loads Indoor Checklist (₹)",
                        icon: Building2,
                      },
                      {
                        code: "EXHIBITION_HALL",
                        label: "Exhibition Hall",
                        sub: "Loads Indoor/Exhibition Checklist (₹)",
                        icon: Warehouse,
                      },
                      {
                        code: "OUTDOOR",
                        label: "Outdoor Ground / Area",
                        sub: "Loads Outdoor Checklist (₹)",
                        icon: Trees,
                      },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const selected = newSubType === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setNewSubType(opt.code)}
                        className={`flex items-start gap-2.5 rounded-lg border p-3 text-left transition-colors ${
                          selected
                            ? "border-primary bg-primary/5 ring-1 ring-primary"
                            : "border-border bg-card hover:border-primary/40"
                        }`}
                      >
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            selected ? "text-primary" : "text-muted-foreground"
                          }`}
                        />
                        <div>
                          <div className="text-xs font-semibold">{opt.label}</div>
                          <div className="text-[11px] text-muted-foreground">{opt.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    required
                    placeholder={
                      newSubType === "OUTDOOR"
                        ? "Sub-Venue Name * (e.g. Sub-Venue 2 — Main Waterfront Lawn)"
                        : newSubType === "EXHIBITION_HALL"
                          ? "Sub-Venue Name * (e.g. Sub-Venue 1 — Exhibition Hall A)"
                          : "Sub-Venue Name * (e.g. Sub-Venue 1 — Grand Indoor Hall)"
                    }
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" disabled={creatingSub}>
                    <Plus className="h-4 w-4" />
                    {creatingSub ? "Creating..." : "Start Sub-Venue Checklist"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ))}

      {/* PART 4: ACTIVE SUB-VENUE FIELD CHECKLIST */}
      {activeSubVenue && (
        <div className="space-y-4">
          {/* Sub-Venue Switcher Pills + Sticky Save Header */}
          <div className="sticky top-14 z-20 rounded-lg border border-border bg-card/95 p-3 shadow-sm backdrop-blur">
            {subVenues.length > 1 && (
              <div className="mb-2.5 flex flex-wrap items-center gap-1.5 border-b border-border pb-2.5">
                <span className="mr-1 text-xs font-medium text-muted-foreground">
                  Sub-Venues:
                </span>
                {subVenues.map((sv, idx) => (
                  <button
                    key={sv.id}
                    type="button"
                    onClick={() => setActiveSubVenueId(sv.id)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      sv.id === activeSubVenueId
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-foreground hover:bg-accent"
                    }`}
                  >
                    #{idx + 1} {sv.name}
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-1 flex-wrap items-center gap-2">
                <Input
                  disabled={!canEdit}
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setIsDirty(true);
                  }}
                  className="h-8 max-w-xs text-sm font-semibold"
                  aria-label="Sub-venue name"
                />
                <select
                  disabled={!canEdit}
                  value={draftType}
                  onChange={(e) => {
                    setDraftType(e.target.value as SubVenueTypeCode);
                    setIsDirty(true);
                  }}
                  className="h-8 rounded-md border border-input bg-card px-2 text-xs font-medium"
                >
                  <option value="INDOOR_HALL">Indoor Hall / Auditorium</option>
                  <option value="EXHIBITION_HALL">Exhibition Hall</option>
                  <option value="OUTDOOR">Outdoor Ground / Open Area</option>
                </select>
                <Badge variant="outline">
                  {activeTotals.answeredCount}/{activeTotals.totalQuestions} answered
                </Badge>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="text-muted-foreground">Sub-Venue Total: </span>
                  <strong className="font-mono text-sm text-blue-700">
                    {formatInr(activeTotals.totalEstimatedCostInr)}
                  </strong>
                  <span className="ml-2 text-muted-foreground">
                    • Seating: <strong>{activeTotals.seatingCapacity.toLocaleString()}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {canEdit && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleSaveActiveSubVenue}
                      disabled={savingSub}
                    >
                      <Save className="h-4 w-4" />
                      {savingSub
                        ? "Saving..."
                        : isDirty
                          ? "Save & Close *"
                          : "Save & Close"}
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setActiveSubVenueId("")}
                  >
                    <X className="h-4 w-4" /> Close
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Checklist Sections (1–6) */}
          {activeSections.map((section) => (
            <Card key={section.id}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{section.title}</CardTitle>
                <CardDescription>{section.description}</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {section.questions.map((q) => (
                  <SubVenueQuestionField
                    key={`${activeSubVenue.id}:${q.key}`}
                    question={q}
                    entry={draftResponses[q.key]}
                    costEntry={q.costKey ? draftResponses[q.costKey] : undefined}
                    canEdit={canEdit}
                    onChange={(patch) => updateQuestionAnswer(q.key, patch)}
                    onCostChange={
                      q.costKey
                        ? (val) => updateQuestionAnswer(q.costKey!, { value: val })
                        : undefined
                    }
                  />
                ))}
              </CardContent>
            </Card>
          ))}

          {/* Automatic Sub-Venue ₹ Cost Summary Card */}
          <Card className="border-emerald-300 bg-emerald-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                Sub-Venue Cost &amp; Capacity Summary — {draftName}
              </CardTitle>
              <CardDescription>
                Automatically calculated in Indian Rupees (₹) from all amounts entered above.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-md border border-border bg-card p-3">
                  <div className="text-xs text-muted-foreground">
                    Quoted 3-Day Net Rental
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold">
                    {formatInr(activeTotals.quotedRentalInr)}
                  </div>
                </div>
                <div className="rounded-md border border-border bg-card p-3">
                  <div className="text-xs text-muted-foreground">
                    Additional Requirements &amp; Taxes
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold">
                    {formatInr(activeTotals.additionalCostInr)}
                  </div>
                </div>
                <div className="rounded-md border border-emerald-400 bg-emerald-700 p-3 text-white">
                  <div className="text-xs text-emerald-100">
                    Total Estimated Cost for {draftName}
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold">
                    {formatInr(activeTotals.totalEstimatedCostInr)}
                  </div>
                </div>
              </div>

              {activeTotals.costBreakdown.length > 0 && (
                <div className="rounded-md border border-border bg-card p-3 text-xs">
                  <div className="mb-2 font-semibold uppercase text-muted-foreground">
                    Itemized ₹ Cost Breakdown ({activeTotals.costBreakdown.length} items)
                  </div>
                  <div className="divide-y divide-border">
                    {activeTotals.costBreakdown.map((item) => (
                      <div
                        key={item.key}
                        className="flex items-center justify-between py-1.5"
                      >
                        <span className="text-foreground">{item.label}</span>
                        <span className="font-mono font-medium">
                          {formatInr(item.amountInr)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {canEdit && (
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-muted-foreground">
                    {activeSubVenue.inspectedByName
                      ? `Last saved by ${activeSubVenue.inspectedByName}`
                      : "Save to update combined venue totals"}
                  </span>
                  <Button
                    type="button"
                    onClick={handleSaveActiveSubVenue}
                    disabled={savingSub}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {savingSub ? "Saving..." : `Save & Close "${draftName}" Checklist`}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

function InrFiguresInput({
  value,
  disabled,
  placeholder = "0",
  label,
  onChange,
}: {
  value: string | number | null | undefined;
  disabled: boolean;
  placeholder?: string;
  label?: string;
  onChange: (digitsOnly: string) => void;
}) {
  const formatted = formatIndianFigures(value);
  const scaleHint = formatInrScaleHint(value);

  return (
    <div className="space-y-0.5">
      {label && (
        <div className="text-[11px] font-medium text-slate-700">{label}</div>
      )}
      <div className="relative flex items-center">
        <span className="pointer-events-none absolute left-2.5 text-sm font-bold text-emerald-700">
          ₹
        </span>
        <Input
          type="text"
          inputMode="numeric"
          disabled={disabled}
          placeholder={placeholder}
          value={formatted}
          onChange={(e) => {
            const digitsOnly = e.target.value.replace(/[^0-9]/g, "");
            onChange(digitsOnly);
          }}
          className="pl-7 font-mono font-medium"
        />
      </div>
      {scaleHint && (
        <div className="text-[11px] font-medium text-emerald-700">
          In figures: {scaleHint}
        </div>
      )}
    </div>
  );
}

function SubVenueQuestionField({
  question,
  entry,
  costEntry,
  canEdit,
  onChange,
  onCostChange,
}: {
  question: SubVenueQuestion;
  entry: { value?: string | number | null; comment?: string | null } | undefined;
  costEntry?: { value?: string | number | null; comment?: string | null } | undefined;
  canEdit: boolean;
  onChange: (patch: { value?: string | number | null; comment?: string | null }) => void;
  onCostChange?: (digitsOnly: string) => void;
}) {
  const rawVal = entry?.value ?? "";
  const costVal = costEntry?.value ?? "";
  const commentVal = entry?.comment ?? "";
  const [showComment, setShowComment] = React.useState(Boolean(commentVal));

  const isFilled =
    (rawVal !== "" && rawVal !== null && rawVal !== undefined) ||
    (costVal !== "" && costVal !== null && costVal !== undefined && String(costVal) !== "0") ||
    Boolean(commentVal.trim());

  const hasPairedCost = Boolean(question.costKey && onCostChange);

  return (
    <div className="space-y-2 py-3.5 first:pt-0 last:pb-0">
      <div className="grid gap-2.5 md:grid-cols-12 md:items-start">
        <div className={hasPairedCost ? "space-y-0.5 md:col-span-5" : "space-y-0.5 md:col-span-7"}>
          <label className="flex items-start gap-1.5 text-sm font-medium text-foreground">
            {isFilled && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <span>{question.label}</span>
          </label>
          {question.helperText && (
            <p className="text-xs text-muted-foreground">{question.helperText}</p>
          )}
        </div>

        <div
          className={
            hasPairedCost
              ? "grid gap-2 sm:grid-cols-2 md:col-span-7"
              : "flex flex-col gap-1.5 md:col-span-5"
          }
        >
          <div className="space-y-1">
            {hasPairedCost && (
              <div className="text-[11px] font-medium text-muted-foreground">
                Response / Quantity
              </div>
            )}

            {question.inputType === "dropdown" && (
              <select
                disabled={!canEdit}
                value={String(rawVal)}
                onChange={(e) => onChange({ value: e.target.value })}
                className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
              >
                <option value="">-- Select option --</option>
                {(question.options ?? []).map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            )}

            {question.inputType === "inr" && (
              <InrFiguresInput
                disabled={!canEdit}
                placeholder={question.placeholder ?? "0"}
                value={rawVal}
                onChange={(digits) => onChange({ value: digits })}
              />
            )}

            {question.inputType === "number" && (
              <div className="flex items-center gap-2">
                <Input
                  type="text"
                  inputMode="numeric"
                  disabled={!canEdit}
                  placeholder={question.placeholder ?? "0"}
                  value={formatIndianFigures(rawVal)}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^0-9]/g, "");
                    onChange({ value: digits });
                  }}
                  className="font-mono"
                />
                {question.unit && (
                  <span className="shrink-0 text-xs font-medium text-muted-foreground">
                    {question.unit}
                  </span>
                )}
              </div>
            )}

            {question.inputType === "text" && (
              <Input
                disabled={!canEdit}
                placeholder={question.placeholder ?? "Enter response..."}
                value={String(rawVal)}
                onChange={(e) => onChange({ value: e.target.value })}
              />
            )}

            {question.inputType === "textarea" && (
              <textarea
                rows={2}
                disabled={!canEdit}
                placeholder={question.placeholder ?? "Enter details..."}
                value={String(rawVal)}
                onChange={(e) => onChange({ value: e.target.value })}
                className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
              />
            )}
          </div>

          {hasPairedCost && onCostChange && (
            <InrFiguresInput
              label={question.costLabel ?? "Estimated Cost in Figures (₹)"}
              disabled={!canEdit}
              placeholder="0 (if included)"
              value={costVal}
              onChange={onCostChange}
            />
          )}

          {question.allowComment !== false && (
            <div className={hasPairedCost ? "sm:col-span-2" : ""}>
              {!showComment ? (
                <button
                  type="button"
                  onClick={() => setShowComment(true)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                >
                  <MessageSquarePlus className="h-3 w-3" /> Add comments / observations
                </button>
              ) : (
                <Input
                  disabled={!canEdit}
                  placeholder="Comments / observations (optional)..."
                  value={commentVal}
                  onChange={(e) => onChange({ comment: e.target.value })}
                  className="h-8 text-xs"
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
