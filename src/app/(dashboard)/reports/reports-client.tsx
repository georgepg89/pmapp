"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Download, FileSpreadsheet, FileText, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { generateWeeklyReportAction } from "@/modules/reports/actions";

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
    hotelCount: number;
  }>;
  canGenerate: boolean;
  canExport: boolean;
}) {
  const router = useRouter();
  const [selectedVenueId, setSelectedVenueId] = React.useState(venues[0]?.id ?? "");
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
      text: `Generated Weekly Management Report ${res.data.referenceNo}. Ready for PDF, Excel, and Word export.`,
    });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Weekly Management Reporting</h1>
        <p className="text-sm text-muted-foreground">
          Generate permission-scoped executive summaries (Sections A–H) and export to print-ready PDF, Excel (.xlsx), or Word (.docx).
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

      {/* One-Venue + Surrounding Hotels Combined Report */}
      {venues.length > 0 && (
        <Card className="border-blue-300 bg-blue-50/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Venue + Surrounding Hotels Combined Report (PDF &amp; Excel)
            </CardTitle>
            <CardDescription>
              Select any proposed venue to export its complete Sub-Venue inspection &amp; ₹ cost summary together with all nearby hotels inspected around that venue.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <select
              value={selectedVenueId}
              onChange={(e) => setSelectedVenueId(e.target.value)}
              className="h-9 flex-1 rounded-md border border-input bg-card px-2.5 text-sm font-medium"
            >
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.referenceNo} — {v.title} ({v.subVenueCount} sub-venues • {v.hotelCount} hotels)
                </option>
              ))}
            </select>
            {selectedVenueId && (
              <div className="flex flex-wrap gap-2">
                <a
                  href={`/api/surveys/${selectedVenueId}/venue-hotels-report?format=pdf`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download PDF Report
                </a>
                <a
                  href={`/api/surveys/${selectedVenueId}/venue-hotels-report?format=xlsx`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card px-3.5 text-xs font-medium hover:bg-accent"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                  Download Excel (.xlsx)
                </a>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {canGenerate && (
        <Card>
          <CardHeader>
            <CardTitle>Generate New Weekly Report</CardTitle>
            <CardDescription>
              Only includes surveys, costs, negotiations, and tasks you are authorized to access.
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
                <Button type="submit" disabled={generating}>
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
          <CardTitle>Report Archive & Export History ({reports.length})</CardTitle>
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
                    <span className="font-mono text-xs font-semibold text-primary">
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
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <Download className="h-3.5 w-3.5" /> PDF
                    </a>
                    <a
                      href={`/api/reports/${r.id}/export?format=xlsx`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                    </a>
                    <a
                      href={`/api/reports/${r.id}/export?format=docx`}
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-card px-2.5 text-xs font-medium hover:bg-accent"
                    >
                      <FileText className="h-3.5 w-3.5" /> Word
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
