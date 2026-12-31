"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  Camera,
  Car,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  IndianRupee,
  Info,
  Layers,
  MapPin,
  Menu,
  Printer,
  Search,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Users,
  X,
} from "lucide-react";
import type {
  ReportAttachmentItem,
  VenueHotelsReportData,
} from "@/modules/reports/venue-hotels-data";
import { formatDateTimeIST } from "@/lib/utils";

function formatInr(amount: number): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.round(amount || 0)
  )}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function SectionHeading({
  id,
  icon: Icon,
  title,
  subtitle,
}: {
  id?: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
}) {
  return (
    <div id={id} className="scroll-mt-20 text-center mb-8">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#176C76] text-white shadow-sm">
        <Icon className="h-6 w-6" />
      </div>
      <h2 className="text-2xl font-bold tracking-tight text-[#0A2E36] sm:text-3xl">
        {title}
      </h2>
      <div className="mx-auto mt-3 h-1 w-14 rounded-full bg-[#176C76]" />
      {subtitle && (
        <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-600">{subtitle}</p>
      )}
    </div>
  );
}

export function VenuePresentationClient({
  data,
}: {
  data: VenueHotelsReportData;
}) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [activeSection, setActiveSection] = React.useState("overview");
  const [copied, setCopied] = React.useState(false);
  const [hotelQuery, setHotelQuery] = React.useState("");
  const [hotelCatFilter, setHotelCatFilter] = React.useState("ALL");
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);

  const allPhotos: ReportAttachmentItem[] = React.useMemo(
    () => [
      ...data.venuePhotos,
      ...data.hotels.flatMap((h) => h.photos),
    ],
    [data.venuePhotos, data.hotels]
  );

  const allDocuments: ReportAttachmentItem[] = React.useMemo(
    () => [
      ...data.venueDocuments,
      ...data.hotels.flatMap((h) => h.documents),
    ],
    [data.venueDocuments, data.hotels]
  );

  const navItems = React.useMemo(() => {
    const items = [
      { id: "overview", label: "Overview" },
      { id: "general-info", label: "General Information" },
      { id: "spaces-summary", label: `Spaces (${data.subVenues.length})` },
      ...data.subVenues.map((sv, i) => ({
        id: `subvenue-${i}`,
        label: sv.name,
        indent: true,
      })),
      { id: "parking-safety", label: "Parking, Toilets & Safety" },
      { id: "costs-commercial", label: "Costs & Commercials" },
      { id: "pros-cons", label: "Advantages & Disadvantages" },
      { id: "nearby-hotels", label: `Nearby Hotels (${data.hotels.length})` },
    ];
    if (allPhotos.length > 0 || allDocuments.length > 0) {
      items.push({ id: "evidence-media", label: "Evidence & Media" });
    }
    return items;
  }, [data.subVenues, data.hotels.length, allPhotos.length, allDocuments.length]);

  // Open sidebar on large screens by default, keep collapsed on mobile
  React.useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 1280) {
      setSidebarOpen(true);
    }
  }, []);

  // Scroll-spy for active section highlighting
  React.useEffect(() => {
    const ids = navItems.map((n) => n.id);
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-18% 0px -65% 0px", threshold: 0.05 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [navItems]);

  // Lightbox keyboard support
  React.useEffect(() => {
    if (lightboxIndex === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxIndex(null);
      if (e.key === "ArrowRight") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % allPhotos.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + allPhotos.length) % allPhotos.length
        );
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightboxIndex, allPhotos.length]);

  async function handleCopyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked
    }
  }

  const filteredHotels = React.useMemo(() => {
    const q = hotelQuery.trim().toLowerCase();
    return data.hotels.filter((h) => {
      if (hotelCatFilter !== "ALL" && h.category !== hotelCatFilter) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.area.toLowerCase().includes(q) ||
        h.address.toLowerCase().includes(q)
      );
    });
  }, [data.hotels, hotelQuery, hotelCatFilter]);

  const selectedCostRows = React.useMemo(
    () =>
      data.subVenues.flatMap((sv) =>
        sv.isSelectedForEvent
          ? sv.totals.costBreakdown.map((item) => ({
              subVenue: sv.name,
              label: item.label,
              amountInr: item.amountInr,
            }))
          : []
      ),
    [data.subVenues]
  );

  const heroPhoto = data.venuePhotos[0] ?? null;

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Sticky Dark-Teal Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#0A2E36]/95 text-white backdrop-blur print:hidden">
        <div className="flex h-14 items-center justify-between px-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-label="Toggle section navigation"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/15 bg-white/5 hover:bg-white/15 transition-colors"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#176C76]">
              <Building2 className="h-4 w-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold sm:text-base">
                  {data.venue.title}
                </span>
                <span className="hidden rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#99D6DC] sm:inline-block">
                  {data.venue.referenceNo}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <Link
              href={`/surveys/${data.venue.id}`}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 text-xs font-medium text-slate-100 hover:bg-white/15"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back to Venue</span>
            </Link>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#176C76] px-2.5 text-xs font-medium text-white hover:bg-[#1d818d] transition-colors"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{copied ? "Link Copied" : "Copy Link"}</span>
            </button>
            <a
              href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=pdf`}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2.5 text-xs font-medium hover:bg-white/20"
            >
              <Download className="h-3.5 w-3.5" />
              <span>PDF</span>
            </a>
            <a
              href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=docx`}
              className="hidden h-8 items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2.5 text-xs font-medium hover:bg-white/20 sm:inline-flex"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Word</span>
            </a>
            <a
              href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=xlsx`}
              className="hidden h-8 items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2.5 text-xs font-medium hover:bg-white/20 md:inline-flex"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel</span>
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden h-8 items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 text-xs font-medium hover:bg-white/15 lg:inline-flex"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Collapsible Left Section-Jump Sidebar */}
        {sidebarOpen && (
          <aside className="fixed inset-y-14 left-0 z-30 w-64 overflow-y-auto border-r border-slate-200 bg-[#072329] text-slate-200 shadow-xl xl:sticky xl:top-14 xl:h-[calc(100vh-3.5rem)] xl:shrink-0 xl:shadow-none print:hidden">
            <div className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#99D6DC]">
                  Report Sections
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white xl:hidden"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      onClick={() => {
                        setActiveSection(item.id);
                        if (window.innerWidth < 1280) setSidebarOpen(false);
                      }}
                      className={`block rounded-md px-3 py-2 text-xs transition-colors ${
                        "indent" in item && item.indent ? "pl-6 text-[11.5px]" : "font-medium"
                      } ${
                        isActive
                          ? "bg-[#176C76] text-white shadow-sm"
                          : "text-slate-300 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </nav>

              <div className="mt-6 border-t border-white/10 pt-4 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#99D6DC]">
                  Exports
                </div>
                <a
                  href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=pdf`}
                  className="flex items-center gap-2 rounded-md bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
                >
                  <Download className="h-3.5 w-3.5 text-[#99D6DC]" />
                  Download PDF Report
                </a>
                <a
                  href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=docx`}
                  className="flex items-center gap-2 rounded-md bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/15"
                >
                  <FileText className="h-3.5 w-3.5 text-[#99D6DC]" />
                  Download Word (.docx)
                </a>
                <a
                  href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=xlsx`}
                  className="flex items-center gap-2 rounded-md bg-white/5 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/15"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#99D6DC]" />
                  Download Excel (.xlsx)
                </a>
              </div>
            </div>
          </aside>
        )}

        {/* Main Presentation Canvas */}
        <main className="min-w-0 flex-1">
          {/* HERO BANNER */}
          <section
            id="overview"
            className="relative overflow-hidden bg-gradient-to-br from-[#072127] via-[#0A2E36] to-[#124B54] text-white"
          >
            <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
              <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7 space-y-4">
                  <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#99D6DC]/30 bg-white/10 px-3 py-1 text-xs font-medium text-[#B8E6EB]">
                    <span>PROJECT KOCHI</span>
                    <span>•</span>
                    <span className="font-mono">{data.venue.referenceNo}</span>
                    <span>•</span>
                    <span>{data.venue.status.replace(/_/g, " ")}</span>
                  </div>

                  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                    {data.venue.title}
                  </h1>

                  <p className="flex items-start gap-2 text-sm text-[#D6ECEF] sm:text-base">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#72C3CC]" />
                    <span>
                      {data.venue.locationName} — {data.venue.address}, {data.venue.city}
                      {data.venue.state ? `, ${data.venue.state}` : ""}
                    </span>
                  </p>

                  <p className="text-sm leading-relaxed text-slate-200/90 sm:text-[15px]">
                    {data.venue.overallEvaluation ||
                      data.venue.description ||
                      `Comprehensive field inspection and accommodation dossier for ${data.venue.title}, covering ${data.combined.selectedCount} selected event space${data.combined.selectedCount === 1 ? "" : "s"} and ${data.hotelTotals.activeHotels} surrounding hotel${data.hotelTotals.activeHotels === 1 ? "" : "s"} evaluated for Project Kochi.`}
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-2 print:hidden">
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#176C76] px-4 text-xs font-semibold text-white shadow-sm hover:bg-[#1e838f] transition-colors"
                    >
                      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      {copied ? "Presentation Link Copied" : "Share Presentation"}
                    </button>
                    <a
                      href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=pdf`}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </a>
                    <a
                      href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=docx`}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                    >
                      <FileText className="h-4 w-4" />
                      Download Word
                    </a>
                    <a
                      href={`/api/surveys/${data.venue.id}/venue-hotels-report?format=xlsx`}
                      className="inline-flex h-10 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                    >
                      <FileSpreadsheet className="h-4 w-4" />
                      Download Excel
                    </a>
                  </div>

                  <p className="pt-1 text-xs text-slate-300/80">
                    Prepared by {data.preparedBy} • Generated {formatDateTimeIST(data.generatedAtIso)}
                  </p>
                </div>

                {/* Right Hero Showcase Card */}
                <div className="lg:col-span-5">
                  {heroPhoto ? (
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(0)}
                      className="group relative block w-full overflow-hidden rounded-2xl border border-white/20 bg-black/20 shadow-2xl"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={heroPhoto.inlineUrl}
                        alt={heroPhoto.fileName}
                        className="h-64 w-full object-cover transition-transform duration-300 group-hover:scale-105 sm:h-72"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 text-left">
                        <div className="text-xs font-medium text-[#B8E6EB]">
                          Click to enlarge ({allPhotos.length} photo{allPhotos.length === 1 ? "" : "s"})
                        </div>
                        <div className="truncate text-sm font-semibold text-white">
                          {heroPhoto.fileName}
                        </div>
                      </div>
                    </button>
                  ) : (
                    <div className="rounded-2xl border border-white/15 bg-white/5 p-6 backdrop-blur-sm">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#99D6DC]">
                        Executive Snapshot
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-4">
                        <div className="rounded-xl bg-white/10 p-3.5">
                          <div className="text-[11px] text-slate-300">Selected Spaces</div>
                          <div className="mt-1 text-xl font-bold">
                            {data.combined.selectedCount} / {data.combined.totalCount}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/10 p-3.5">
                          <div className="text-[11px] text-slate-300">80% Seating Plan</div>
                          <div className="mt-1 text-xl font-bold">
                            {data.combined.planningCapacity80.toLocaleString("en-IN")}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/10 p-3.5">
                          <div className="text-[11px] text-slate-300">Nearby Hotels</div>
                          <div className="mt-1 text-xl font-bold">
                            {data.hotelTotals.activeHotels}
                          </div>
                        </div>
                        <div className="rounded-xl bg-white/10 p-3.5">
                          <div className="text-[11px] text-slate-300">Blockable Rooms</div>
                          <div className="mt-1 text-xl font-bold">
                            {data.hotelTotals.totalBlockableRooms.toLocaleString("en-IN")}
                          </div>
                        </div>
                      </div>
                      <div className="mt-4 rounded-xl bg-[#176C76]/50 px-4 py-3 text-xs text-[#E2F5F7]">
                        Available Event Dates:{" "}
                        <span className="font-semibold text-white">
                          {data.venue.availableDatesLabel}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 4-Card Executive KPI Bar */}
              <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-[#99D6DC]">
                    <span>Grand Total Venue Cost</span>
                    <IndianRupee className="h-4 w-4" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-white">
                    {formatInr(data.combined.grandTotalInr)}
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    Rent {formatInr(data.combined.totalQuotedRentalInr)} + Add-ons/Tax{" "}
                    {formatInr(data.combined.totalAdditionalCostInr)}
                  </div>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-[#99D6DC]">
                    <span>Combined Seating Capacity</span>
                    <Users className="h-4 w-4" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-white">
                    {data.combined.totalSeatingCapacity.toLocaleString("en-IN")} pax
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    80% Plan: {data.combined.planningCapacity80.toLocaleString("en-IN")} •{" "}
                    {data.combined.totalUsableAreaSqFt.toLocaleString("en-IN")} sq. ft.
                  </div>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-[#99D6DC]">
                    <span>Parking & Washrooms</span>
                    <Car className="h-4 w-4" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-white">
                    {data.combined.totalParkingCars.toLocaleString("en-IN")} cars
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    {data.combined.totalMensToilets} M / {data.combined.totalWomensToilets} W
                    Toilets • {data.combined.totalGreenRooms} Green Rooms
                  </div>
                </div>

                <div className="rounded-xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                  <div className="flex items-center justify-between text-xs font-medium text-[#99D6DC]">
                    <span>Linked Nearby Hotels</span>
                    <BedDouble className="h-4 w-4" />
                  </div>
                  <div className="mt-1.5 text-2xl font-bold text-white">
                    {data.hotelTotals.activeHotels} Hotel
                    {data.hotelTotals.activeHotels === 1 ? "" : "s"}
                  </div>
                  <div className="mt-1 text-xs text-slate-300">
                    {data.hotelTotals.totalBlockableRooms.toLocaleString("en-IN")} Blockable Rooms
                    {data.hotelTotals.minDoubleOfferedInr
                      ? ` • From ${formatInr(data.hotelTotals.minDoubleOfferedInr)}/night`
                      : ""}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* CONTENT SECTIONS */}
          <div className="mx-auto max-w-6xl space-y-16 px-5 py-12 sm:px-8">
            {/* 1. GENERAL INFORMATION */}
            <section>
              <SectionHeading
                id="general-info"
                icon={Info}
                title="General Information"
                subtitle="Key administrative, contact, accessibility, and availability details recorded during site inspection."
              />
              <div className="overflow-hidden rounded-xl border border-slate-200 shadow-sm">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0A2E36] text-white">
                    <tr>
                      <th className="w-1/3 px-5 py-3.5 font-semibold">Attribute</th>
                      <th className="px-5 py-3.5 font-semibold">Recorded Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {[
                      ["Venue Name & Reference", `${data.venue.title} (${data.venue.referenceNo})`],
                      [
                        "Full Address",
                        `${data.venue.locationName} — ${data.venue.address}, ${data.venue.city}${data.venue.state ? `, ${data.venue.state}` : ""}, ${data.venue.country}`,
                      ],
                      [
                        "Venue Type & Status",
                        `${data.venue.venueType} • ${data.venue.status.replace(/_/g, " ")}`,
                      ],
                      [
                        "Distance from Airport",
                        data.venue.distanceFromAirportKm
                          ? `${data.venue.distanceFromAirportKm} km`
                          : "—",
                      ],
                      [
                        "Inspection Date & Time",
                        data.venue.visitDetails.inspectionDateTime ||
                          formatDateTimeIST(data.venue.surveyDate),
                      ],
                      [
                        "Venue Contact Person",
                        [
                          data.venue.visitDetails.contactPersonName,
                          data.venue.visitDetails.contactPersonComments,
                        ]
                          .filter(Boolean)
                          .join(" — ") || "—",
                      ],
                      [
                        "Team Responsiveness",
                        [
                          data.venue.visitDetails.teamResponsiveness,
                          data.venue.visitDetails.teamResponsivenessComments,
                        ]
                          .filter(Boolean)
                          .join(" — ") || "—",
                      ],
                      [
                        "Decision-Maker Status",
                        [
                          data.venue.visitDetails.decisionMakerStatus,
                          data.venue.visitDetails.decisionMakerComments,
                        ]
                          .filter(Boolean)
                          .join(" — ") || "—",
                      ],
                      ["Available Event Dates", data.venue.availableDatesLabel],
                      [
                        "Selected Sub-Venues in Plan",
                        data.combined.selectedNames.join(", ") || "None selected yet",
                      ],
                      ...(data.venue.visitDetails.generalVenueComments
                        ? [["General Notes", data.venue.visitDetails.generalVenueComments]]
                        : []),
                    ].map(([k, v], i) => (
                      <tr key={k} className={i % 2 === 1 ? "bg-slate-50/70" : "bg-white"}>
                        <td className="px-5 py-3 font-semibold text-[#0A2E36]">{k}</td>
                        <td className="px-5 py-3 text-slate-700 whitespace-pre-line">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* 2. SPACES SUMMARY & INDIVIDUAL HALL DEEP-DIVES */}
            <section>
              <SectionHeading
                id="spaces-summary"
                icon={Layers}
                title="Proposed Spaces & Hall Deep-Dives"
                subtitle="Comparison of all inspected indoor halls, exhibition halls, and outdoor grounds, followed by complete per-space specifications."
              />

              {data.subVenues.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  No sub-venues have been inspected for this venue yet.
                </div>
              ) : (
                <div className="space-y-10">
                  {/* Spaces Summary Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
                    <table className="w-full min-w-[720px] text-left text-sm">
                      <thead className="bg-[#0A2E36] text-white">
                        <tr>
                          <th className="px-4 py-3.5 font-semibold">Sub-Venue / Hall</th>
                          <th className="px-4 py-3.5 font-semibold">Type</th>
                          <th className="px-4 py-3.5 font-semibold">In Plan</th>
                          <th className="px-4 py-3.5 text-right font-semibold">Area (sq. ft.)</th>
                          <th className="px-4 py-3.5 text-right font-semibold">Seating</th>
                          <th className="px-4 py-3.5 text-right font-semibold">Parking</th>
                          <th className="px-4 py-3.5 text-right font-semibold">3-Day Rental</th>
                          <th className="px-4 py-3.5 text-right font-semibold">Total Estimate</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {data.subVenues.map((sv, idx) => (
                          <tr
                            key={sv.id}
                            className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                          >
                            <td className="px-4 py-3 font-semibold text-[#0A2E36]">
                              <a
                                href={`#subvenue-${idx}`}
                                className="hover:text-[#176C76] hover:underline"
                              >
                                {sv.name}
                              </a>
                            </td>
                            <td className="px-4 py-3 text-slate-600">{sv.subVenueTypeLabel}</td>
                            <td className="px-4 py-3">
                              {sv.isSelectedForEvent ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                                  <CheckCircle2 className="h-3 w-3" /> Selected
                                </span>
                              ) : (
                                <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-500">
                                  Optional
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {sv.totals.usableAreaSqFt.toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums font-medium">
                              {sv.totals.seatingCapacity.toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {sv.totals.parkingCars.toLocaleString("en-IN")}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              {formatInr(sv.totals.quotedRentalInr)}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums font-bold text-[#0A2E36]">
                              {formatInr(sv.totals.totalEstimatedCostInr)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t-2 border-[#176C76] bg-[#EFF6F7] font-bold text-[#0A2E36]">
                        <tr>
                          <td className="px-4 py-3.5" colSpan={3}>
                            Combined Selected Spaces ({data.combined.selectedCount}/
                            {data.combined.totalCount})
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            {data.combined.totalUsableAreaSqFt.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            {data.combined.totalSeatingCapacity.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            {data.combined.totalParkingCars.toLocaleString("en-IN")}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums">
                            {formatInr(data.combined.totalQuotedRentalInr)}
                          </td>
                          <td className="px-4 py-3.5 text-right tabular-nums text-[#176C76]">
                            {formatInr(data.combined.grandTotalInr)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  {/* Individual Sub-Venue Deep-Dive Cards */}
                  {data.subVenues.map((sv, idx) => (
                    <div
                      key={sv.id}
                      id={`subvenue-${idx}`}
                      className="scroll-mt-20 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                    >
                      <div className="flex flex-col gap-3 bg-[#0A2E36] px-6 py-5 text-white sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-[#176C76] px-2 py-0.5 text-xs font-semibold">
                              Space {idx + 1}
                            </span>
                            <span className="text-xs text-[#B8E6EB]">
                              {sv.subVenueTypeLabel}
                            </span>
                            {sv.isSelectedForEvent && (
                              <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200 border border-emerald-400/30">
                                Included in Event Plan
                              </span>
                            )}
                          </div>
                          <h3 className="mt-1.5 text-xl font-bold">{sv.name}</h3>
                        </div>
                        <div className="flex flex-wrap gap-3 text-xs">
                          <div className="rounded-lg bg-white/10 px-3 py-2 text-right">
                            <div className="text-[10px] uppercase text-[#99D6DC]">Seating</div>
                            <div className="font-bold text-sm">
                              {sv.totals.seatingCapacity.toLocaleString("en-IN")} pax
                            </div>
                          </div>
                          <div className="rounded-lg bg-white/10 px-3 py-2 text-right">
                            <div className="text-[10px] uppercase text-[#99D6DC]">Area</div>
                            <div className="font-bold text-sm">
                              {sv.totals.usableAreaSqFt.toLocaleString("en-IN")} sq.ft.
                            </div>
                          </div>
                          <div className="rounded-lg bg-[#176C76] px-3 py-2 text-right">
                            <div className="text-[10px] uppercase text-[#D6ECEF]">Total Cost</div>
                            <div className="font-bold text-sm">
                              {formatInr(sv.totals.totalEstimatedCostInr)}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="p-5 sm:p-6 space-y-6">
                        {sv.sections.length === 0 ? (
                          <p className="text-sm italic text-slate-500">
                            No detailed inspection checklist entries recorded for this space yet.
                          </p>
                        ) : (
                          sv.sections.map((sec) => (
                            <div key={sec.id}>
                              <h4 className="mb-2.5 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#176C76]">
                                <span className="h-2 w-2 rounded-full bg-[#176C76]" />
                                {sec.title}
                              </h4>
                              <div className="overflow-hidden rounded-lg border border-slate-200">
                                <table className="w-full text-left text-sm">
                                  <tbody className="divide-y divide-slate-200">
                                    {sec.rows.map((r, rIdx) => (
                                      <tr
                                        key={r.key}
                                        className={rIdx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                                      >
                                        <td className="w-5/12 px-4 py-2.5 font-medium text-slate-700">
                                          {r.label}
                                        </td>
                                        <td className="px-4 py-2.5 text-slate-900">
                                          <div className="font-medium">{r.value}</div>
                                          {r.comment && (
                                            <div className="mt-0.5 text-xs text-slate-600">
                                              Notes: {r.comment}
                                            </div>
                                          )}
                                          {r.costInr ? (
                                            <div className="mt-1 inline-flex items-center rounded bg-[#EFF6F7] px-2 py-0.5 text-xs font-semibold text-[#0A2E36]">
                                              {r.costLabel || "Additional Cost"}:{" "}
                                              {formatInr(r.costInr)}
                                            </div>
                                          ) : null}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          ))
                        )}

                        {(sv.advantages || sv.disadvantages) && (
                          <div className="grid gap-4 sm:grid-cols-2 pt-2">
                            {sv.advantages && (
                              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                                <div className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                                  Space Advantages
                                </div>
                                <p className="mt-1.5 text-sm text-emerald-950 whitespace-pre-line">
                                  {sv.advantages}
                                </p>
                              </div>
                            )}
                            {sv.disadvantages && (
                              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4">
                                <div className="text-xs font-bold uppercase tracking-wide text-rose-800">
                                  Space Limitations / Concerns
                                </div>
                                <p className="mt-1.5 text-sm text-rose-950 whitespace-pre-line">
                                  {sv.disadvantages}
                                </p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. PARKING, WASHROOMS & SAFETY SUMMARY */}
            <section>
              <SectionHeading
                id="parking-safety"
                icon={ShieldCheck}
                title="Parking, Washrooms & Facility Readiness"
                subtitle="Consolidated operational capacity across all selected spaces in the venue plan."
              />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-[#EFF6F7]/70 p-5 border-t-4 border-t-[#176C76]">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#176C76]">
                    Car Parking Capacity
                  </div>
                  <div className="mt-2 text-3xl font-bold text-[#0A2E36]">
                    {data.combined.totalParkingCars.toLocaleString("en-IN")}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Combined on-site vehicle capacity
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#EFF6F7]/70 p-5 border-t-4 border-t-[#176C76]">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#176C76]">
                    Washrooms (Men / Women)
                  </div>
                  <div className="mt-2 text-3xl font-bold text-[#0A2E36]">
                    {data.combined.totalMensToilets} / {data.combined.totalWomensToilets}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Total {data.combined.totalMensToilets + data.combined.totalWomensToilets}{" "}
                    permanent units
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#EFF6F7]/70 p-5 border-t-4 border-t-[#176C76]">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#176C76]">
                    Green Rooms
                  </div>
                  <div className="mt-2 text-3xl font-bold text-[#0A2E36]">
                    {data.combined.totalGreenRooms}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Backstage / speaker preparation rooms
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#EFF6F7]/70 p-5 border-t-4 border-t-[#176C76]">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#176C76]">
                    Extra Chairs to Hire
                  </div>
                  <div className="mt-2 text-3xl font-bold text-[#0A2E36]">
                    {data.combined.totalAdditionalChairs.toLocaleString("en-IN")}
                  </div>
                  <div className="mt-1 text-xs text-slate-600">
                    Supplemental loose chairs needed
                  </div>
                </div>
              </div>
            </section>

            {/* 4. COSTS & COMMERCIAL TERMS */}
            <section>
              <SectionHeading
                id="costs-commercial"
                icon={IndianRupee}
                title="Costs & Commercial Summary"
                subtitle="Itemized 3-day net rental, facility add-ons, setup/dismantling, and GST / taxes across selected sub-venues."
              />
              <div className="overflow-hidden rounded-xl border border-slate-200 shadow-sm">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#0A2E36] text-white">
                    <tr>
                      <th className="px-5 py-3.5 font-semibold">Sub-Venue</th>
                      <th className="px-5 py-3.5 font-semibold">Cost Component</th>
                      <th className="px-5 py-3.5 text-right font-semibold">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {selectedCostRows.length === 0 ? (
                      <tr>
                        <td
                          colSpan={3}
                          className="px-5 py-6 text-center text-sm text-slate-500"
                        >
                          No itemized cost figures entered for selected sub-venues yet.
                        </td>
                      </tr>
                    ) : (
                      selectedCostRows.map((row, idx) => (
                        <tr
                          key={`${row.subVenue}-${row.label}-${idx}`}
                          className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                        >
                          <td className="px-5 py-3 font-medium text-[#0A2E36]">{row.subVenue}</td>
                          <td className="px-5 py-3 text-slate-700">{row.label}</td>
                          <td className="px-5 py-3 text-right font-semibold tabular-nums">
                            {formatInr(row.amountInr)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot className="bg-[#EFF6F7] border-t-2 border-[#176C76]">
                    <tr className="border-b border-slate-200 text-xs text-slate-700">
                      <td className="px-5 py-2.5 font-semibold" colSpan={2}>
                        3-Day Net Venue Rental Subtotal
                      </td>
                      <td className="px-5 py-2.5 text-right font-semibold tabular-nums">
                        {formatInr(data.combined.totalQuotedRentalInr)}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200 text-xs text-slate-700">
                      <td className="px-5 py-2.5 font-semibold" colSpan={2}>
                        Additional Setup, Equipment &amp; Facility Requirements
                      </td>
                      <td className="px-5 py-2.5 text-right font-semibold tabular-nums">
                        {formatInr(data.combined.totalAddonCostsInr)}
                      </td>
                    </tr>
                    <tr className="border-b border-slate-200 text-xs text-slate-700">
                      <td className="px-5 py-2.5 font-semibold" colSpan={2}>
                        Taxes (GST), Service Charges &amp; Fees
                      </td>
                      <td className="px-5 py-2.5 text-right font-semibold tabular-nums">
                        {formatInr(data.combined.totalTaxesAndFeesInr)}
                      </td>
                    </tr>
                    <tr className="bg-[#0A2E36] text-white">
                      <td className="px-5 py-4 text-base font-bold" colSpan={2}>
                        GRAND TOTAL ESTIMATED VENUE COST
                      </td>
                      <td className="px-5 py-4 text-right text-lg font-bold tabular-nums text-[#99D6DC]">
                        {formatInr(data.combined.grandTotalInr)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>

            {/* 5. ADVANTAGES & DISADVANTAGES */}
            <section>
              <SectionHeading
                id="pros-cons"
                icon={ThumbsUp}
                title="Major Advantages & Disadvantages"
                subtitle="Consolidated strengths, concerns, and risk factors gathered across venue observations and sub-venue inspections."
              />
              {data.advantages.length === 0 &&
              data.disadvantages.length === 0 &&
              data.risksAndOpportunities.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  No advantages, disadvantages, or risks have been documented yet.
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-6">
                    <div className="mb-4 flex items-center gap-2 text-emerald-800">
                      <ThumbsUp className="h-5 w-5" />
                      <h3 className="text-lg font-bold">
                        Major Advantages ({data.advantages.length})
                      </h3>
                    </div>
                    {data.advantages.length === 0 ? (
                      <p className="text-sm text-slate-500">No advantages recorded yet.</p>
                    ) : (
                      <ol className="space-y-3">
                        {data.advantages.map((item, idx) => (
                          <li key={`adv-${idx}`} className="flex gap-3 text-sm">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                              {idx + 1}
                            </span>
                            <div>
                              <span className="font-semibold text-emerald-950">
                                {item.title}
                              </span>
                              {item.detail && (
                                <p className="mt-0.5 text-slate-700">{item.detail}</p>
                              )}
                              <div className="mt-0.5 text-[11px] font-medium text-emerald-700">
                                {item.source}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-6">
                    <div className="mb-4 flex items-center gap-2 text-rose-800">
                      <ThumbsDown className="h-5 w-5" />
                      <h3 className="text-lg font-bold">
                        Major Disadvantages &amp; Limitations ({data.disadvantages.length})
                      </h3>
                    </div>
                    {data.disadvantages.length === 0 ? (
                      <p className="text-sm text-slate-500">No disadvantages recorded yet.</p>
                    ) : (
                      <ol className="space-y-3">
                        {data.disadvantages.map((item, idx) => (
                          <li key={`dis-${idx}`} className="flex gap-3 text-sm">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rose-700 text-xs font-bold text-white">
                              {idx + 1}
                            </span>
                            <div>
                              <span className="font-semibold text-rose-950">{item.title}</span>
                              {item.detail && (
                                <p className="mt-0.5 text-slate-700">{item.detail}</p>
                              )}
                              <div className="mt-0.5 text-[11px] font-medium text-rose-700">
                                {item.source}
                              </div>
                            </div>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              )}
            </section>

            {/* 6. LINKED NEARBY HOTELS */}
            <section>
              <SectionHeading
                id="nearby-hotels"
                icon={BedDouble}
                title={`Surrounding Hotels Near ${data.venue.title}`}
                subtitle="Accommodation comparison sorted by distance to this venue, including room block availability, offered vs online tariffs, and inspection findings."
              />

              {data.hotels.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  No hotels are linked to this venue yet. Link nearby hotels from the Hotels &amp;
                  Stays page to include them automatically in this report.
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Hotel Summary KPI Strip */}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-xl border border-slate-200 bg-[#EFF6F7] p-4">
                      <div className="text-xs font-semibold text-[#176C76]">Active Hotels</div>
                      <div className="mt-1 text-2xl font-bold text-[#0A2E36]">
                        {data.hotelTotals.activeHotels}
                        <span className="ml-1 text-xs font-normal text-slate-500">
                          / {data.hotelTotals.totalHotels} total
                        </span>
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#EFF6F7] p-4">
                      <div className="text-xs font-semibold text-[#176C76]">
                        Total Blockable Rooms
                      </div>
                      <div className="mt-1 text-2xl font-bold text-[#0A2E36]">
                        {data.hotelTotals.totalBlockableRooms.toLocaleString("en-IN")}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        D: {data.hotelTotals.totalDoubleBlockable} • F:{" "}
                        {data.hotelTotals.totalFamilyBlockable} • Suites:{" "}
                        {data.hotelTotals.totalSuiteBlockable}
                      </div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#EFF6F7] p-4">
                      <div className="text-xs font-semibold text-[#176C76]">
                        Avg. Offered Room Rate
                      </div>
                      <div className="mt-1 text-2xl font-bold text-[#0A2E36]">
                        {data.hotelTotals.avgDoubleOfferedInr
                          ? formatInr(data.hotelTotals.avgDoubleOfferedInr)
                          : "—"}
                      </div>
                      <div className="text-[11px] text-slate-600">Per night (double occ.)</div>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-[#EFF6F7] p-4">
                      <div className="text-xs font-semibold text-[#176C76]">
                        Offered Tariff Range
                      </div>
                      <div className="mt-1 text-lg font-bold text-[#0A2E36]">
                        {data.hotelTotals.minDoubleOfferedInr &&
                        data.hotelTotals.maxDoubleOfferedInr
                          ? `${formatInr(data.hotelTotals.minDoubleOfferedInr)} – ${formatInr(
                              data.hotelTotals.maxDoubleOfferedInr
                            )}`
                          : "—"}
                      </div>
                      <div className="text-[11px] text-slate-600">Lowest to highest offered</div>
                    </div>
                  </div>

                  {/* Interactive Filter Bar */}
                  <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center print:hidden">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        value={hotelQuery}
                        onChange={(e) => setHotelQuery(e.target.value)}
                        placeholder="Filter hotels by name or area..."
                        className="h-9 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-[#176C76] focus:outline-none"
                      />
                    </div>
                    <select
                      value={hotelCatFilter}
                      onChange={(e) => setHotelCatFilter(e.target.value)}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700"
                    >
                      <option value="ALL">All Categories ({data.hotels.length})</option>
                      <option value="FIVE_STAR">5-Star</option>
                      <option value="FOUR_STAR">4-Star</option>
                      <option value="THREE_STAR">3-Star</option>
                      <option value="BUDGET">Standard</option>
                    </select>
                  </div>

                  {/* Comparison Table */}
                  <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-sm">
                    <table className="w-full min-w-[780px] text-left text-sm">
                      <thead className="bg-[#0A2E36] text-white">
                        <tr>
                          <th className="px-4 py-3.5 font-semibold">Hotel</th>
                          <th className="px-4 py-3.5 font-semibold">Category</th>
                          <th className="px-4 py-3.5 font-semibold">Distance / Time</th>
                          <th className="px-4 py-3.5 text-right font-semibold">Blockable</th>
                          <th className="px-4 py-3.5 text-right font-semibold">
                            Room Tariff (Offered)
                          </th>
                          <th className="px-4 py-3.5 font-semibold">Room / HK Rating</th>
                          <th className="px-4 py-3.5 font-semibold">Breakfast &amp; Bus</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredHotels.map((h, idx) => (
                          <tr
                            key={h.id}
                            className={idx % 2 === 1 ? "bg-slate-50/70" : "bg-white"}
                          >
                            <td className="px-4 py-3">
                              <div className="font-semibold text-[#0A2E36]">{h.name}</div>
                              <div className="text-xs text-slate-500">{h.statusLabel}</div>
                            </td>
                            <td className="px-4 py-3 text-slate-700">{h.categoryLabel}</td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-slate-900">
                                {h.distanceToThisVenue.distanceKmLabel}
                              </div>
                              <div className="text-xs text-slate-500">
                                {h.distanceToThisVenue.travelTimeLabel}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              <div className="font-bold text-[#0A2E36]">
                                {h.summary.totalBlockableRooms}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                D:{h.summary.doubleBlockable} F:{h.summary.familyBlockable} S:
                                {h.summary.suiteBlockable}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums">
                              <div className="font-bold text-[#176C76]">
                                {h.summary.doubleOfferedInr > 0
                                  ? formatInr(h.summary.doubleOfferedInr)
                                  : "—"}
                              </div>
                              {h.summary.doubleOnlineInr > 0 && (
                                <div className="text-[11px] text-slate-400 line-through">
                                  {formatInr(h.summary.doubleOnlineInr)}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">
                              <div>Room: {h.summary.roomQuality || "—"}</div>
                              <div>HK: {h.summary.housekeepingQuality || "—"}</div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700">
                              <div>{h.summary.breakfastIncluded || "—"}</div>
                              <div className="text-slate-500">
                                Bus: {h.summary.busParking || "—"}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Detailed Per-Hotel Inspection Profiles */}
                  <div className="grid gap-5 md:grid-cols-2">
                    {filteredHotels.map((h, idx) => {
                      const s = h.summary;
                      const d = h.details;
                      return (
                        <div
                          key={h.id}
                          className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
                        >
                          <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-[#EFF6F7] px-5 py-4">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded bg-[#0A2E36] px-2 py-0.5 text-[11px] font-bold text-white">
                                  #{idx + 1}
                                </span>
                                <span className="rounded bg-[#176C76]/15 px-2 py-0.5 text-[11px] font-semibold text-[#0A2E36]">
                                  {h.categoryLabel}
                                </span>
                                <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                  {h.statusLabel}
                                </span>
                              </div>
                              <h3 className="mt-1.5 text-lg font-bold text-[#0A2E36]">
                                {h.name}
                              </h3>
                              <p className="text-xs text-slate-600">{h.address}</p>
                            </div>
                            <div className="shrink-0 text-right">
                              <div className="text-xs font-semibold text-[#176C76]">
                                {h.distanceToThisVenue.distanceKmLabel}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {h.distanceToThisVenue.travelTimeLabel}
                              </div>
                            </div>
                          </div>

                          <div className="p-5 space-y-3 text-xs text-slate-700">
                            <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-center">
                              <div>
                                <div className="text-[10px] uppercase text-slate-500">
                                  Blockable
                                </div>
                                <div className="text-base font-bold text-[#0A2E36]">
                                  {s.totalBlockableRooms}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] uppercase text-slate-500">
                                  Room Offered
                                </div>
                                <div className="text-base font-bold text-[#176C76]">
                                  {s.doubleOfferedInr > 0
                                    ? formatInr(s.doubleOfferedInr)
                                    : "—"}
                                </div>
                              </div>
                              <div>
                                <div className="text-[10px] uppercase text-slate-500">
                                  Free Rooms
                                </div>
                                <div className="text-base font-bold text-[#0A2E36]">
                                  {s.complimentaryRooms}
                                </div>
                              </div>
                            </div>

                            <div className="space-y-1.5">
                              <div>
                                <span className="font-semibold text-[#0A2E36]">Transport:</span>{" "}
                                {h.distanceToThisVenue.transportMode}
                                {h.distanceToThisVenue.comment
                                  ? ` (${h.distanceToThisVenue.comment})`
                                  : ""}
                              </div>
                              <div>
                                <span className="font-semibold text-[#0A2E36]">
                                  Inventory &amp; Tariffs:
                                </span>{" "}
                                Single {s.singleBlockable} (
                                {s.singleOfferedInr > 0
                                  ? `${formatInr(s.singleOfferedInr)}${s.singleGstPercent ? ` + ${s.singleGstPercent}% GST` : ""}`
                                  : "—"}
                                ), Double {s.doubleBlockable} (
                                {s.doubleOfferedInr > 0
                                  ? `${formatInr(s.doubleOfferedInr)}${s.doubleGstPercent ? ` + ${s.doubleGstPercent}% GST` : ""}`
                                  : "—"}
                                ), Family {s.familyBlockable} (
                                {s.familyOfferedInr > 0
                                  ? `${formatInr(s.familyOfferedInr)}${s.familyGstPercent ? ` + ${s.familyGstPercent}% GST` : ""}`
                                  : "—"}
                                ), Suites {s.suiteBlockable} (
                                {s.suiteOfferedInr > 0
                                  ? `${formatInr(s.suiteOfferedInr)}${s.suiteGstPercent ? ` + ${s.suiteGstPercent}% GST` : ""}`
                                  : "—"}
                                )
                              </div>
                              <div>
                                <span className="font-semibold text-[#0A2E36]">
                                  Occupancy &amp; Extra Beds:
                                </span>{" "}
                                Max Guests: {d.maxGuestsPerRoom || "—"} • Extra Beds:{" "}
                                {d.extraBedsAvailable || "—"}
                                {d.extraBedChargeInr ? ` (₹${d.extraBedChargeInr}/night)` : ""} •
                                Connecting: {d.connectingRoomsAvailable || "—"}
                                {d.connectingRoomPairsCount
                                  ? ` (${d.connectingRoomPairsCount} pairs)`
                                  : ""}
                              </div>
                              <div>
                                <span className="font-semibold text-[#0A2E36]">
                                  Check-in / Check-out:
                                </span>{" "}
                                {d.checkInTime || "—"} / {d.checkOutTime || "—"}
                              </div>
                              <div>
                                <span className="font-semibold text-[#0A2E36]">
                                  Ratings &amp; Facilities:
                                </span>{" "}
                                Room: {s.roomQuality || "—"} • Toilet: {s.toiletQuality || "—"} •
                                HK: {s.housekeepingQuality || "—"} • Welcome Desk:{" "}
                                {s.welcomeDesk || "—"} • Lobby Mtg: {d.meetingRoomsLobby || "—"}
                              </div>
                              <div>
                                <span className="font-semibold text-[#0A2E36]">
                                  Commercial &amp; Room Block Terms:
                                </span>{" "}
                                7-Night Flat Block: {d.flatRoomBlock7Nights || "—"} • 1:20 Comp:{" "}
                                {d.complimentaryRatio1to20 || "—"} • 10% Comm:{" "}
                                {d.commission10PercentOffer || "—"} • Planner Pts:{" "}
                                {d.meetingPlannerPoints || "—"} • 8–12m Online Link:{" "}
                                {d.advanceOnlineBooking8to12Months || "—"} • Stay Dates:{" "}
                                {s.availableStayLabel}
                                {d.dateWindowPreferences ? ` • Ranked Dates: ${d.dateWindowPreferences}` : ""}
                              </div>
                              {(h.contactPerson || h.contactPhone || h.contactEmail) && (
                                <div>
                                  <span className="font-semibold text-[#0A2E36]">Contact:</span>{" "}
                                  {[h.contactPerson, h.contactPhone, h.contactEmail]
                                    .filter(Boolean)
                                    .join(" • ")}
                                </div>
                              )}
                              {h.notes && (
                                <div className="rounded-md bg-amber-50/70 p-2 text-slate-700 border border-amber-200/70">
                                  <span className="font-semibold text-amber-900">Notes:</span>{" "}
                                  {h.notes}
                                </div>
                              )}
                            </div>

                            {h.photos.length > 0 && (
                              <div className="flex gap-2 overflow-x-auto pt-2">
                                {h.photos.slice(0, 4).map((photo) => {
                                  const globalIdx = allPhotos.findIndex((p) => p.id === photo.id);
                                  return (
                                    <button
                                      key={photo.id}
                                      type="button"
                                      onClick={() =>
                                        setLightboxIndex(globalIdx >= 0 ? globalIdx : 0)
                                      }
                                      className="h-16 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-200 hover:opacity-90"
                                    >
                                      {/* eslint-disable-next-line @next/next/no-img-element */}
                                      <img
                                        src={photo.inlineUrl}
                                        alt={photo.fileName}
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>

            {/* 7. EVIDENCE & MEDIA GALLERY */}
            {(allPhotos.length > 0 || allDocuments.length > 0) && (
              <section>
                <SectionHeading
                  id="evidence-media"
                  icon={Camera}
                  title="Evidence, Photos & Documents"
                  subtitle="Field inspection photographs (click any image to zoom) and uploaded venue/hotel documents & floorplans."
                />

                {allPhotos.length > 0 && (
                  <div className="mb-8">
                    <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#0A2E36]">
                      Inspection Photo Gallery ({allPhotos.length})
                    </h3>
                    <div className="grid gap-4 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
                      {allPhotos.map((photo, idx) => (
                        <button
                          key={photo.id}
                          type="button"
                          onClick={() => setLightboxIndex(idx)}
                          className="group overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-sm hover:shadow-md transition-shadow"
                        >
                          <div className="aspect-[4/3] overflow-hidden bg-slate-100">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={photo.inlineUrl}
                              alt={photo.fileName}
                              loading="lazy"
                              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                          <div className="p-2.5">
                            <div className="truncate text-xs font-semibold text-[#0A2E36]">
                              {photo.fileName}
                            </div>
                            <div className="truncate text-[11px] text-slate-500">
                              {photo.entityLabel} • {formatBytes(photo.sizeBytes)}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {allDocuments.length > 0 && (
                  <div>
                    <h3 className="mb-3 text-sm font-bold uppercase tracking-wide text-[#0A2E36]">
                      Floorplans, Brochures &amp; Supporting Documents ({allDocuments.length})
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {allDocuments.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-semibold text-[#0A2E36]">
                              {doc.fileName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {doc.entityLabel} • {formatBytes(doc.sizeBytes)} •{" "}
                              {doc.uploadedByName}
                            </div>
                          </div>
                          <a
                            href={doc.downloadUrl}
                            className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#176C76] px-3 text-xs font-medium text-white hover:bg-[#0A2E36]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Executive Footer */}
          <footer className="border-t border-slate-200 bg-[#0A2E36] py-8 text-center text-xs text-slate-300">
            <div className="mx-auto max-w-6xl px-5">
              <div className="font-semibold text-white">
                Project Kochi — Executive Venue &amp; Surrounding Hotels Dossier
              </div>
              <div className="mt-1 text-slate-400">
                {data.venue.referenceNo} • {data.venue.title} • Generated{" "}
                {formatDateTimeIST(data.generatedAtIso)} • Confidential Internal Report
              </div>
            </div>
          </footer>
        </main>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {lightboxIndex !== null && allPhotos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 print:hidden"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close photo preview"
            className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
          >
            <X className="h-6 w-6" />
          </button>

          {allPhotos.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + allPhotos.length) % allPhotos.length);
                }}
                aria-label="Previous photo"
                className="absolute left-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % allPhotos.length);
                }}
                aria-label="Next photo"
                className="absolute right-4 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}

          <div
            className="max-h-[90vh] max-w-5xl text-center"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={allPhotos[lightboxIndex].inlineUrl}
              alt={allPhotos[lightboxIndex].fileName}
              className="mx-auto max-h-[78vh] rounded-lg object-contain shadow-2xl"
            />
            <div className="mt-3 text-sm font-medium text-white">
              {allPhotos[lightboxIndex].fileName}
            </div>
            <div className="text-xs text-slate-300">
              {allPhotos[lightboxIndex].entityLabel} • Photo {lightboxIndex + 1} of{" "}
              {allPhotos.length} •{" "}
              <a
                href={allPhotos[lightboxIndex].downloadUrl}
                className="underline text-[#99D6DC]"
              >
                Download Original
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
