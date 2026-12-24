"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  LayoutList,
  Link2,
  MessageSquarePlus,
  Plus,
  Save,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatDateTimeIST } from "@/lib/utils";
import { compressImageIfNeeded } from "@/lib/client-image-compress";
import {
  createHotelAction,
  deleteHotelAction,
  saveHotelInspectionAction,
} from "@/modules/hotels/actions";
import {
  computeHotelChecklistSummary,
  formatHotelTypeLabel,
  HOTEL_CHECKLIST_SECTIONS,
  HOTEL_TYPE_OPTIONS,
  TRANSPORT_MODE_OPTIONS,
  type HotelChecklistResponsesMap,
  type HotelQuestion,
  type VenueDistanceEntry,
} from "@/modules/hotels/hotel-checklist-spec";
import {
  formatIndianFigures,
  formatInr,
  formatInrScaleHint,
  sanitizeNumericRangeInput,
} from "@/modules/surveys/sub-venue-spec";

interface VenueOption {
  id: string;
  referenceNo: string;
  title: string;
  locationName: string;
}

interface HotelAttachmentItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedByName: string;
  createdAt: string;
}

interface HotelRecord {
  id: string;
  surveyId: string | null;
  surveyIds: string[];
  venueLabel: string | null;
  name: string;
  category: string;
  area: string;
  address: string;
  distanceToVenueKm: string | null;
  travelTimeMinutes: number | null;
  totalRooms: number;
  blockedRooms: number;
  ratePerNight: string;
  status: string;
  inspectionResponses: HotelChecklistResponsesMap;
  createdByName: string;
  inspectedByName: string | null;
  inspectedAt: string | null;
  canDelete: boolean;
  shareSig?: string;
  attachments: HotelAttachmentItem[];
}

const HOTEL_STATUSES = [
  { code: "SHORTLISTED", label: "Shortlisted" },
  { code: "SITE_VISITED", label: "Site Visited" },
  { code: "PROPOSAL_RECEIVED", label: "Proposal Received" },
  { code: "NEGOTIATING", label: "Negotiating" },
  { code: "BLOCKED", label: "Rooms Blocked" },
  { code: "CONFIRMED", label: "Confirmed" },
  { code: "REJECTED", label: "Not Proceeding" },
] as const;

function getNowIstDateTimeLocal(): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 16);
}

