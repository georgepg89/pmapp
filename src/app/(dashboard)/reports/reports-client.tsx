"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Plus,
  Presentation,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { generateWeeklyReportAction } from "@/modules/reports/actions";

function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.round(amount || 0)
  )}`;
}

export function ReportsWorkspaceClient({
  reports,
  venues = [],
  canGenerate,
  canExport,
}: {
  reports: Array<{
    id: string;
    referenceNo: string;
    title: string;
    periodStart: string;
    periodEnd: string;
    generatedByName: string;
    isScheduled: boolean;
    maxConfidentiality: string;
    createdAt: string;
    exportCount: number;
  }>;
  venues?: Array<{
    id: string;
    referenceNo: string;
    title: string;
    locationName: string;
    subVenueCount: number;
    selectedSubVenueCount: number;
    totalSeating: number;
    grandTotalInr: number;
    hotelCount: number;
  }>;
  canGenerate: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [selectedVenueId, setSelectedVenueId] = React.useState(venues[0]?.id ?? "");
  const selectedVenue = venues.find((v) => v.id === selectedVenueId) ?? venues[0];

  const today = new Date().toISOString().slice(0, 10);
  const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const [title, setTitle] = React.useState("");
  const [periodStart, setPeriodStart] = React.useState(weekAgo);
  const [periodEnd, setPeriodEnd] = React.useState(today);
  const [feedback, setFeedback] = React.useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [generating, setGenerating] = React.useState(false);

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    setGenerating(true);
    setFeedback(null);

    const res = await generateWeeklyReportAction({
      title: title || undefined,
      periodStart,
      periodEnd,
    });

    setGenerating(false);
    if (!res.ok) {
      setFeedback({ type: "err", text: res.error.message });
      return;
    }

    setTitle("");
    setFeedback({
      type: "ok",
      text: `Generated Weekly Management Report ${res.data.referenceNo}. Ready for PDF, Word, and Excel export.`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Executive Reports &amp; Presentations</h1>
        <p className="text-sm text-muted-foreground">
          Open interactive Venue + Surrounding Hotels executive presentations or export print-ready PDF, Word (.docx), and Excel (.xlsx) reports.
        </p>
      </div>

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

      {/* Executive Venue + Surrounding Hotels Report Hub */}
      {venues.length > 0 && (
        <Card className="overflow-hidden border-[#176C76]/40 shadow-sm">
          <div className="bg-gradient-to-r from-[#0A2E36] to-[#176C76] px-5 py-4 text-white">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#99D6DC]">
              <Presentation className="h-4 w-4" />
              Executive Venue Dossier
            </div>
            <h2 className="mt-1 text-lg font-semibold">
              Venue + Surrounding Hotels Combined Report
            </h2>
            <p className="mt-0.5 text-xs text-slate-200">
              Complete hall deep-dives, itemized ₹ costs, advantages &amp; disadvantages, nearby hotel comparisons, and inspection photo galleries.
            </p>
          </div>
          <CardContent className="space-y-4 pt-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <select
                value={selectedVenueId}
                onChange={(e) => setSelectedVenueId(e.target.value)}
                className="h-10 flex-1 rounded-md border border-input bg-card px-3 text-sm font-medium"
              >
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.referenceNo} — {v.title} ({v.subVenueCount} spaces • {v.hotelCount} linked hotels)
                  </option>
                ))}
              </select>
              {selectedVenueId && (
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/reports/venue/${selectedVenueId}`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#0A2E36] px-4 text-xs font-semibold text-white hover:bg-[#176C76] transition-colors"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Open Presentation
                  </Link>
                  <a
                    href={`/api/surveys/${selectedVenueId}/venue-hotels-report?format=pdf`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#176C76] px-3.5 text-xs font-medium text-white hover:bg-[#0A2E36] transition-colors"
                  >
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </a>
                  <a
                    href={`/api/surveys/${selectedVenueId}/venue-hotels-report?format=docx`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-xs font-medium hover:bg-accent"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#176C76]" />
                    Word (.docx)
                  </a>
                  <a
                    href={`/api/surveys/${selectedVenueId}/venue-hotels-report?format=xlsx`}
                    className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-xs font-medium hover:bg-accent"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                    Excel (.xlsx)
                  </a>
                </div>
              )}
            </div>

            {selectedVenue && (
              <div className="grid gap-3 rounded-lg border border-slate-200 bg-[#EFF6F7]/70 p-3.5 sm:grid-cols-4 text-xs">
                <div>
                  <div className="text-slate-500">Selected Spaces</div>
                  <div className="mt-0.5 text-sm font-bold text-[#0A2E36]">
                    {selectedVenue.selectedSubVenueCount} / {selectedVenue.subVenueCount}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Combined Seating</div>
                  <div className="mt-0.5 text-sm font-bold text-[#0A2E36]">
                    {selectedVenue.totalSeating.toLocaleString("en-IN")} pax
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Est. Venue Total</div>
                  <div className="mt-0.5 text-sm font-bold text-[#176C76]">
                    {formatInr(selectedVenue.grandTotalInr)}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Linked Nearby Hotels</div>
                  <div className="mt-0.5 text-sm font-bold text-[#0A2E36]">
                    {selectedVenue.hotelCount} Hotel{selectedVenue.hotelCount === 1 ? "" : "s"}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {canGenerate && (
        <Card>
          <CardHeader>
            <CardTitle>Generate Weekly Management Report</CardTitle>
            <CardDescription>
              Captures executive KPIs, venue evaluations, field cost estimates, surrounding hotel room-block progress, tasks, negotiations, milestones, and escalations.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="grid gap-3 md:grid-cols-4">
              <Input
                className="md:col-span-2"
                placeholder="Custom Report Title (optional)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Input
                type="date"
                required
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
              <Input
                type="date"
                required
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
              <div className="md:col-span-4">
                <Button type="submit" disabled={generating} className="bg-[#0A2E36] hover:bg-[#176C76]">
                  <Plus className="h-4 w-4" />
                  {generating ? "Generating..." : "Generate Report Snapshot"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Weekly Report Archive &amp; Export History ({reports.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {reports.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No weekly reports generated yet.
            </p>
          ) : (
            reports.map((r) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-[#176C76]">
                      {r.referenceNo}
                    </span>
                    <span className="font-medium text-sm">{r.title}</span>
                    {r.isScheduled && <Badge variant="secondary">Scheduled</Badge>}
                    <Badge variant="outline">{r.maxConfidentiality}</Badge>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Period: {r.periodStart.slice(0, 10)} → {r.periodEnd.slice(0, 10)} • Prepared
                    by {r.generatedByName} • Generated {r.createdAt.slice(0, 10)}
                  </div>
                </div>

                {canExport && (
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`/api/reports/${r.id}/export?format=pdf`}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-[#0A2E36] px-2.5 text-xs font-medium text-white hover:bg-[#176C76]"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </a>
                    <a
                      href={`/api/reports/${r.id}/export?format=docx`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <FileText className="h-3.5 w-3.5 text-[#176C76]" /> Word
                    </a>
                    <a
                      href={`/api/reports/${r.id}/export?format=xlsx`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" /> Excel
                    </a>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