export function HotelsWorkspaceClient({
  initialVenueId,
  venues,
  hotels,
  canCreate,
  canEdit,
  canUpload = false,
  canDownload = false,
}: {
  initialVenueId: string;
  venues: VenueOption[];
  hotels: HotelRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canUpload?: boolean;
  canDownload?: boolean;
}) {
  const router = useRouter();
  const topRef = React.useRef<HTMLDivElement | null>(null);

  const [venueFilter, setVenueFilter] = React.useState<string>(initialVenueId || "ALL");
  const [viewMode, setViewMode] = React.useState<"list" | "compare">("list");
  const [search, setSearch] = React.useState("");
  const [showCreate, setShowCreate] = React.useState(false);

  // Quick Add Hotel state (supports linking to one or multiple venues!)
  const [newSurveyIds, setNewSurveyIds] = React.useState<string[]>(
    initialVenueId && initialVenueId !== "ALL"
      ? [initialVenueId]
      : venues[0]?.id
        ? [venues[0].id]
        : []
  );
  const [newName, setNewName] = React.useState("");
  const [newAddress, setNewAddress] = React.useState("");
  const [newCategory, setNewCategory] = React.useState("FOUR_STAR");
  const [creating, setCreating] = React.useState(false);

  // Active hotel checklist editor state (starts CLOSED so saved checklists don't clutter!)
  const [activeHotelId, setActiveHotelId] = React.useState<string>("");
  const activeHotel = React.useMemo(
    () => hotels.find((h) => h.id === activeHotelId) ?? null,
    [hotels, activeHotelId]
  );

  const [draftSurveyIds, setDraftSurveyIds] = React.useState<string[]>([]);
  const [draftName, setDraftName] = React.useState("");
  const [draftAddress, setDraftAddress] = React.useState("");
  const [draftCategory, setDraftCategory] = React.useState("FOUR_STAR");
  const [draftStatus, setDraftStatus] = React.useState("SITE_VISITED");
  const [draftResponses, setDraftResponses] = React.useState<HotelChecklistResponsesMap>({});
  const [dirtyKeys, setDirtyKeys] = React.useState<Set<string>>(() => new Set());
  const [isDirty, setIsDirty] = React.useState(false);
  const [savingChecklist, setSavingChecklist] = React.useState(false);
  const [uploadingPhoto, setUploadingPhoto] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  React.useEffect(() => {
    if (activeHotel) {
      setDraftSurveyIds(
        activeHotel.surveyIds.length > 0
          ? activeHotel.surveyIds
          : activeHotel.surveyId
            ? [activeHotel.surveyId]
            : []
      );
      setDraftName(activeHotel.name);
      setDraftAddress(activeHotel.address);
      setDraftCategory(activeHotel.category);
      setDraftStatus(activeHotel.status);
      const initialResponses: HotelChecklistResponsesMap = {
        ...(activeHotel.inspectionResponses ?? {}),
      };
      const initialDirty = new Set<string>();
      if (!initialResponses.visitDateTime?.value) {
        initialResponses.visitDateTime = { value: getNowIstDateTimeLocal() };
        initialDirty.add("visitDateTime");
      }
      setDraftResponses(initialResponses);
      setDirtyKeys(initialDirty);
      setIsDirty(false);
    }
  }, [activeHotel]);

  const enrichedHotels = React.useMemo(
    () =>
      hotels.map((h) => ({
        ...h,
        checklist: computeHotelChecklistSummary(h.inspectionResponses),
      })),
    [hotels]
  );

  const filteredHotels = React.useMemo(() => {
    return enrichedHotels.filter((h) => {
      if (venueFilter !== "ALL") {
        if (venueFilter === "UNLINKED" && h.surveyIds.length > 0) return false;
        if (venueFilter !== "UNLINKED" && !h.surveyIds.includes(venueFilter)) return false;
      }
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q) ||
        (h.venueLabel ?? "").toLowerCase().includes(q)
      );
    });
  }, [enrichedHotels, venueFilter, search]);

  const selectedVenueObj = React.useMemo(
    () => venues.find((v) => v.id === venueFilter) ?? null,
    [venues, venueFilter]
  );

  const totalBlockableInView = React.useMemo(
    () =>
      filteredHotels.reduce(
        (sum, h) =>
          h.status === "REJECTED"
            ? sum
            : sum + Math.max(h.checklist.totalBlockableRooms, h.blockedRooms),
        0
      ),
    [filteredHotels]
  );

  const activeSummary = React.useMemo(
    () => computeHotelChecklistSummary(draftResponses),
    [draftResponses]
  );

  async function handleCreateHotel(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || !newAddress.trim()) return;
    setCreating(true);
    setFeedback(null);

    const res = await createHotelAction({
      surveyId: newSurveyIds[0] ?? null,
      surveyIds: newSurveyIds,
      name: newName.trim(),
      category: newCategory,
      area: newAddress.trim().slice(0, 120),
      address: newAddress.trim(),
      status: "SITE_VISITED",
      currency: "INR",
    });

    setCreating(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }

    setNewName("");
    setNewAddress("");
    setShowCreate(false);
    setActiveHotelId(res.data.id);
    if (
      newSurveyIds.length > 0 &&
      venueFilter !== "ALL" &&
      !newSurveyIds.includes(venueFilter)
    ) {
      setVenueFilter(newSurveyIds[0]!);
    }
    setFeedback({
      type: "ok",
      text: "Hotel added! Fill in the Rooming Coordinator checklist below (you can save partially anytime).",
    });
    router.refresh();
  }

  async function handleSaveChecklist() {
    if (!activeHotel) return;
    setSavingChecklist(true);
    setFeedback(null);

    const res = await saveHotelInspectionAction({
      hotelId: activeHotel.id,
      surveyId: draftSurveyIds[0] ?? null,
      surveyIds: draftSurveyIds,
      name: draftName.trim() || activeHotel.name,
      category: draftCategory,
      area: draftAddress.trim().slice(0, 120),
      address: draftAddress.trim() || activeHotel.address,
      status: draftStatus,
      inspectionResponses: draftResponses,
      changedKeys: Array.from(dirtyKeys),
    });

    setSavingChecklist(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }

    const savedName = draftName.trim() || activeHotel.name;
    setDirtyKeys(new Set());
    setIsDirty(false);
    setActiveHotelId("");
    setFeedback({
      type: "ok",
      text: `✓ Saved "${savedName}" (${res.data.answeredCount} items filled, ${res.data.totalBlockableRooms} blockable rooms). Click "Edit / View" anytime to update.`,
    });
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    router.refresh();
  }

  async function handleDeleteHotel(h: HotelRecord) {
    const ok = window.confirm(
      `Delete hotel "${h.name}"?\n\nUse this to remove a hotel you are not proceeding with.`
    );
    if (!ok) return;
    setDeletingId(h.id);
    setFeedback(null);
    const res = await deleteHotelAction(h.id);
    setDeletingId(null);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }
    if (activeHotelId === h.id) setActiveHotelId("");
    setFeedback({ type: "ok", text: `Removed hotel "${h.name}".` });
    router.refresh();
  }

  async function handleUploadHotelFiles(files: FileList | null) {
    if (!activeHotel || !files || files.length === 0) return;
    setUploadingPhoto(true);
    setFeedback(null);
    let uploadedCount = 0;
    let lastErr: string | null = null;

    for (const rawFile of Array.from(files)) {
      const file = await compressImageIfNeeded(rawFile);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("entityType", "HOTEL");
      fd.append("entityId", activeHotel.id);
      if (draftSurveyIds[0]) {
        fd.append("surveyId", draftSurveyIds[0]);
      }
      fd.append("confidentiality", "INTERNAL");

      try {
        const res = await fetch("/api/attachments/upload", {
          method: "POST",
          body: fd,
        });
        const payload = (await res.json()) as {
          ok: boolean;
          error?: { message: string };
        };
        if (!res.ok || !payload.ok) {
          lastErr = payload.error?.message ?? `Failed to upload ${file.name}`;
        } else {
          uploadedCount += 1;
        }
      } catch {
        lastErr = `Network error while uploading ${file.name}`;
      }
    }

    setUploadingPhoto(false);
    if (lastErr && uploadedCount === 0) {
      setFeedback({ type: "err", text: lastErr });
      return;
    }
    setFeedback({
      type: "ok",
      text:
        lastErr
          ? `Uploaded ${uploadedCount} file(s), but one failed: ${lastErr}`
          : `✓ Uploaded ${uploadedCount} photo/document${uploadedCount > 1 ? "s" : ""} under "${activeHotel.name}".`,
    });
    router.refresh();
  }

  function updateAnswer(
    key: string,
    patch: {
      value?: string | number | null;
      secondaryValue?: string | number | null;
      ranges?: Array<{ from: string; to: string }> | null;
      venueDistances?: VenueDistanceEntry[] | null;
      comment?: string | null;
    }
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

  async function copyShareLink(hotel?: HotelRecord) {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "https://pmapp-nu.vercel.app";
    const url =
      hotel && hotel.shareSig
        ? `${origin}/hotel-questionnaire?h=${encodeURIComponent(hotel.id)}&sig=${encodeURIComponent(hotel.shareSig)}`
        : `${origin}/hotel-questionnaire`;
    try {
      await navigator.clipboard.writeText(url);
      setFeedback({
        type: "ok",
        text: hotel
          ? `✓ Questionnaire link copied for "${hotel.name}"! Share it on WhatsApp or Email: ${url}`
          : `✓ Universal Hotel Questionnaire link copied! Share it with any hotel: ${url}`,
      });
    } catch {
      window.prompt("Copy this Hotel Questionnaire link:", url);
    }
  }

  return (
    <div ref={topRef} className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Hotel Surveys &amp; Rooming Coordinator Checklist
          </h1>
          <p className="text-sm text-muted-foreground">
            Link hotels to each proposed venue, complete field inspections in ₹ INR, compare side-by-side, and export Venue + Hotels reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void copyShareLink()}
            title="Copy public Hotel Questionnaire link to share with any hotel"
          >
            <Link2 className="h-4 w-4" />
            Copy Hotel Form Link
          </Button>
          {canCreate && (
            <Button
              onClick={() => {
                setActiveHotelId("");
                if (venueFilter !== "ALL" && venueFilter !== "UNLINKED") {
                  setNewSurveyIds([venueFilter]);
                }
                setShowCreate((v) => !v);
              }}
            >
              <Plus className="h-4 w-4" />
              {showCreate ? "Cancel" : "Add Hotel Inspection"}
            </Button>
          )}
        </div>
      </div>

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
            className="opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Venue Selector Filter + Combined Venue+Hotels Report Export */}
      <Card className="border-primary/25 bg-primary/[0.03]">
        <CardContent className="flex flex-col gap-3 pt-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="min-w-[240px] flex-1 max-w-md space-y-1">
              <label className="text-xs font-semibold text-foreground">
                Select Proposed Venue (Filter Nearby Hotels)
              </label>
              <select
                value={venueFilter}
                onChange={(e) => setVenueFilter(e.target.value)}
                className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm font-medium"
              >
                <option value="ALL">All Proposed Venues ({hotels.length} hotels)</option>
                {venues.map((v) => {
                  const count = hotels.filter((h) => h.surveyId === v.id).length;
                  return (
                    <option key={v.id} value={v.id}>
                      {v.referenceNo} — {v.title} ({count} hotel{count === 1 ? "" : "s"})
                    </option>
                  );
                })}
                <option value="UNLINKED">Unlinked Hotels</option>
              </select>
            </div>

            <div className="flex flex-wrap gap-2 pt-4">
              <Badge variant="outline">Hotels Shown: {filteredHotels.length}</Badge>
              {venueFilter !== "ALL" && totalBlockableInView > 0 && (
                <Badge variant="default">
                  Total Blockable Rooms: {totalBlockableInView.toLocaleString()}
                </Badge>
              )}
            </div>
          </div>

          {selectedVenueObj && (
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/surveys/${selectedVenueObj.id}/venue-hotels-report?format=pdf`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:bg-primary/90"
              >
                <Download className="h-3.5 w-3.5" />
                Venue + Hotels Report (PDF)
              </a>
              <a
                href={`/api/surveys/${selectedVenueObj.id}/venue-hotels-report?format=xlsx`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3 text-xs font-medium hover:bg-accent"
              >
                <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                Excel (.xlsx)
              </a>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Fast 4-Field Add Hotel Form */}
      {showCreate && canCreate && (
        <Card className="border-dashed border-primary/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Add Hotel Near Proposed Venue</CardTitle>
            <CardDescription>
              Select the proposed venue from the dropdown, enter basic hotel info, and start the Rooming Coordinator checklist.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateHotel} className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-medium">
                  Connected Venues (Select one or multiple proposed venues)
                </label>
                {venues.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No venues added yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {venues.map((v) => {
                      const selected = newSurveyIds.includes(v.id);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            setNewSurveyIds((prev) =>
                              prev.includes(v.id)
                                ? prev.filter((id) => id !== v.id)
                                : [...prev, v.id]
                            )
                          }
                          className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                            selected
                              ? "border-primary bg-primary text-primary-foreground shadow-sm"
                              : "border-border bg-card text-foreground hover:bg-accent"
                          }`}
                        >
                          {selected ? "✓ " : ""}
                          {v.title} ({v.locationName})
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Hotel Type *</label>
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                >
                  {HOTEL_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Name of the Hotel *</label>
                <Input
                  required
                  placeholder="e.g. Grand Hyatt Kochi Bolgatty"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Hotel Address / Location *</label>
                <Input
                  required
                  placeholder="e.g. Bolgatty Island, Mulavukad, Kochi"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                />
              </div>

              <div className="md:col-span-2">
                <Button type="submit" disabled={creating}>
                  <Plus className="h-4 w-4" />
                  {creating ? "Adding..." : "Add Hotel & Start Checklist →"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* ACTIVE HOTEL CHECKLIST EDITOR (Auto-collapses when saved!) */}
      {activeHotel && (
        <div className="space-y-4">
          <div className="sticky top-14 z-20 rounded-lg border border-blue-300 bg-card/95 p-3.5 shadow-sm backdrop-blur">
            <div className="grid gap-2.5 md:grid-cols-12 md:items-center">
              <div className="grid gap-2 sm:grid-cols-3 md:col-span-8">
                <Input
                  disabled={!canEdit}
                  value={draftName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setIsDirty(true);
                  }}
                  className="h-8 text-xs font-semibold"
                  placeholder="Hotel Name"
                />

                <select
                  disabled={!canEdit}
                  value={draftCategory}
                  onChange={(e) => {
                    setDraftCategory(e.target.value);
                    setIsDirty(true);
                  }}
                  className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                >
                  {HOTEL_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      Type: {opt.label}
                    </option>
                  ))}
                </select>

                <select
                  disabled={!canEdit}
                  value={draftStatus}
                  onChange={(e) => {
                    setDraftStatus(e.target.value);
                    setIsDirty(true);
                  }}
                  className="h-8 rounded-md border border-input bg-card px-2 text-xs"
                >
                  {HOTEL_STATUSES.map((st) => (
                    <option key={st.code} value={st.code}>
                      Status: {st.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-4 md:justify-end">
                <Badge variant="outline">
                  {activeSummary.answeredCount}/{activeSummary.totalQuestions} filled
                </Badge>
                {canEdit && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleSaveChecklist}
                    disabled={savingChecklist}
                  >
                    <Save className="h-4 w-4" />
                    {savingChecklist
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
                  onClick={() => setActiveHotelId("")}
                >
                  <X className="h-4 w-4" /> Close
                </Button>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-border/60 pt-2">
              <span className="text-[11px] font-medium text-muted-foreground">
                Linked Venues:
              </span>
              {venues.map((v) => {
                const selected = draftSurveyIds.includes(v.id);
                return (
                  <button
                    key={`draft-venue-${v.id}`}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      setDraftSurveyIds((prev) =>
                        prev.includes(v.id)
                          ? prev.filter((id) => id !== v.id)
                          : [...prev, v.id]
                      );
                      setIsDirty(true);
                    }}
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors disabled:opacity-60 ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-foreground"
                    }`}
                  >
                    {selected ? "✓ " : "+ "}
                    {v.title}
                  </button>
                );
              })}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
              <span>
                Address:{" "}
                <input
                  disabled={!canEdit}
                  value={draftAddress}
                  onChange={(e) => {
                    setDraftAddress(e.target.value);
                    setIsDirty(true);
                  }}
                  className="w-64 border-b border-dashed border-border bg-transparent text-foreground focus:outline-none"
                />
              </span>
              {activeSummary.totalBlockableRooms > 0 && (
                <span>
                  • Total Blockable Rooms:{" "}
                  <strong className="text-foreground">
                    {activeSummary.totalBlockableRooms}
                  </strong>
                </span>
              )}
              {activeSummary.estimatedPerNightInr > 0 && (
                <span>
                  • Est. Per-Night Block:{" "}
                  <strong className="font-mono text-emerald-700">
                    {formatInr(activeSummary.estimatedPerNightInr)}
                  </strong>
                </span>
              )}
            </div>
          </div>

          {/* Photos, Business Cards & Documents for this Hotel */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Camera className="h-4 w-4 text-primary" />
                    Photos, Business Cards &amp; Documents ({activeHotel.attachments.length})
                  </CardTitle>
                  <CardDescription>
                    Attach room photos, hotel brochure PDFs, or manager business cards directly under {activeHotel.name}.
                  </CardDescription>
                </div>
                {canUpload && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-emerald-700">
                      <Camera className="h-3.5 w-3.5" />
                      {uploadingPhoto ? "Uploading..." : "Take Photo"}
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        disabled={uploadingPhoto}
                        className="hidden"
                        onChange={(e) => {
                          void handleUploadHotelFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground shadow-sm hover:bg-primary/90">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingPhoto ? "Uploading..." : "Attach Photo / File"}
                      <input
                        type="file"
                        multiple
                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                        disabled={uploadingPhoto}
                        className="hidden"
                        onChange={(e) => {
                          void handleUploadHotelFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {activeHotel.attachments.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No photos or business cards attached yet. Tap <strong>Attach Photo / File</strong> to snap a photo or upload from your device.
                </p>
              ) : (
                <div className="grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                  {activeHotel.attachments.map((att) => {
                    const isImage = att.mimeType.startsWith("image/");
                    return (
                      <div
                        key={att.id}
                        className="flex flex-col overflow-hidden rounded-md border border-border bg-muted/20"
                      >
                        {isImage && canDownload ? (
                          <a
                            href={`/api/attachments/${att.id}/download?inline=1`}
                            target="_blank"
                            rel="noreferrer"
                            className="block aspect-[4/3] w-full overflow-hidden bg-slate-100"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={`/api/attachments/${att.id}/download?inline=1`}
                              alt={att.fileName}
                              className="h-full w-full object-cover transition-transform hover:scale-105"
                            />
                          </a>
                        ) : (
                          <div className="flex aspect-[4/3] w-full items-center justify-center bg-slate-100 text-muted-foreground">
                            <FileText className="h-8 w-8" />
                          </div>
                        )}
                        <div className="flex flex-1 flex-col justify-between gap-1 p-2">
                          <div className="truncate text-xs font-medium" title={att.fileName}>
                            {att.fileName}
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[10px] text-muted-foreground">
                            <span className="truncate">By {att.uploadedByName}</span>
                            {canDownload && (
                              <a
                                href={`/api/attachments/${att.id}/download`}
                                className="inline-flex shrink-0 items-center gap-0.5 font-medium text-primary hover:underline"
                              >
                                <Download className="h-3 w-3" /> Save
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {HOTEL_CHECKLIST_SECTIONS.map((section) => (
            <Card key={section.id}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{section.title}</CardTitle>
                <CardDescription>{section.description}</CardDescription>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {section.questions.map((q) => (
                  <HotelQuestionField
                    key={`${activeHotel.id}:${q.key}`}
                    question={q}
                    entry={draftResponses[q.key]}
                    venues={venues}
                    canEdit={canEdit}
                    onChange={(patch) => updateAnswer(q.key, patch)}
                  />
                ))}
              </CardContent>
            </Card>
          ))}

          {canEdit && (
            <div className="flex items-center justify-end gap-2 rounded-lg border border-emerald-300 bg-emerald-50/50 p-3.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setActiveHotelId("")}
              >
                Close Without Saving
              </Button>
              <Button
                type="button"
                onClick={handleSaveChecklist}
                disabled={savingChecklist}
              >
                <CheckCircle2 className="h-4 w-4" />
                {savingChecklist ? "Saving..." : `Save & Close "${draftName}" Checklist`}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* HOTELS LIST / SIDE-BY-SIDE COMPARISON */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              {selectedVenueObj
                ? `Hotels Near ${selectedVenueObj.title} (${filteredHotels.length})`
                : `All Inspected Hotels (${filteredHotels.length})`}
            </CardTitle>
            <CardDescription>
              Switch between List View and Side-by-Side Comparison to evaluate distance, offered ₹ rates, room counts, and ratings.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-border bg-card p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                  viewMode === "list"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" /> List
              </button>
              <button
                type="button"
                onClick={() => setViewMode("compare")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium ${
                  viewMode === "compare"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Compare Side-by-Side
              </button>
            </div>
            <Input
              className="w-48"
              placeholder="Search hotel..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardHeader>

        <CardContent className="overflow-x-auto">
          {filteredHotels.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              <Building2 className="mx-auto mb-2 h-6 w-6 opacity-50" />
              No hotel surveys found for this selection. Click &ldquo;Add Hotel Inspection&rdquo; above to begin.
            </div>
          ) : viewMode === "list" ? (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border uppercase text-muted-foreground">
                  <th className="py-2.5 pr-3">Hotel &amp; Linked Venue</th>
                  <th className="py-2.5 pr-3">Type</th>
                  <th className="py-2.5 pr-3">Distance / Time</th>
                  <th className="py-2.5 pr-3">Blockable Rooms</th>
                  <th className="py-2.5 pr-3">Room Tariff (₹ / Night)</th>
                  <th className="py-2.5 pr-3">Ratings (R/T/HK)</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHotels.map((h) => {
                  const isOpen = h.id === activeHotelId;
                  const blockable = Math.max(h.checklist.totalBlockableRooms, h.blockedRooms);
                  return (
                    <tr
                      key={h.id}
                      className={isOpen ? "bg-blue-50/60" : "hover:bg-muted/40"}
                    >
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-semibold">{h.name}</span>
                          {h.checklist.answeredCount > 0 ? (
                            <Badge variant="success" className="gap-1 text-[10px]">
                              <CheckCircle2 className="h-3 w-3" /> Saved
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">
                              Pending
                            </Badge>
                          )}
                          {h.attachments.length > 0 && (
                            <Badge variant="outline" className="gap-1 text-[10px]">
                              <Camera className="h-3 w-3" /> {h.attachments.length}
                            </Badge>
                          )}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {h.venueLabel ? (
                            <span className="font-medium text-primary">
                              Venue: {h.venueLabel}
                            </span>
                          ) : (
                            <span>No venue linked</span>
                          )}{" "}
                          • {h.checklist.answeredCount}/{h.checklist.totalQuestions} items
                        </div>
                        <div className="mt-0.5 text-[11px] text-muted-foreground">
                          Added by <span className="font-medium text-foreground">{h.createdByName}</span>
                          {h.inspectedByName ? (
                            <>
                              {" "}
                              • Checklist by{" "}
                              <span className="font-medium text-foreground">{h.inspectedByName}</span>
                              {h.inspectedAt ? ` (${formatDateTimeIST(h.inspectedAt)})` : ""}
                            </>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        <Badge variant="secondary">{formatHotelTypeLabel(h.category)}</Badge>
                      </td>
                      <td className="py-3 pr-3">
                        <div>
                          {h.checklist.distanceKm != null
                            ? `${h.checklist.distanceKm} km`
                            : h.distanceToVenueKm
                              ? `${h.distanceToVenueKm} km`
                              : "—"}
                        </div>
                        <div className="text-muted-foreground">
                          {h.checklist.travelTimeMinutes != null
                            ? `${h.checklist.travelTimeMinutes} min`
                            : h.travelTimeMinutes != null
                              ? `${h.travelTimeMinutes} min`
                              : ""}
                        </div>
                      </td>
                      <td className="py-3 pr-3">
                        {blockable > 0 ? (
                          <div className="font-semibold">{blockable} rooms</div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                        {(h.checklist.doubleBlockable > 0 ||
                          h.checklist.familyBlockable > 0 ||
                          h.checklist.suiteBlockable > 0) && (
                          <div className="text-[11px] text-muted-foreground">
                            D:{h.checklist.doubleBlockable} • F:{h.checklist.familyBlockable} • S:
                            {h.checklist.suiteBlockable}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 font-mono">
                        {h.checklist.doubleOfferedInr > 0 ? (
                          <div>
                            <div className="font-semibold text-emerald-700">
                              {formatInr(h.checklist.doubleOfferedInr)}
                            </div>
                            {h.checklist.doubleOnlineInr > 0 && (
                              <div className="text-[10px] text-muted-foreground line-through">
                                {formatInr(h.checklist.doubleOnlineInr)}
                              </div>
                            )}
                          </div>
                        ) : Number(h.ratePerNight) > 0 ? (
                          formatInr(h.ratePerNight)
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="py-3 pr-3 text-[11px]">
                        {h.checklist.roomQuality ||
                        h.checklist.toiletQuality ||
                        h.checklist.housekeepingQuality ? (
                          <span>
                            {h.checklist.roomQuality || "—"} / {h.checklist.toiletQuality || "—"} /{" "}
                            {h.checklist.housekeepingQuality || "—"}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">Not rated</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">
                        <Badge variant="outline">{h.status.replace(/_/g, " ")}</Badge>
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <a
                            href={`/api/hotels/${h.id}/questionnaire-docx`}
                            className="inline-flex items-center gap-1 rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100"
                            title={`Download Word (.docx) Questionnaire for ${h.name}`}
                          >
                            <FileText className="h-3 w-3" />
                            Word
                          </a>
                          <button
                            type="button"
                            onClick={() => void copyShareLink(h)}
                            className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                            title={`Copy pre-filled questionnaire link for ${h.name}`}
                          >
                            <Link2 className="h-3 w-3" />
                            Share Form
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveHotelId(isOpen ? "" : h.id)}
                            className={`rounded px-2.5 py-1 text-[11px] font-medium ${
                              isOpen
                                ? "border border-border bg-muted text-foreground"
                                : "bg-primary text-primary-foreground hover:bg-primary/90"
                            }`}
                          >
                            {isOpen
                              ? "Close"
                              : h.checklist.answeredCount > 0
                                ? "Edit / View"
                                : "Fill Checklist"}
                          </button>
                          {h.canDelete && (
                            <button
                              type="button"
                              disabled={deletingId === h.id}
                              onClick={() => handleDeleteHotel(h)}
                              className="rounded border border-red-200 p-1 text-red-600 hover:bg-red-50 disabled:opacity-50"
                              title="Delete hotel"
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
          ) : (
            /* SIDE-BY-SIDE COMPARISON MATRIX */
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 uppercase text-muted-foreground">
                  <th className="px-2.5 py-2">Hotel &amp; Venue</th>
                  <th className="px-2.5 py-2">Type</th>
                  <th className="px-2.5 py-2">Dist / Time</th>
                  <th className="px-2.5 py-2">Blockable (D/F/S)</th>
                  <th className="px-2.5 py-2">Room Tariff (Online → Offered)</th>
                  <th className="px-2.5 py-2">Family Room Tariff</th>
                  <th className="px-2.5 py-2">Suite Tariff</th>
                  <th className="px-2.5 py-2">Room / Toilet / HK</th>
                  <th className="px-2.5 py-2">Breakfast</th>
                  <th className="px-2.5 py-2">Bus Park / Desk</th>
                  <th className="px-2.5 py-2">Free Rooms / Comm.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredHotels.map((h) => {
                  const c = h.checklist;
                  return (
                    <tr key={h.id} className="hover:bg-muted/30">
                      <td className="px-2.5 py-2.5">
                        <div className="font-semibold">{h.name}</div>
                        <div className="text-[11px] text-primary">
                          {h.venueLabel ?? "Unlinked"}
                        </div>
                      </td>
                      <td className="px-2.5 py-2.5">{formatHotelTypeLabel(h.category)}</td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        {c.distanceKm != null ? `${c.distanceKm} km` : "—"} /{" "}
                        {c.travelTimeMinutes != null ? `${c.travelTimeMinutes}m` : "—"}
                      </td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        {c.totalBlockableRooms || h.blockedRooms ? (
                          <>
                            <strong>{c.totalBlockableRooms || h.blockedRooms}</strong>{" "}
                            <span className="text-muted-foreground">
                              ({c.doubleBlockable}/{c.familyBlockable}/{c.suiteBlockable})
                            </span>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-2.5 py-2.5 font-mono whitespace-nowrap">
                        {c.doubleOnlineInr > 0 ? formatInr(c.doubleOnlineInr) : "—"} →{" "}
                        <strong className="text-emerald-700">
                          {c.doubleOfferedInr > 0 ? formatInr(c.doubleOfferedInr) : "—"}
                        </strong>
                      </td>
                      <td className="px-2.5 py-2.5 font-mono">
                        {c.familyOfferedInr > 0 ? formatInr(c.familyOfferedInr) : "—"}
                      </td>
                      <td className="px-2.5 py-2.5 font-mono">
                        {c.suiteOfferedInr > 0 ? formatInr(c.suiteOfferedInr) : "—"}
                      </td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        {c.roomQuality || "—"} / {c.toiletQuality || "—"} /{" "}
                        {c.housekeepingQuality || "—"}
                      </td>
                      <td className="px-2.5 py-2.5">
                        {c.breakfastIncluded ? c.breakfastIncluded.split(" — ")[0] : "—"}
                      </td>
                      <td className="px-2.5 py-2.5">
                        {c.busParking ? c.busParking.split(" — ")[0] : "—"} /{" "}
                        {c.welcomeDesk ? c.welcomeDesk.split(" — ")[0] : "—"}
                      </td>
                      <td className="px-2.5 py-2.5">
                        {c.complimentaryRooms > 0 ? `${c.complimentaryRooms} free` : "—"}
                        {c.commissionRate ? ` • ${c.commissionRate}` : ""}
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

function HotelQuestionField({
  question,
  entry,
  venues,
  canEdit,
  onChange,
}: {
  question: HotelQuestion;
  entry:
    | {
        value?: string | number | null;
        secondaryValue?: string | number | null;
        ranges?: Array<{ from: string; to: string }> | null;
        venueDistances?: VenueDistanceEntry[] | null;
        comment?: string | null;
      }
    | undefined;
  venues: VenueOption[];
  canEdit: boolean;
  onChange: (patch: {
    value?: string | number | null;
    secondaryValue?: string | number | null;
    ranges?: Array<{ from: string; to: string }> | null;
    venueDistances?: VenueDistanceEntry[] | null;
    comment?: string | null;
  }) => void;
}) {
  const rawVal = entry?.value ?? "";
  const secVal = entry?.secondaryValue ?? "";
  const commentVal = entry?.comment ?? "";
  const [showComment, setShowComment] = React.useState(Boolean(commentVal));

  const dateRanges = React.useMemo(() => {
    if (entry?.ranges && entry.ranges.length > 0) return entry.ranges;
    return [{ from: String(rawVal || ""), to: String(secVal || "") }];
  }, [entry?.ranges, rawVal, secVal]);

  const venueDistances = React.useMemo<VenueDistanceEntry[]>(
    () => (Array.isArray(entry?.venueDistances) ? entry.venueDistances : []),
    [entry?.venueDistances]
  );

  const isFilled =
    String(rawVal).trim() !== "" ||
    String(secVal).trim() !== "" ||
    Boolean(entry?.ranges && entry.ranges.some((r) => r.from || r.to)) ||
    Boolean(
      entry?.venueDistances &&
        entry.venueDistances.some(
          (v) =>
            (v.venueName ?? "").trim() !== "" ||
            (v.distanceKm ?? "").trim() !== "" ||
            (v.transportMode ?? "").trim() !== "" ||
            (v.travelTimeMinutes ?? "").trim() !== "" ||
            (v.comment ?? "").trim() !== ""
        )
    ) ||
    Boolean(commentVal.trim());

  const selectedMulti = React.useMemo(
    () =>
      String(rawVal)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [rawVal]
  );

  if (question.inputType === "venue_distances") {
    return (
      <div className="space-y-3 py-3.5 first:pt-0 last:pb-0">
        {venueDistances.map((item, idx) => {
          const updateItem = (patch: Partial<VenueDistanceEntry>) => {
            const next = venueDistances.map((v, i) =>
              i === idx ? { ...v, ...patch } : v
            );
            onChange({ venueDistances: next });
          };
          const selectedVenueLabel =
            item.venueName ||
            venues.find((v) => v.id === item.surveyId)?.title ||
            `Additional Venue #${idx + 2}`;

          return (
            <div
              key={`${question.key}-venue-${idx}`}
              className="rounded-lg border border-primary/25 bg-muted/15 px-4 py-3"
            >
              <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2">
                <span className="text-xs font-semibold text-primary">
                  Venue #{idx + 2}
                  {item.venueName ? ` — ${selectedVenueLabel}` : ""}
                </span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => {
                      const next = venueDistances.filter((_, i) => i !== idx);
                      onChange({ venueDistances: next });
                    }}
                    className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-red-600 hover:bg-red-50"
                    title="Remove venue"
                  >
                    <Trash2 className="h-3 w-3" /> Remove
                  </button>
                )}
              </div>

              <div className="divide-y divide-border">
                <div className="grid gap-2.5 py-3 first:pt-1 md:grid-cols-12 md:items-start">
                  <div className="md:col-span-5">
                    <label className="text-sm font-medium text-foreground">
                      Proposed venue
                    </label>
                  </div>
                  <div className="md:col-span-7">
                    <select
                      disabled={!canEdit}
                      value={item.surveyId ?? ""}
                      onChange={(e) => {
                        const selectedId = e.target.value;
                        const found = venues.find((v) => v.id === selectedId);
                        updateItem({
                          surveyId: selectedId || "",
                          venueName: found ? found.title : "",
                        });
                      }}
                      className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                    >
                      <option value="">-- Select venue --</option>
                      {venues.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.referenceNo} — {v.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-2.5 py-3 md:grid-cols-12 md:items-start">
                  <div className="md:col-span-5">
                    <label className="text-sm font-medium text-foreground">
                      Distance from the proposed venue (in kilometres)
                    </label>
                  </div>
                  <div className="md:col-span-7">
                    <div className="flex items-center gap-2">
                      <Input
                        type="text"
                        disabled={!canEdit}
                        placeholder="e.g. 4.5 (or range e.g. 600-650)"
                        value={item.distanceKm ?? ""}
                        onChange={(e) =>
                          updateItem({
                            distanceKm: sanitizeNumericRangeInput(e.target.value, true),
                          })
                        }
                        className="font-mono"
                      />
                      <span className="shrink-0 text-xs font-medium text-muted-foreground">
                        km
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-2.5 py-3 md:grid-cols-12 md:items-start">
                  <div className="md:col-span-5">
                    <label className="text-sm font-medium text-foreground">
                      Modes of transportation available
                    </label>
                  </div>
                  <div className="md:col-span-7">
                    <select
                      disabled={!canEdit}
                      value={item.transportMode ?? ""}
                      onChange={(e) => updateItem({ transportMode: e.target.value })}
                      className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
                    >
                      <option value="">-- Select option --</option>
                      {TRANSPORT_MODE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-2.5 py-3 md:grid-cols-12 md:items-start">
                  <div className="md:col-span-5">
                    <label className="text-sm font-medium text-foreground">
                      Travel time to reach the venue from the hotel (in minutes)
                    </label>
                  </div>
                  <div className="md:col-span-7">
                    <div className="flex items-center gap-2">
                      <Input
                        type="text"
                        disabled={!canEdit}
                        placeholder="e.g. 15 (or range e.g. 600-650)"
                        value={item.travelTimeMinutes ?? ""}
                        onChange={(e) =>
                          updateItem({
                            travelTimeMinutes: sanitizeNumericRangeInput(
                              e.target.value,
                              true
                            ),
                          })
                        }
                        className="font-mono"
                      />
                      <span className="shrink-0 text-xs font-medium text-muted-foreground">
                        minutes
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid gap-2.5 py-3 last:pb-1 md:grid-cols-12 md:items-start">
                  <div className="md:col-span-5">
                    <label className="text-xs font-medium text-muted-foreground">
                      Comments / observations (optional)
                    </label>
                  </div>
                  <div className="md:col-span-7">
                    <Input
                      disabled={!canEdit}
                      placeholder="Comments / observations for this venue (optional)..."
                      value={item.comment ?? ""}
                      onChange={(e) => updateItem({ comment: e.target.value })}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            {venueDistances.length === 0
              ? "Linked to more than one venue? Add distance, transport, and travel time for another venue."
              : `${venueDistances.length} additional venue${venueDistances.length > 1 ? "s" : ""} added.`}
          </span>
          {canEdit && (
            <button
              type="button"
              onClick={() => {
                const next: VenueDistanceEntry[] = [
                  ...venueDistances,
                  {
                    surveyId: "",
                    venueName: "",
                    distanceKm: "",
                    transportMode: "",
                    travelTimeMinutes: "",
                    comment: "",
                  },
                ];
                onChange({ venueDistances: next });
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-primary/40 bg-primary/5 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/10"
            >
              <Plus className="h-3.5 w-3.5" /> Add Venue
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2 py-3.5 first:pt-0 last:pb-0">
      <div className="grid gap-2.5 md:grid-cols-12 md:items-start">
        <div className="space-y-0.5 md:col-span-5">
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

        <div className="space-y-1.5 md:col-span-7">
          {question.inputType === "datetime" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1">
                <Calendar className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  type="datetime-local"
                  disabled={!canEdit}
                  value={String(rawVal).slice(0, 16)}
                  onChange={(e) => onChange({ value: e.target.value })}
                  className="pl-8"
                />
              </div>
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onChange({ value: getNowIstDateTimeLocal() })}
                >
                  Set Now (IST)
                </Button>
              )}
            </div>
          )}

          {question.inputType === "daterange" && (
            <div className="space-y-2">
              {dateRanges.map((range, idx) => (
                <div key={`${question.key}-range-${idx}`} className="flex items-end gap-1.5">
                  <div className="grid flex-1 grid-cols-2 gap-2">
                    <div className="space-y-0.5">
                      {idx === 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          {question.primaryLabel ?? "From"}
                        </div>
                      )}
                      <Input
                        type="date"
                        disabled={!canEdit}
                        value={range.from}
                        onChange={(e) => {
                          const next = dateRanges.map((r, i) =>
                            i === idx ? { ...r, from: e.target.value } : r
                          );
                          onChange({
                            ranges: next,
                            value: next[0]?.from ?? "",
                            secondaryValue: next[0]?.to ?? "",
                          });
                        }}
                      />
                    </div>
                    <div className="space-y-0.5">
                      {idx === 0 && (
                        <div className="text-[11px] text-muted-foreground">
                          {question.secondaryLabel ?? "To"}
                        </div>
                      )}
                      <Input
                        type="date"
                        disabled={!canEdit}
                        value={range.to}
                        onChange={(e) => {
                          const next = dateRanges.map((r, i) =>
                            i === idx ? { ...r, to: e.target.value } : r
                          );
                          onChange({
                            ranges: next,
                            value: next[0]?.from ?? "",
                            secondaryValue: next[0]?.to ?? "",
                          });
                        }}
                      />
                    </div>
                  </div>
                  {canEdit && dateRanges.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = dateRanges.filter((_, i) => i !== idx);
                        onChange({
                          ranges: next,
                          value: next[0]?.from ?? "",
                          secondaryValue: next[0]?.to ?? "",
                        });
                      }}
                      className="mb-1 rounded p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-600"
                      title="Remove date range"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {canEdit && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...dateRanges, { from: "", to: "" }];
                      onChange({
                        ranges: next,
                        value: next[0]?.from ?? "",
                        secondaryValue: next[0]?.to ?? "",
                      });
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/5 px-2.5 py-1 text-[11px] font-medium text-primary hover:bg-primary/10"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Date Range
                  </button>
                </div>
              )}
            </div>
          )}

          {question.inputType === "venue_select" && (
            <select
              disabled={!canEdit}
              value={String(rawVal)}
              onChange={(e) => {
                const selectedId = e.target.value;
                const found = venues.find((v) => v.id === selectedId);
                onChange({
                  value: selectedId,
                  secondaryValue: found ? found.title : "",
                });
              }}
              className="h-9 w-full rounded-md border border-input bg-card px-2.5 text-sm"
            >
              <option value="">-- Select venue --</option>
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.referenceNo} — {v.title}
                </option>
              ))}
            </select>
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

          {question.inputType === "number" && (
            <div className="flex items-center gap-2">
              <Input
                type="text"
                disabled={!canEdit}
                placeholder={
                  question.placeholder
                    ? `${question.placeholder} (or range e.g. 600-650)`
                    : "e.g. 600 or 600-650"
                }
                value={String(rawVal)}
                onChange={(e) =>
                  onChange({ value: sanitizeNumericRangeInput(e.target.value, true) })
                }
                className="font-mono"
              />
              {question.unit && (
                <span className="shrink-0 text-xs font-medium text-muted-foreground">
                  {question.unit}
                </span>
              )}
            </div>
          )}

          {question.inputType === "inr_pair" && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-muted-foreground">
                  {question.primaryLabel ?? "Net Online Price (₹)"}
                </div>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-2.5 text-sm font-bold text-muted-foreground">
                    ₹
                  </span>
                  <Input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. 5,000 or 5,000-5,500"
                    value={formatIndianFigures(rawVal)}
                    onChange={(e) =>
                      onChange({ value: sanitizeNumericRangeInput(e.target.value, false) })
                    }
                    className="pl-7 font-mono"
                  />
                </div>
                {formatInrScaleHint(rawVal) && (
                  <div className="text-[10px] text-muted-foreground">
                    {formatInrScaleHint(rawVal)}
                  </div>
                )}
              </div>

              <div className="space-y-0.5">
                <div className="text-[11px] font-medium text-emerald-700">
                  {question.secondaryLabel ?? "Offered Price (₹)"}
                </div>
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-2.5 text-sm font-bold text-emerald-700">
                    ₹
                  </span>
                  <Input
                    type="text"
                    disabled={!canEdit}
                    placeholder="e.g. 4,500 or 4,500-5,000"
                    value={formatIndianFigures(secVal)}
                    onChange={(e) =>
                      onChange({
                        secondaryValue: sanitizeNumericRangeInput(e.target.value, false),
                      })
                    }
                    className="pl-7 font-mono font-semibold"
                  />
                </div>
                {formatInrScaleHint(secVal) && (
                  <div className="text-[10px] font-medium text-emerald-700">
                    {formatInrScaleHint(secVal)}
                  </div>
                )}
              </div>
            </div>
          )}

          {question.inputType === "multiselect" && (
            <div className="flex flex-wrap gap-2">
              {(question.options ?? []).map((opt) => {
                const active = selectedMulti.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={!canEdit}
                    onClick={() => {
                      const next = active
                        ? selectedMulti.filter((x) => x !== opt)
                        : [...selectedMulti, opt];
                      onChange({ value: next.join(", ") });
                    }}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card hover:bg-accent"
                    }`}
                  >
                    {active ? "✓ " : ""}
                    {opt}
                  </button>
                );
              })}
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

          {question.allowComment !== false && (
            <div>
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
