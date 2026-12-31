import React from "react";
import ExcelJS from "exceljs";
import {
  Document as PdfDocument,
  Page as PdfPage,
  renderToBuffer,
  StyleSheet,
  Text as PdfText,
  View as PdfView,
} from "@react-pdf/renderer";
import {
  AlignmentType,
  BorderStyle,
  Document as DocxDocument,
  Footer,
  Header,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { VenueHotelsReportData } from "@/modules/reports/venue-hotels-data";
import { formatDateTimeIST } from "@/lib/utils";

export type { VenueHotelsReportData };

// ============================================================================
// SHARED EXECUTIVE THEME (ADLUX DARK-TEAL BENCHMARK)
// ============================================================================

const THEME = {
  darkTeal: "#0A2E36",
  darkTealHex: "0A2E36",
  accentTeal: "#176C76",
  accentTealHex: "176C76",
  lightTealBg: "#EFF6F7",
  lightTealBgHex: "EFF6F7",
  zebraBg: "#F8FAFC",
  zebraBgHex: "F8FAFC",
  border: "#CBD5E1",
  borderHex: "CBD5E1",
  textDark: "#0F172A",
  textDarkHex: "0F172A",
  textMuted: "#475569",
  textMutedHex: "475569",
  advBg: "#ECFDF5",
  advBgHex: "ECFDF5",
  advText: "#065F46",
  advTextHex: "065F46",
  disBg: "#FFF1F2",
  disBgHex: "FFF1F2",
  disText: "#9F1239",
  disTextHex: "9F1239",
  white: "#FFFFFF",
  whiteHex: "FFFFFF",
} as const;

function pdfSafe(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "-";
  const str = String(raw)
    .replace(/₹/g, "Rs. ")
    .replace(/×/g, "x")
    .replace(/[—–]/g, "-")
    .replace(/→/g, "->")
    .replace(/≈/g, "~")
    .replace(/•/g, "|")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF\r\n]/g, "");
  return str.trim() || "-";
}

function pdfInr(amount: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.round(amount || 0)
  )}`;
}

function docxInr(amount: number): string {
  return `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.round(amount || 0)
  )}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ============================================================================
// 1. EXECUTIVE EXCEL EXPORT (.xlsx) — 5 STYLED SHEETS
// ============================================================================

function styleExcelBanner(ws: ExcelJS.Worksheet, title: string, colSpan: number) {
  const row = ws.addRow([title]);
  ws.mergeCells(row.number, 1, row.number, colSpan);
  row.height = 28;
  const cell = row.getCell(1);
  cell.font = { name: "Calibri", bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.darkTealHex}` } };
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
}

function styleExcelSubBanner(ws: ExcelJS.Worksheet, title: string, colSpan: number) {
  const row = ws.addRow([title]);
  ws.mergeCells(row.number, 1, row.number, colSpan);
  row.height = 22;
  const cell = row.getCell(1);
  cell.font = { name: "Calibri", bold: true, size: 11, color: { argb: `FF${THEME.darkTealHex}` } };
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.lightTealBgHex}` } };
  cell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  cell.border = {
    bottom: { style: "thin", color: { argb: `FF${THEME.accentTealHex}` } },
  };
}

function styleExcelTableHeader(row: ExcelJS.Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { name: "Calibri", bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.accentTealHex}` } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: `FF${THEME.darkTealHex}` } },
      bottom: { style: "thin", color: { argb: `FF${THEME.darkTealHex}` } },
      left: { style: "thin", color: { argb: "FFD9E8EA" } },
      right: { style: "thin", color: { argb: "FFD9E8EA" } },
    };
  });
}

function styleExcelDataRow(row: ExcelJS.Row, zebra: boolean, bold = false) {
  row.eachCell((cell) => {
    cell.font = {
      name: "Calibri",
      bold,
      size: 10,
      color: { argb: `FF${THEME.textDarkHex}` },
    };
    if (zebra) {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.zebraBgHex}` } };
    }
    cell.alignment = { vertical: "top", wrapText: true };
    cell.border = {
      bottom: { style: "thin", color: { argb: `FF${THEME.borderHex}` } },
    };
  });
}

export async function renderVenueHotelsReportXlsx(
  data: VenueHotelsReportData
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = data.preparedBy;
  wb.created = new Date();

  // ---- Sheet 1: Executive Summary ----
  const wsExec = wb.addWorksheet("Executive Summary", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  styleExcelBanner(
    wsExec,
    `PROJECT KOCHI — EXECUTIVE VENUE & SURROUNDING HOTELS REPORT (${data.venue.referenceNo})`,
    11
  );

  const metaRows: Array<[string, string, string, string]> = [
    ["Venue Name", `${data.venue.referenceNo} — ${data.venue.title}`, "Status", data.venue.status.replace(/_/g, " ")],
    ["Location / Address", `${data.venue.locationName}, ${data.venue.address}, ${data.venue.city}`, "Venue Type", data.venue.venueType],
    ["Contact Person", data.venue.visitDetails.contactPersonName || "—", "Decision-Maker", data.venue.visitDetails.decisionMakerStatus || "—"],
    ["Available Event Dates", data.venue.availableDatesLabel, "Airport Distance", data.venue.distanceFromAirportKm ? `${data.venue.distanceFromAirportKm} km` : "—"],
    ["Team Responsiveness", data.venue.visitDetails.teamResponsiveness || "—", "Prepared By", `${data.preparedBy} • ${formatDateTimeIST(data.generatedAtIso)}`],
  ];
  for (let i = 0; i < metaRows.length; i++) {
    const r = wsExec.addRow(metaRows[i]);
    styleExcelDataRow(r, i % 2 === 1);
    r.getCell(1).font = { name: "Calibri", bold: true, size: 10, color: { argb: `FF${THEME.accentTealHex}` } };
    r.getCell(3).font = { name: "Calibri", bold: true, size: 10, color: { argb: `FF${THEME.accentTealHex}` } };
  }
  wsExec.addRow([]);

  styleExcelSubBanner(wsExec, "COMBINED SELECTED SUB-VENUES & NEARBY HOTELS KPI SUMMARY", 11);
  const kpiRows: Array<[string, string | number, string, string | number]> = [
    ["Selected Sub-Venues", data.combined.selectedNames.join(", ") || "None", "Linked Nearby Hotels", `${data.hotelTotals.activeHotels} active (${data.hotelTotals.totalHotels} total)`],
    ["Combined Seating Capacity", data.combined.totalSeatingCapacity, "Total Blockable Hotel Rooms", data.hotelTotals.totalBlockableRooms],
    ["80% Planning Capacity", data.combined.planningCapacity80, "Double / Family / Suites Blockable", `${data.hotelTotals.totalDoubleBlockable} / ${data.hotelTotals.totalFamilyBlockable} / ${data.hotelTotals.totalSuiteBlockable}`],
    ["Combined Usable Area (sq. ft.)", data.combined.totalUsableAreaSqFt, "Avg. Offered Room Tariff (INR)", data.hotelTotals.avgDoubleOfferedInr ?? "—"],
    ["Combined Car Parking", data.combined.totalParkingCars, "Additional Chairs to Hire", data.combined.totalAdditionalChairs],
    ["Washrooms (M / W) & Green Rooms", `${data.combined.totalMensToilets} M / ${data.combined.totalWomensToilets} W • ${data.combined.totalGreenRooms} Green Rooms`, "3-Day Net Venue Rental (INR)", data.combined.totalQuotedRentalInr],
    ["Add-on Setup & Taxes (INR)", data.combined.totalAdditionalCostInr, "GRAND TOTAL VENUE ESTIMATE (INR)", data.combined.grandTotalInr],
  ];
  for (let i = 0; i < kpiRows.length; i++) {
    const r = wsExec.addRow(kpiRows[i]);
    const isLast = i === kpiRows.length - 1;
    styleExcelDataRow(r, i % 2 === 1, isLast);
    r.getCell(1).font = { name: "Calibri", bold: true, size: 10, color: { argb: `FF${THEME.darkTealHex}` } };
    r.getCell(3).font = { name: "Calibri", bold: true, size: 10, color: { argb: `FF${THEME.darkTealHex}` } };
    if (typeof r.getCell(2).value === "number") r.getCell(2).numFmt = "#,##0";
    if (typeof r.getCell(4).value === "number") {
      r.getCell(4).numFmt = i >= 3 ? '"₹"#,##0' : "#,##0";
    }
    if (isLast) {
      r.getCell(2).numFmt = '"₹"#,##0';
      r.getCell(4).fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.lightTealBgHex}` } };
    }
  }
  wsExec.addRow([]);

  styleExcelSubBanner(wsExec, "PROPOSED SPACES / SUB-VENUES OVERVIEW", 11);
  const subHdr = wsExec.addRow([
    "Sub-Venue Name",
    "Type",
    "In Event Plan",
    "Area (sq. ft.)",
    "Seating (pax)",
    "Parking (cars)",
    "Toilets (M/W)",
    "3-Day Rental (₹)",
    "Add-ons & Taxes (₹)",
    "Total Estimate (₹)",
    "Key Advantages / Disadvantages",
  ]);
  styleExcelTableHeader(subHdr);

  data.subVenues.forEach((sv, idx) => {
    const notes = [
      sv.advantages ? `Pros: ${sv.advantages}` : "",
      sv.disadvantages ? `Cons: ${sv.disadvantages}` : "",
    ]
      .filter(Boolean)
      .join(" | ");
    const r = wsExec.addRow([
      sv.name,
      sv.subVenueTypeLabel,
      sv.isSelectedForEvent ? "YES" : "NO",
      sv.totals.usableAreaSqFt,
      sv.totals.seatingCapacity,
      sv.totals.parkingCars,
      `${sv.totals.mensToilets} / ${sv.totals.womensToilets}`,
      sv.totals.quotedRentalInr,
      sv.totals.additionalCostInr,
      sv.totals.totalEstimatedCostInr,
      notes || "—",
    ]);
    styleExcelDataRow(r, idx % 2 === 1);
    r.getCell(4).numFmt = "#,##0";
    r.getCell(5).numFmt = "#,##0";
    r.getCell(6).numFmt = "#,##0";
    r.getCell(8).numFmt = '"₹"#,##0';
    r.getCell(9).numFmt = '"₹"#,##0';
    r.getCell(10).numFmt = '"₹"#,##0';
    r.getCell(10).font = { name: "Calibri", bold: true, size: 10, color: { argb: `FF${THEME.darkTealHex}` } };
  });

  const totalSubRow = wsExec.addRow([
    `COMBINED SELECTED TOTAL (${data.combined.selectedCount}/${data.combined.totalCount})`,
    "",
    "SELECTED",
    data.combined.totalUsableAreaSqFt,
    data.combined.totalSeatingCapacity,
    data.combined.totalParkingCars,
    `${data.combined.totalMensToilets} / ${data.combined.totalWomensToilets}`,
    data.combined.totalQuotedRentalInr,
    data.combined.totalAdditionalCostInr,
    data.combined.grandTotalInr,
    "",
  ]);
  styleExcelDataRow(totalSubRow, false, true);
  totalSubRow.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.lightTealBgHex}` } };
  });
  totalSubRow.getCell(4).numFmt = "#,##0";
  totalSubRow.getCell(5).numFmt = "#,##0";
  totalSubRow.getCell(6).numFmt = "#,##0";
  totalSubRow.getCell(8).numFmt = '"₹"#,##0';
  totalSubRow.getCell(9).numFmt = '"₹"#,##0';
  totalSubRow.getCell(10).numFmt = '"₹"#,##0';

  if (data.advantages.length > 0 || data.disadvantages.length > 0) {
    wsExec.addRow([]);
    styleExcelSubBanner(wsExec, "MAJOR ADVANTAGES & DISADVANTAGES", 11);
    const adHdr = wsExec.addRow(["Category", "Source", "Point / Title", "Details"]);
    styleExcelTableHeader(adHdr);
    let adIdx = 0;
    for (const item of data.advantages) {
      const r = wsExec.addRow(["ADVANTAGE", item.source, item.title, item.detail || ""]);
      styleExcelDataRow(r, adIdx++ % 2 === 1);
      r.getCell(1).font = { name: "Calibri", bold: true, color: { argb: `FF${THEME.advTextHex}` } };
    }
    for (const item of data.disadvantages) {
      const r = wsExec.addRow(["DISADVANTAGE", item.source, item.title, item.detail || ""]);
      styleExcelDataRow(r, adIdx++ % 2 === 1);
      r.getCell(1).font = { name: "Calibri", bold: true, color: { argb: `FF${THEME.disTextHex}` } };
    }
  }

  wsExec.columns = [
    { width: 28 },
    { width: 26 },
    { width: 16 },
    { width: 16 },
    { width: 15 },
    { width: 15 },
    { width: 15 },
    { width: 18 },
    { width: 18 },
    { width: 19 },
    { width: 38 },
  ];

  // ---- Sheet 2: Sub-Venue Detailed Specifications ----
  const wsDetails = wb.addWorksheet("Sub-Venue Details", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleExcelBanner(wsDetails, `DETAILED INSPECTION CHECKLIST — ${data.venue.title.toUpperCase()}`, 6);
  const detHdr = wsDetails.addRow([
    "Sub-Venue",
    "In Plan",
    "Section",
    "Inspection Question / Attribute",
    "Recorded Response",
    "Comments & Paired Cost (₹)",
  ]);
  styleExcelTableHeader(detHdr);
  let detIdx = 0;
  for (const sv of data.subVenues) {
    for (const sec of sv.sections) {
      for (const row of sec.rows) {
        const extra = [
          row.comment || "",
          row.costInr ? `${row.costLabel || "Cost"}: ${docxInr(row.costInr)}` : "",
        ]
          .filter(Boolean)
          .join(" | ");
        const r = wsDetails.addRow([
          sv.name,
          sv.isSelectedForEvent ? "YES" : "NO",
          sec.title,
          row.label,
          row.value,
          extra || "—",
        ]);
        styleExcelDataRow(r, detIdx++ % 2 === 1);
      }
    }
  }
  wsDetails.columns = [
    { width: 24 },
    { width: 10 },
    { width: 28 },
    { width: 42 },
    { width: 30 },
    { width: 36 },
  ];

  // ---- Sheet 3: Sub-Venue Cost Breakdown ----
  const wsCosts = wb.addWorksheet("Cost Breakdown", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleExcelBanner(wsCosts, `ITEMIZED VENUE COST BREAKDOWN (INR) — ${data.venue.title.toUpperCase()}`, 4);
  const costHdr = wsCosts.addRow(["Sub-Venue", "Included in Plan", "Cost Item", "Amount (₹)"]);
  styleExcelTableHeader(costHdr);
  let cIdx = 0;
  for (const sv of data.subVenues) {
    for (const item of sv.totals.costBreakdown) {
      const r = wsCosts.addRow([
        sv.name,
        sv.isSelectedForEvent ? "YES" : "NO",
        item.label,
        item.amountInr,
      ]);
      styleExcelDataRow(r, cIdx++ % 2 === 1);
      r.getCell(4).numFmt = '"₹"#,##0';
    }
  }
  const gtCostRow = wsCosts.addRow([
    "GRAND TOTAL (SELECTED SUB-VENUES)",
    "YES",
    "Total Rental + Add-ons + Taxes",
    data.combined.grandTotalInr,
  ]);
  styleExcelDataRow(gtCostRow, false, true);
  gtCostRow.eachCell((c) => {
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${THEME.lightTealBgHex}` } };
  });
  gtCostRow.getCell(4).numFmt = '"₹"#,##0';
  wsCosts.columns = [{ width: 26 }, { width: 16 }, { width: 42 }, { width: 20 }];

  // ---- Sheet 4: Linked Nearby Hotels Comparison ----
  const wsHotels = wb.addWorksheet("Nearby Hotels", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleExcelBanner(wsHotels, `SURROUNDING HOTELS INSPECTED AROUND ${data.venue.title.toUpperCase()}`, 41);
  const hotelHdr = wsHotels.addRow([
    "Hotel Name",
    "Category",
    "Status",
    "Distance to Venue",
    "Travel Time",
    "Transport Mode",
    "Total Rooms",
    "Total Blockable",
    "Single Blockable",
    "Single Offered (₹)",
    "Single GST %",
    "Double Blockable",
    "Double Online (₹)",
    "Double Offered (₹)",
    "Double GST %",
    "Family Blockable",
    "Family Offered (₹)",
    "Family GST %",
    "Suites Blockable",
    "Suite Offered (₹)",
    "Suite GST %",
    "Max Guests / Room",
    "Extra Bed & Charge",
    "Connecting Rooms",
    "Room Quality",
    "Toilet Quality",
    "Housekeeping",
    "Breakfast",
    "Bus Parking",
    "Welcome Desk",
    "Lobby Meeting Rooms",
    "7-Night Flat Block",
    "1:20 Comp Ratio",
    "10% Commission Offer",
    "Meeting Planner Pts",
    "8–12 Mo Online Booking",
    "Free Rooms",
    "Commission",
    "Available Stay Dates",
    "Contact & Address",
    "Notes",
  ]);
  styleExcelTableHeader(hotelHdr);

  data.hotels.forEach((h, idx) => {
    const s = h.summary;
    const d = h.details;
    const extraBedText =
      d.extraBedsAvailable === "Yes"
        ? `Yes${d.extraBedChargeInr ? ` (₹${d.extraBedChargeInr}/night)` : ""}`
        : d.extraBedsAvailable || "—";
    const connText =
      d.connectingRoomsAvailable === "Yes"
        ? `Yes${d.connectingRoomPairsCount ? ` (${d.connectingRoomPairsCount} pairs)` : ""}`
        : d.connectingRoomsAvailable || "—";
    const contactBlock = [
      h.contactPerson,
      h.contactPhone,
      h.contactEmail,
      h.address,
    ]
      .filter(Boolean)
      .join(" | ");

    const r = wsHotels.addRow([
      h.name,
      h.categoryLabel,
      h.statusLabel,
      h.distanceToThisVenue.distanceKmLabel,
      h.distanceToThisVenue.travelTimeLabel,
      h.distanceToThisVenue.transportMode,
      s.totalRoomsAvailable || "—",
      s.totalBlockableRooms,
      s.singleBlockable,
      s.singleOfferedInr || "",
      s.singleGstPercent ? `${s.singleGstPercent}%` : "—",
      s.doubleBlockable,
      s.doubleOnlineInr || "",
      s.doubleOfferedInr || "",
      s.doubleGstPercent ? `${s.doubleGstPercent}%` : "—",
      s.familyBlockable,
      s.familyOfferedInr || "",
      s.familyGstPercent ? `${s.familyGstPercent}%` : "—",
      s.suiteBlockable,
      s.suiteOfferedInr || "",
      s.suiteGstPercent ? `${s.suiteGstPercent}%` : "—",
      d.maxGuestsPerRoom || "—",
      extraBedText,
      connText,
      s.roomQuality || "—",
      s.toiletQuality || "—",
      s.housekeepingQuality || "—",
      s.breakfastIncluded || "—",
      s.busParking || "—",
      s.welcomeDesk || "—",
      d.meetingRoomsLobby || "—",
      d.flatRoomBlock7Nights || "—",
      d.complimentaryRatio1to20 || "—",
      d.commission10PercentOffer || "—",
      d.meetingPlannerPoints || "—",
      d.advanceOnlineBooking8to12Months || "—",
      s.complimentaryRooms,
      s.commissionRate || "—",
      s.availableStayLabel,
      contactBlock || "—",
      h.notes || "—",
    ]);
    styleExcelDataRow(r, idx % 2 === 1);
    for (const colIdx of [10, 13, 14, 17, 20]) {
      if (typeof r.getCell(colIdx).value === "number") {
        r.getCell(colIdx).numFmt = '"₹"#,##0';
      }
    }
  });
  wsHotels.columns.forEach((col, i) => {
    col.width = i === 0 ? 26 : i === 39 || i === 40 ? 38 : i === 5 || i === 38 ? 24 : 16;
  });

  // ---- Sheet 5: Evidence & Media Index ----
  const wsMedia = wb.addWorksheet("Evidence & Media", {
    views: [{ state: "frozen", ySplit: 2 }],
  });
  styleExcelBanner(wsMedia, `UPLOADED PHOTOS & DOCUMENTS INDEX — ${data.venue.title.toUpperCase()}`, 6);
  const mediaHdr = wsMedia.addRow([
    "Entity",
    "Category",
    "File Name",
    "MIME Type",
    "Size",
    "Uploaded By & Date",
  ]);
  styleExcelTableHeader(mediaHdr);
  const allMedia = [
    ...data.venuePhotos.map((m) => ({ entity: data.venue.title, cat: "Venue Photo", m })),
    ...data.venueDocuments.map((m) => ({ entity: data.venue.title, cat: "Venue Document", m })),
    ...data.hotels.flatMap((h) => [
      ...h.photos.map((m) => ({ entity: h.name, cat: "Hotel Photo", m })),
      ...h.documents.map((m) => ({ entity: h.name, cat: "Hotel Document", m })),
    ]),
  ];
  allMedia.forEach((row, idx) => {
    const r = wsMedia.addRow([
      row.entity,
      row.cat,
      row.m.fileName,
      row.m.mimeType,
      formatBytes(row.m.sizeBytes),
      `${row.m.uploadedByName} (${formatDateTimeIST(row.m.createdAt)})`,
    ]);
    styleExcelDataRow(r, idx % 2 === 1);
  });
  wsMedia.columns = [
    { width: 26 },
    { width: 16 },
    { width: 34 },
    { width: 22 },
    { width: 12 },
    { width: 32 },
  ];

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

// ============================================================================
// 2. EXECUTIVE WORD EXPORT (.docx) — ADLUX DARK-TEAL BENCHMARK
// ============================================================================

const DOCX_BORDER = {
  top: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
  left: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
  right: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
};

function docxSectionHeading(numberLabel: string, title: string): Paragraph {
  return new Paragraph({
    spacing: { before: 300, after: 120 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: THEME.accentTealHex } },
    keepNext: true,
    children: [
      new TextRun({
        text: `${numberLabel}  `,
        bold: true,
        size: 24,
        color: THEME.accentTealHex,
        font: "Calibri",
      }),
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: 24,
        color: THEME.darkTealHex,
        font: "Calibri",
      }),
    ],
  });
}

function docxSubHeading(title: string, subtitle?: string): Paragraph {
  return new Paragraph({
    spacing: { before: 200, after: 80 },
    keepNext: true,
    shading: { fill: THEME.lightTealBgHex, type: ShadingType.CLEAR },
    border: {
      left: { style: BorderStyle.SINGLE, size: 18, color: THEME.accentTealHex },
    },
    indent: { left: 80 },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: 21,
        color: THEME.darkTealHex,
        font: "Calibri",
      }),
      ...(subtitle
        ? [
            new TextRun({
              text: `   •   ${subtitle}`,
              size: 18,
              color: THEME.textMutedHex,
              font: "Calibri",
            }),
          ]
        : []),
    ],
  });
}

function docxHeaderCell(text: string, widthPct?: number, alignRight = false): TableCell {
  return new TableCell({
    width: widthPct ? { size: widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: { fill: THEME.darkTealHex, type: ShadingType.CLEAR },
    margins: { top: 90, bottom: 90, left: 110, right: 110 },
    borders: DOCX_BORDER,
    children: [
      new Paragraph({
        alignment: alignRight ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [
          new TextRun({
            text,
            bold: true,
            size: 18,
            color: THEME.whiteHex,
            font: "Calibri",
          }),
        ],
      }),
    ],
  });
}

function docxBodyCell(
  text: string,
  opts: {
    widthPct?: number;
    bold?: boolean;
    zebra?: boolean;
    highlightFill?: string;
    color?: string;
    alignRight?: boolean;
  } = {}
): TableCell {
  const fill = opts.highlightFill ?? (opts.zebra ? THEME.zebraBgHex : THEME.whiteHex);
  const lines = (text || "—").split(/\r?\n/);
  return new TableCell({
    width: opts.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: { fill, type: ShadingType.CLEAR },
    margins: { top: 75, bottom: 75, left: 110, right: 110 },
    borders: DOCX_BORDER,
    children: lines.map(
      (line) =>
        new Paragraph({
          alignment: opts.alignRight ? AlignmentType.RIGHT : AlignmentType.LEFT,
          spacing: { before: 15, after: 15 },
          children: [
            new TextRun({
              text: line || " ",
              bold: opts.bold,
              size: 18,
              color: opts.color ?? THEME.textDarkHex,
              font: "Calibri",
            }),
          ],
        })
    ),
  });
}

export async function renderVenueHotelsReportDocx(
  data: VenueHotelsReportData
): Promise<Buffer> {
  const children: (Paragraph | Table)[] = [];

  // ---- Hero Cover Banner ----
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            new TableCell({
              width: { size: 100, type: WidthType.PERCENTAGE },
              shading: { fill: THEME.darkTealHex, type: ShadingType.CLEAR },
              margins: { top: 240, bottom: 240, left: 260, right: 260 },
              borders: {
                top: { style: BorderStyle.NONE, size: 0, color: THEME.darkTealHex },
                bottom: { style: BorderStyle.SINGLE, size: 24, color: THEME.accentTealHex },
                left: { style: BorderStyle.NONE, size: 0, color: THEME.darkTealHex },
                right: { style: BorderStyle.NONE, size: 0, color: THEME.darkTealHex },
              },
              children: [
                new Paragraph({
                  spacing: { after: 60 },
                  children: [
                    new TextRun({
                      text: `PROJECT KOCHI  |  EXECUTIVE VENUE & SURROUNDING HOTELS REPORT  |  ${data.venue.referenceNo}`,
                      bold: true,
                      size: 17,
                      color: "99D6DC",
                      font: "Calibri",
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { after: 80 },
                  children: [
                    new TextRun({
                      text: data.venue.title,
                      bold: true,
                      size: 38,
                      color: THEME.whiteHex,
                      font: "Calibri",
                    }),
                  ],
                }),
                new Paragraph({
                  spacing: { after: 100 },
                  children: [
                    new TextRun({
                      text: `${data.venue.locationName} • ${data.venue.address}, ${data.venue.city}${data.venue.state ? `, ${data.venue.state}` : ""}`,
                      size: 20,
                      color: "E2F1F3",
                      font: "Calibri",
                    }),
                  ],
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `Status: ${data.venue.status.replace(/_/g, " ")}   •   Prepared by: ${data.preparedBy}   •   Generated: ${formatDateTimeIST(data.generatedAtIso)}`,
                      size: 17,
                      color: "CBD5E1",
                      font: "Calibri",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    })
  );

  children.push(new Paragraph({ spacing: { before: 140, after: 40 } }));

  // ---- Executive KPI Strip (4 Cards) ----
  const kpiCard = (label: string, value: string, sub: string) =>
    new TableCell({
      width: { size: 25, type: WidthType.PERCENTAGE },
      shading: { fill: THEME.lightTealBgHex, type: ShadingType.CLEAR },
      margins: { top: 110, bottom: 110, left: 120, right: 120 },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 14, color: THEME.accentTealHex },
        bottom: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
        left: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
        right: { style: BorderStyle.SINGLE, size: 4, color: THEME.borderHex },
      },
      children: [
        new Paragraph({
          spacing: { after: 30 },
          children: [
            new TextRun({ text: label.toUpperCase(), bold: true, size: 15, color: THEME.accentTealHex, font: "Calibri" }),
          ],
        }),
        new Paragraph({
          spacing: { after: 30 },
          children: [
            new TextRun({ text: value, bold: true, size: 24, color: THEME.darkTealHex, font: "Calibri" }),
          ],
        }),
        new Paragraph({
          children: [
            new TextRun({ text: sub, size: 15, color: THEME.textMutedHex, font: "Calibri" }),
          ],
        }),
      ],
    });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            kpiCard(
              "Grand Total Estimate",
              docxInr(data.combined.grandTotalInr),
              `Rent ${docxInr(data.combined.totalQuotedRentalInr)} + Add-ons/Tax`
            ),
            kpiCard(
              "Combined Seating",
              `${data.combined.totalSeatingCapacity.toLocaleString("en-IN")} pax`,
              `80% Plan: ${data.combined.planningCapacity80.toLocaleString("en-IN")} • ${data.combined.totalUsableAreaSqFt.toLocaleString("en-IN")} sq.ft.`
            ),
            kpiCard(
              "Parking & Facilities",
              `${data.combined.totalParkingCars.toLocaleString("en-IN")} cars`,
              `Toilets: ${data.combined.totalMensToilets}M / ${data.combined.totalWomensToilets}W • ${data.combined.totalGreenRooms} Green Rms`
            ),
            kpiCard(
              "Nearby Hotels",
              `${data.hotelTotals.activeHotels} Hotels`,
              `${data.hotelTotals.totalBlockableRooms.toLocaleString("en-IN")} Blockable Rooms`
            ),
          ],
        }),
      ],
    })
  );

  // ---- Section 1: General Information ----
  children.push(docxSectionHeading("01", "General Venue Information"));
  const generalRows: Array<[string, string]> = [
    ["Venue Name & Reference", `${data.venue.title} (${data.venue.referenceNo})`],
    ["Location & Address", `${data.venue.locationName} — ${data.venue.address}, ${data.venue.city}${data.venue.state ? `, ${data.venue.state}` : ""}, ${data.venue.country}`],
    ["Venue Type & Status", `${data.venue.venueType} • ${data.venue.status.replace(/_/g, " ")}`],
    ["Distance from Airport", data.venue.distanceFromAirportKm ? `${data.venue.distanceFromAirportKm} km` : "—"],
    ["Inspection Date & Time", data.venue.visitDetails.inspectionDateTime || formatDateTimeIST(data.venue.surveyDate)],
    ["Contact Person", [data.venue.visitDetails.contactPersonName, data.venue.visitDetails.contactPersonComments].filter(Boolean).join(" — ") || "—"],
    ["Team Responsiveness", [data.venue.visitDetails.teamResponsiveness, data.venue.visitDetails.teamResponsivenessComments].filter(Boolean).join(" — ") || "—"],
    ["Decision-Maker Status", [data.venue.visitDetails.decisionMakerStatus, data.venue.visitDetails.decisionMakerComments].filter(Boolean).join(" — ") || "—"],
    ["Available Event Dates", data.venue.availableDatesLabel],
    ["Selected Spaces in Plan", data.combined.selectedNames.join(", ") || "None selected yet"],
  ];
  if (data.venue.overallEvaluation) {
    generalRows.push(["Overall Evaluation", data.venue.overallEvaluation]);
  }
  if (data.venue.visitDetails.generalVenueComments) {
    generalRows.push(["General Inspection Notes", data.venue.visitDetails.generalVenueComments]);
  }
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [docxHeaderCell("Attribute", 32), docxHeaderCell("Details", 68)],
        }),
        ...generalRows.map(
          ([k, v], idx) =>
            new TableRow({
              children: [
                docxBodyCell(k, { widthPct: 32, bold: true, zebra: idx % 2 === 1, color: THEME.darkTealHex }),
                docxBodyCell(v, { widthPct: 68, zebra: idx % 2 === 1 }),
              ],
            })
        ),
      ],
    })
  );

  // ---- Section 2: Spaces / Sub-Venues Summary ----
  children.push(docxSectionHeading("02", `Proposed Spaces & Sub-Venues Overview (${data.subVenues.length})`));
  if (data.subVenues.length === 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: "No sub-venues inspected yet.", italics: true, size: 19, color: THEME.textMutedHex, font: "Calibri" })],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              docxHeaderCell("Sub-Venue", 23),
              docxHeaderCell("Type", 15),
              docxHeaderCell("Plan", 8),
              docxHeaderCell("Area (sq.ft.)", 12, true),
              docxHeaderCell("Seating", 10, true),
              docxHeaderCell("3-Day Rental", 16, true),
              docxHeaderCell("Total Cost", 16, true),
            ],
          }),
          ...data.subVenues.map(
            (sv, idx) =>
              new TableRow({
                children: [
                  docxBodyCell(sv.name, { widthPct: 23, bold: true, zebra: idx % 2 === 1 }),
                  docxBodyCell(sv.subVenueTypeLabel, { widthPct: 15, zebra: idx % 2 === 1 }),
                  docxBodyCell(sv.isSelectedForEvent ? "YES" : "No", {
                    widthPct: 8,
                    bold: sv.isSelectedForEvent,
                    zebra: idx % 2 === 1,
                    color: sv.isSelectedForEvent ? THEME.advTextHex : THEME.textMutedHex,
                  }),
                  docxBodyCell(sv.totals.usableAreaSqFt.toLocaleString("en-IN"), { widthPct: 12, zebra: idx % 2 === 1, alignRight: true }),
                  docxBodyCell(sv.totals.seatingCapacity.toLocaleString("en-IN"), { widthPct: 10, zebra: idx % 2 === 1, alignRight: true }),
                  docxBodyCell(docxInr(sv.totals.quotedRentalInr), { widthPct: 16, zebra: idx % 2 === 1, alignRight: true }),
                  docxBodyCell(docxInr(sv.totals.totalEstimatedCostInr), { widthPct: 16, bold: true, zebra: idx % 2 === 1, alignRight: true }),
                ],
              })
          ),
          new TableRow({
            children: [
              docxBodyCell(`COMBINED SELECTED (${data.combined.selectedCount}/${data.combined.totalCount})`, { widthPct: 23, bold: true, highlightFill: THEME.lightTealBgHex, color: THEME.darkTealHex }),
              docxBodyCell("—", { widthPct: 15, highlightFill: THEME.lightTealBgHex }),
              docxBodyCell("YES", { widthPct: 8, bold: true, highlightFill: THEME.lightTealBgHex }),
              docxBodyCell(data.combined.totalUsableAreaSqFt.toLocaleString("en-IN"), { widthPct: 12, bold: true, highlightFill: THEME.lightTealBgHex, alignRight: true }),
              docxBodyCell(data.combined.totalSeatingCapacity.toLocaleString("en-IN"), { widthPct: 10, bold: true, highlightFill: THEME.lightTealBgHex, alignRight: true }),
              docxBodyCell(docxInr(data.combined.totalQuotedRentalInr), { widthPct: 16, bold: true, highlightFill: THEME.lightTealBgHex, alignRight: true }),
              docxBodyCell(docxInr(data.combined.grandTotalInr), { widthPct: 16, bold: true, highlightFill: THEME.lightTealBgHex, color: THEME.darkTealHex, alignRight: true }),
            ],
          }),
        ],
      })
    );
  }

  // ---- Section 3: Individual Sub-Venue Deep-Dive ----
  if (data.subVenues.length > 0) {
    children.push(docxSectionHeading("03", "Individual Hall & Space Deep-Dive"));
    for (let i = 0; i < data.subVenues.length; i++) {
      const sv = data.subVenues[i];
      if (!sv) continue;
      children.push(
        docxSubHeading(
          `3.${i + 1}  ${sv.name}`,
          `${sv.subVenueTypeLabel} • ${sv.isSelectedForEvent ? "Included in Plan" : "Not Included"} • Seating: ${sv.totals.seatingCapacity.toLocaleString("en-IN")} pax • Est. Total: ${docxInr(sv.totals.totalEstimatedCostInr)}`
        )
      );

      const allRows = sv.sections.flatMap((sec) =>
        sec.rows.map((r) => ({
          section: sec.title,
          label: r.label,
          value: [
            r.value,
            r.comment ? `Notes: ${r.comment}` : "",
            r.costInr ? `${r.costLabel || "Cost"}: ${docxInr(r.costInr)}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        }))
      );

      if (allRows.length > 0) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  docxHeaderCell("Inspection Parameter", 42),
                  docxHeaderCell("Recorded Findings & Cost Notes", 58),
                ],
              }),
              ...allRows.map(
                (row, rIdx) =>
                  new TableRow({
                    children: [
                      docxBodyCell(row.label, { widthPct: 42, bold: true, zebra: rIdx % 2 === 1 }),
                      docxBodyCell(row.value, { widthPct: 58, zebra: rIdx % 2 === 1 }),
                    ],
                  })
              ),
            ],
          })
        );
      } else {
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: "Detailed checklist responses have not been entered for this space yet.",
                italics: true,
                size: 18,
                color: THEME.textMutedHex,
                font: "Calibri",
              }),
            ],
          })
        );
      }

      if (sv.advantages || sv.disadvantages) {
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 80 },
            children: [
              ...(sv.advantages
                ? [
                    new TextRun({ text: "Key Advantages: ", bold: true, size: 18, color: THEME.advTextHex, font: "Calibri" }),
                    new TextRun({ text: `${sv.advantages}   `, size: 18, color: THEME.textDarkHex, font: "Calibri" }),
                  ]
                : []),
              ...(sv.disadvantages
                ? [
                    new TextRun({ text: "Key Disadvantages: ", bold: true, size: 18, color: THEME.disTextHex, font: "Calibri" }),
                    new TextRun({ text: sv.disadvantages, size: 18, color: THEME.textDarkHex, font: "Calibri" }),
                  ]
                : []),
            ],
          })
        );
      }
    }
  }

  // ---- Section 4: Consolidated Costs & Commercial Summary ----
  children.push(docxSectionHeading("04", "Consolidated Venue Costs & Commercial Summary"));
  const selectedCostRows = data.subVenues.flatMap((sv) =>
    sv.isSelectedForEvent
      ? sv.totals.costBreakdown.map((item) => ({ subVenue: sv.name, label: item.label, amount: item.amountInr }))
      : []
  );
  if (selectedCostRows.length > 0) {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              docxHeaderCell("Sub-Venue", 28),
              docxHeaderCell("Cost Component", 50),
              docxHeaderCell("Amount (₹)", 22, true),
            ],
          }),
          ...selectedCostRows.map(
            (row, idx) =>
              new TableRow({
                children: [
                  docxBodyCell(row.subVenue, { widthPct: 28, zebra: idx % 2 === 1 }),
                  docxBodyCell(row.label, { widthPct: 50, zebra: idx % 2 === 1 }),
                  docxBodyCell(docxInr(row.amount), { widthPct: 22, zebra: idx % 2 === 1, alignRight: true }),
                ],
              })
          ),
          new TableRow({
            children: [
              docxBodyCell("TOTAL SELECTED VENUE ESTIMATE", { widthPct: 28, bold: true, highlightFill: THEME.lightTealBgHex, color: THEME.darkTealHex }),
              docxBodyCell(
                `Net Rental: ${docxInr(data.combined.totalQuotedRentalInr)} | Add-ons: ${docxInr(data.combined.totalAddonCostsInr)} | Taxes & Fees: ${docxInr(data.combined.totalTaxesAndFeesInr)}`,
                { widthPct: 50, highlightFill: THEME.lightTealBgHex }
              ),
              docxBodyCell(docxInr(data.combined.grandTotalInr), { widthPct: 22, bold: true, highlightFill: THEME.lightTealBgHex, color: THEME.darkTealHex, alignRight: true }),
            ],
          }),
        ],
      })
    );
  } else {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `Combined Estimated Venue Cost: ${docxInr(data.combined.grandTotalInr)} (No itemized cost figures entered yet).`,
            size: 19,
            color: THEME.textMutedHex,
            font: "Calibri",
          }),
        ],
      })
    );
  }

  // ---- Section 5: Major Advantages, Disadvantages & Risks ----
  children.push(docxSectionHeading("05", "Major Advantages, Disadvantages & Risks"));
  if (data.advantages.length === 0 && data.disadvantages.length === 0 && data.risksAndOpportunities.length === 0) {
    children.push(
      new Paragraph({
        children: [new TextRun({ text: "No advantages, disadvantages, or risks recorded yet.", italics: true, size: 19, color: THEME.textMutedHex, font: "Calibri" })],
      })
    );
  } else {
    if (data.advantages.length > 0) {
      children.push(docxSubHeading("Major Advantages", `${data.advantages.length} noted`));
      data.advantages.forEach((a, i) => {
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 40 },
            indent: { left: 220 },
            children: [
              new TextRun({ text: `${i + 1}. [${a.source}] `, bold: true, size: 19, color: THEME.advTextHex, font: "Calibri" }),
              new TextRun({ text: a.title, bold: Boolean(a.detail), size: 19, color: THEME.textDarkHex, font: "Calibri" }),
              ...(a.detail ? [new TextRun({ text: ` — ${a.detail}`, size: 18, color: THEME.textMutedHex, font: "Calibri" })] : []),
            ],
          })
        );
      });
    }
    if (data.disadvantages.length > 0) {
      children.push(docxSubHeading("Major Disadvantages & Limitations", `${data.disadvantages.length} noted`));
      data.disadvantages.forEach((d, i) => {
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 40 },
            indent: { left: 220 },
            children: [
              new TextRun({ text: `${i + 1}. [${d.source}] `, bold: true, size: 19, color: THEME.disTextHex, font: "Calibri" }),
              new TextRun({ text: d.title, bold: Boolean(d.detail), size: 19, color: THEME.textDarkHex, font: "Calibri" }),
              ...(d.detail ? [new TextRun({ text: ` — ${d.detail}`, size: 18, color: THEME.textMutedHex, font: "Calibri" })] : []),
            ],
          })
        );
      });
    }
    if (data.risksAndOpportunities.length > 0) {
      children.push(docxSubHeading("Additional Risks, Opportunities & Observations"));
      data.risksAndOpportunities.forEach((r, i) => {
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 40 },
            indent: { left: 220 },
            children: [
              new TextRun({ text: `${i + 1}. [${r.type}] `, bold: true, size: 19, color: THEME.accentTealHex, font: "Calibri" }),
              new TextRun({ text: r.title, bold: true, size: 19, color: THEME.textDarkHex, font: "Calibri" }),
              ...(r.detail ? [new TextRun({ text: ` — ${r.detail}`, size: 18, color: THEME.textMutedHex, font: "Calibri" })] : []),
            ],
          })
        );
      });
    }
  }

  // ---- Section 6: Linked Nearby Hotels Comparison & Profiles ----
  children.push(docxSectionHeading("06", `Surrounding Hotels Inspected Near ${data.venue.title} (${data.hotels.length})`));
  if (data.hotels.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: "No nearby hotels have been linked to this venue yet. Link hotels from the Hotels & Stays module.",
            italics: true,
            size: 19,
            color: THEME.textMutedHex,
            font: "Calibri",
          }),
        ],
      })
    );
  } else {
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              docxHeaderCell("Hotel", 22),
              docxHeaderCell("Type / Status", 14),
              docxHeaderCell("Distance / Time", 14),
              docxHeaderCell("Blockable Rooms", 14, true),
              docxHeaderCell("Room Tariff (Off./Onl.)", 18, true),
              docxHeaderCell("Ratings / Breakfast", 18),
            ],
          }),
          ...data.hotels.map((h, idx) => {
            const s = h.summary;
            return new TableRow({
              children: [
                docxBodyCell(`${idx + 1}. ${h.name}`, { widthPct: 22, bold: true, zebra: idx % 2 === 1 }),
                docxBodyCell(`${h.categoryLabel}\n${h.statusLabel}`, { widthPct: 14, zebra: idx % 2 === 1 }),
                docxBodyCell(`${h.distanceToThisVenue.distanceKmLabel}\n${h.distanceToThisVenue.travelTimeLabel}`, { widthPct: 14, zebra: idx % 2 === 1 }),
                docxBodyCell(`${s.totalBlockableRooms} total\n(D:${s.doubleBlockable} F:${s.familyBlockable} S:${s.suiteBlockable})`, { widthPct: 14, zebra: idx % 2 === 1, alignRight: true }),
                docxBodyCell(
                  `${s.doubleOfferedInr > 0 ? docxInr(s.doubleOfferedInr) : "—"}\nOnline: ${s.doubleOnlineInr > 0 ? docxInr(s.doubleOnlineInr) : "—"}`,
                  { widthPct: 18, bold: s.doubleOfferedInr > 0, zebra: idx % 2 === 1, alignRight: true }
                ),
                docxBodyCell(
                  `Rm: ${s.roomQuality || "—"} | HK: ${s.housekeepingQuality || "—"}\n${s.breakfastIncluded || "—"}`,
                  { widthPct: 18, zebra: idx % 2 === 1 }
                ),
              ],
            });
          }),
        ],
      })
    );

    // Individual detailed hotel blocks
    for (let i = 0; i < data.hotels.length; i++) {
      const h = data.hotels[i];
      if (!h) continue;
      const s = h.summary;
      const d = h.details;
      children.push(
        docxSubHeading(
          `6.${i + 1}  ${h.name} (${h.categoryLabel})`,
          `${h.statusLabel} • ${h.distanceToThisVenue.distanceKmLabel} (${h.distanceToThisVenue.travelTimeLabel}) • ${s.totalBlockableRooms} Blockable Rooms`
        )
      );

      const hotelProfileRows: Array<[string, string]> = [
        ["Address & Transport", `${h.address} | Transport: ${h.distanceToThisVenue.transportMode}${h.distanceToThisVenue.comment ? ` (${h.distanceToThisVenue.comment})` : ""}`],
        ["Contact & Decision-Maker", [h.contactPerson, h.contactPhone, h.contactEmail, d.decisionMakerStatus].filter(Boolean).join(" • ") || "—"],
        ["Available Stay Dates & Ranked Windows", [s.availableStayLabel !== "—" ? s.availableStayLabel : "", d.dateWindowPreferences].filter(Boolean).join("  |  ") || "—"],
        ["Check-In / Check-Out", `Check-In: ${d.checkInTime || "—"}   |   Check-Out: ${d.checkOutTime || "—"}`],
        [
          "Room Inventory & Tariffs",
          `Total: ${s.totalRoomsAvailable || "—"} | Blockable: ${s.totalBlockableRooms} (Single: ${s.singleBlockable} @ ${s.singleOfferedInr > 0 ? `${docxInr(s.singleOfferedInr)}${s.singleGstPercent ? ` + ${s.singleGstPercent}% GST` : ""}` : "—"}, Double: ${s.doubleBlockable} @ ${s.doubleOfferedInr > 0 ? `${docxInr(s.doubleOfferedInr)}${s.doubleGstPercent ? ` + ${s.doubleGstPercent}% GST` : ""}` : "—"}, Family: ${s.familyBlockable} @ ${s.familyOfferedInr > 0 ? `${docxInr(s.familyOfferedInr)}${s.familyGstPercent ? ` + ${s.familyGstPercent}% GST` : ""}` : "—"}, Suites: ${s.suiteBlockable} @ ${s.suiteOfferedInr > 0 ? `${docxInr(s.suiteOfferedInr)}${s.suiteGstPercent ? ` + ${s.suiteGstPercent}% GST` : ""}` : "—"})`,
        ],
        [
          "Occupancy, Extra Beds & Connecting Rooms",
          `Max Guests/Room: ${d.maxGuestsPerRoom || "—"} | Extra Beds: ${d.extraBedsAvailable || "—"}${d.extraBedChargeInr ? ` (₹${d.extraBedChargeInr}/night)` : ""} | Connecting Rooms: ${d.connectingRoomsAvailable || "—"}${d.connectingRoomPairsCount ? ` (${d.connectingRoomPairsCount} pairs)` : ""}`,
        ],
        [
          "Quality & Housekeeping",
          `Rooms: ${s.roomQuality || "—"} | Toilets: ${s.toiletQuality || "—"} | Housekeeping: ${s.housekeepingQuality || "—"}${d.roomConcerns ? ` | Concerns: ${d.roomConcerns}` : ""}`,
        ],
        [
          "Dining & Event Facilities",
          `Restaurant: ${d.restaurantAvailable || "—"} | Breakfast: ${s.breakfastIncluded || "—"} | Bus Parking: ${s.busParking || "—"} | Welcome Desk: ${s.welcomeDesk || "—"} | Lobby Meeting Rms: ${d.meetingRoomsLobby || "—"} | Pool: ${d.swimmingPoolAvailable || "—"}`,
        ],
        [
          "Commercial & Room Block Terms",
          `7-Night Flat Block: ${d.flatRoomBlock7Nights || "—"} | 1:20 Comp Ratio: ${d.complimentaryRatio1to20 || "—"} | 10% Comm: ${d.commission10PercentOffer || "—"} | Planner Pts: ${d.meetingPlannerPoints || "—"} | 8–12 Mo Online Link: ${d.advanceOnlineBooking8to12Months || "—"} | Free Rms: ${s.complimentaryRooms} | Commission: ${s.commissionRate || "—"} | Payment: ${d.paymentMethods || "—"}`,
        ],
      ];
      if (h.notes) {
        hotelProfileRows.push(["Inspector Notes", h.notes]);
      }

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: hotelProfileRows.map(
            ([k, v], rIdx) =>
              new TableRow({
                children: [
                  docxBodyCell(k, { widthPct: 30, bold: true, zebra: rIdx % 2 === 1, color: THEME.darkTealHex }),
                  docxBodyCell(v, { widthPct: 70, zebra: rIdx % 2 === 1 }),
                ],
              })
          ),
        })
      );
    }
  }

  // ---- Section 7: Evidence & Media Inventory ----
  const totalMediaCount =
    data.venuePhotos.length +
    data.venueDocuments.length +
    data.hotels.reduce((s, h) => s + h.photos.length + h.documents.length, 0);
  if (totalMediaCount > 0) {
    children.push(docxSectionHeading("07", `Uploaded Photos & Documents (${totalMediaCount})`));
    const mediaItems: Array<[string, string, string, string]> = [
      ...data.venuePhotos.map((m): [string, string, string, string] => ["Venue Photo", data.venue.title, m.fileName, formatBytes(m.sizeBytes)]),
      ...data.venueDocuments.map((m): [string, string, string, string] => ["Venue Document", data.venue.title, m.fileName, formatBytes(m.sizeBytes)]),
      ...data.hotels.flatMap((h) => [
        ...h.photos.map((m): [string, string, string, string] => ["Hotel Photo", h.name, m.fileName, formatBytes(m.sizeBytes)]),
        ...h.documents.map((m): [string, string, string, string] => ["Hotel Document", h.name, m.fileName, formatBytes(m.sizeBytes)]),
      ]),
    ];
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              docxHeaderCell("Type", 18),
              docxHeaderCell("Venue / Hotel", 26),
              docxHeaderCell("File Name", 44),
              docxHeaderCell("Size", 12, true),
            ],
          }),
          ...mediaItems.map(
            (row, idx) =>
              new TableRow({
                children: [
                  docxBodyCell(row[0], { widthPct: 18, bold: true, zebra: idx % 2 === 1 }),
                  docxBodyCell(row[1], { widthPct: 26, zebra: idx % 2 === 1 }),
                  docxBodyCell(row[2], { widthPct: 44, zebra: idx % 2 === 1 }),
                  docxBodyCell(row[3], { widthPct: 12, zebra: idx % 2 === 1, alignRight: true }),
                ],
              })
          ),
        ],
      })
    );
  }

  const doc = new DocxDocument({
    sections: [
      {
        properties: {
          page: { margin: { top: 820, bottom: 820, left: 860, right: 860 } },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `Project Kochi  •  ${data.venue.referenceNo} — ${data.venue.title}  •  Confidential`,
                    size: 16,
                    color: THEME.textMutedHex,
                    font: "Calibri",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: { top: { style: BorderStyle.SINGLE, size: 6, color: THEME.accentTealHex } },
                spacing: { before: 80 },
                children: [
                  new TextRun({ text: "Project Kochi Executive Report   •   Page ", size: 16, color: THEME.textMutedHex, font: "Calibri" }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: THEME.darkTealHex, bold: true, font: "Calibri" }),
                  new TextRun({ text: " of ", size: 16, color: THEME.textMutedHex, font: "Calibri" }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: THEME.darkTealHex, bold: true, font: "Calibri" }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}

// ============================================================================
// 3. EXECUTIVE PDF EXPORT (@react-pdf/renderer) — ADLUX DARK-TEAL BENCHMARK
// ============================================================================

const pdfStyles = StyleSheet.create({
  page: {
    paddingTop: 28,
    paddingBottom: 42,
    paddingHorizontal: 28,
    fontSize: 8.5,
    fontFamily: "Helvetica",
    color: THEME.textDark,
  },
  heroBanner: {
    backgroundColor: THEME.darkTeal,
    borderRadius: 6,
    padding: 16,
    marginBottom: 12,
    borderBottomWidth: 3,
    borderBottomColor: THEME.accentTeal,
  },
  heroEyebrow: {
    fontSize: 7.5,
    fontWeight: 700,
    color: "#99D6DC",
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: 700,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  heroSub: {
    fontSize: 9,
    color: "#E2F1F3",
    marginBottom: 6,
  },
  heroMeta: {
    fontSize: 7.5,
    color: "#CBD5E1",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 7,
    marginBottom: 12,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: THEME.lightTealBg,
    borderWidth: 0.75,
    borderColor: THEME.border,
    borderTopWidth: 2.5,
    borderTopColor: THEME.accentTeal,
    borderRadius: 4,
    padding: 7,
  },
  kpiLabel: {
    fontSize: 6.8,
    fontWeight: 700,
    color: THEME.accentTeal,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  kpiValue: {
    fontSize: 11,
    fontWeight: 700,
    color: THEME.darkTeal,
    marginBottom: 2,
  },
  kpiSub: {
    fontSize: 7,
    color: THEME.textMuted,
  },
  sectionHeadingWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: 1.5,
    borderBottomColor: THEME.accentTeal,
    paddingBottom: 3,
    marginTop: 12,
    marginBottom: 7,
  },
  sectionBadge: {
    backgroundColor: THEME.accentTeal,
    color: "#FFFFFF",
    fontSize: 7.5,
    fontWeight: 700,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 3,
    marginRight: 6,
  },
  sectionTitle: {
    fontSize: 10.5,
    fontWeight: 700,
    color: THEME.darkTeal,
  },
  subBanner: {
    backgroundColor: THEME.lightTealBg,
    borderLeftWidth: 3,
    borderLeftColor: THEME.accentTeal,
    paddingVertical: 5,
    paddingHorizontal: 8,
    marginTop: 8,
    marginBottom: 5,
  },
  subBannerTitle: {
    fontSize: 9.5,
    fontWeight: 700,
    color: THEME.darkTeal,
  },
  subBannerMeta: {
    fontSize: 7.5,
    color: THEME.textMuted,
    marginTop: 1.5,
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: THEME.darkTeal,
    color: "#FFFFFF",
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: 700,
    fontSize: 7.8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: THEME.border,
    paddingVertical: 4.5,
    paddingHorizontal: 6,
    fontSize: 7.8,
  },
  tableRowZebra: {
    backgroundColor: THEME.zebraBg,
  },
  tableTotalRow: {
    flexDirection: "row",
    backgroundColor: THEME.lightTealBg,
    borderTopWidth: 1,
    borderTopColor: THEME.accentTeal,
    borderBottomWidth: 1,
    borderBottomColor: THEME.darkTeal,
    paddingVertical: 5,
    paddingHorizontal: 6,
    fontWeight: 700,
    fontSize: 8,
  },
  calloutAdv: {
    backgroundColor: THEME.advBg,
    borderLeftWidth: 3,
    borderLeftColor: THEME.advText,
    padding: 7,
    marginBottom: 6,
    borderRadius: 3,
  },
  calloutDis: {
    backgroundColor: THEME.disBg,
    borderLeftWidth: 3,
    borderLeftColor: THEME.disText,
    padding: 7,
    marginBottom: 6,
    borderRadius: 3,
  },
  calloutHeading: {
    fontSize: 8.5,
    fontWeight: 700,
    marginBottom: 4,
  },
  listItem: {
    fontSize: 8,
    marginBottom: 2.5,
    lineHeight: 1.35,
  },
  hotelCard: {
    borderWidth: 0.75,
    borderColor: THEME.border,
    borderTopWidth: 2,
    borderTopColor: THEME.accentTeal,
    borderRadius: 4,
    padding: 8,
    marginBottom: 7,
  },
  hotelHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  hotelTitle: {
    fontSize: 9.2,
    fontWeight: 700,
    color: THEME.darkTeal,
  },
  hotelBadge: {
    fontSize: 7.2,
    fontWeight: 700,
    color: THEME.accentTeal,
    backgroundColor: THEME.lightTealBg,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    borderRadius: 3,
  },
  hotelMetaLine: {
    fontSize: 7.6,
    color: THEME.textMuted,
    marginBottom: 3,
  },
  hotelDetailLine: {
    fontSize: 7.7,
    color: THEME.textDark,
    marginBottom: 2,
    lineHeight: 1.3,
  },
  footer: {
    position: "absolute",
    bottom: 14,
    left: 28,
    right: 28,
    borderTopWidth: 0.75,
    borderTopColor: THEME.accentTeal,
    paddingTop: 5,
    fontSize: 7.2,
    color: THEME.textMuted,
    flexDirection: "row",
    justifyContent: "space-between",
  },
});

function PdfSectionHeading(num: string, title: string) {
  return React.createElement(
    PdfView,
    { style: pdfStyles.sectionHeadingWrap, minPresenceAhead: 60 },
    React.createElement(PdfText, { style: pdfStyles.sectionBadge }, num),
    React.createElement(PdfText, { style: pdfStyles.sectionTitle }, pdfSafe(title))
  );
}

export async function renderVenueHotelsReportPdf(
  data: VenueHotelsReportData
): Promise<Buffer> {
  const generalInfoRows: Array<[string, string]> = [
    ["Venue & Reference", `${data.venue.title} (${data.venue.referenceNo})`],
    ["Location / Address", `${data.venue.locationName} - ${data.venue.address}, ${data.venue.city}`],
    ["Venue Type / Status", `${data.venue.venueType} | ${data.venue.status.replace(/_/g, " ")}`],
    ["Airport Distance", data.venue.distanceFromAirportKm ? `${data.venue.distanceFromAirportKm} km` : "-"],
    ["Inspection Date", data.venue.visitDetails.inspectionDateTime || formatDateTimeIST(data.venue.surveyDate)],
    ["Contact Person", [data.venue.visitDetails.contactPersonName, data.venue.visitDetails.contactPersonComments].filter(Boolean).join(" - ") || "-"],
    ["Team Responsiveness", data.venue.visitDetails.teamResponsiveness || "-"],
    ["Decision-Maker Status", data.venue.visitDetails.decisionMakerStatus || "-"],
    ["Available Event Dates", data.venue.availableDatesLabel],
    ["Selected Spaces", data.combined.selectedNames.join(", ") || "None selected"],
  ];
  if (data.venue.overallEvaluation) {
    generalInfoRows.push(["Overall Evaluation", data.venue.overallEvaluation]);
  }
  if (data.venue.visitDetails.generalVenueComments) {
    generalInfoRows.push(["General Notes", data.venue.visitDetails.generalVenueComments]);
  }

  const selectedCostRows = data.subVenues.flatMap((sv) =>
    sv.isSelectedForEvent
      ? sv.totals.costBreakdown.map((c) => ({ subVenue: sv.name, label: c.label, amountInr: c.amountInr }))
      : []
  );

  const totalMediaCount =
    data.venuePhotos.length +
    data.venueDocuments.length +
    data.hotels.reduce((sum, h) => sum + h.photos.length + h.documents.length, 0);

  const doc = React.createElement(
    PdfDocument,
    { title: `${data.venue.referenceNo} - ${data.venue.title} Executive Report` },
    React.createElement(
      PdfPage,
      { size: "A4", style: pdfStyles.page },

      // ---- Hero Banner ----
      React.createElement(
        PdfView,
        { style: pdfStyles.heroBanner },
        React.createElement(
          PdfText,
          { style: pdfStyles.heroEyebrow },
          pdfSafe(`PROJECT KOCHI | EXECUTIVE VENUE & SURROUNDING HOTELS REPORT | ${data.venue.referenceNo}`)
        ),
        React.createElement(PdfText, { style: pdfStyles.heroTitle }, pdfSafe(data.venue.title)),
        React.createElement(
          PdfText,
          { style: pdfStyles.heroSub },
          pdfSafe(`${data.venue.locationName} - ${data.venue.address}, ${data.venue.city}`)
        ),
        React.createElement(
          PdfText,
          { style: pdfStyles.heroMeta },
          pdfSafe(
            `Status: ${data.venue.status.replace(/_/g, " ")} | Prepared by: ${data.preparedBy} | Generated: ${formatDateTimeIST(data.generatedAtIso)}`
          )
        )
      ),

      // ---- 4-Card KPI Strip ----
      React.createElement(
        PdfView,
        { style: pdfStyles.kpiRow },
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(PdfText, { style: pdfStyles.kpiLabel }, "Grand Total Estimate"),
          React.createElement(PdfText, { style: pdfStyles.kpiValue }, pdfInr(data.combined.grandTotalInr)),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            `Rent: ${pdfInr(data.combined.totalQuotedRentalInr)}`
          )
        ),
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(PdfText, { style: pdfStyles.kpiLabel }, "Combined Seating"),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiValue },
            `${data.combined.totalSeatingCapacity.toLocaleString("en-IN")} pax`
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            `80%: ${data.combined.planningCapacity80.toLocaleString("en-IN")} | ${data.combined.totalUsableAreaSqFt.toLocaleString("en-IN")} sq.ft.`
          )
        ),
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(PdfText, { style: pdfStyles.kpiLabel }, "Parking & Toilets"),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiValue },
            `${data.combined.totalParkingCars.toLocaleString("en-IN")} cars`
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            `${data.combined.totalMensToilets}M / ${data.combined.totalWomensToilets}W | ${data.combined.totalGreenRooms} Green Rms`
          )
        ),
        React.createElement(
          PdfView,
          { style: pdfStyles.kpiCard },
          React.createElement(PdfText, { style: pdfStyles.kpiLabel }, "Nearby Hotels"),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiValue },
            `${data.hotelTotals.activeHotels} Hotel${data.hotelTotals.activeHotels === 1 ? "" : "s"}`
          ),
          React.createElement(
            PdfText,
            { style: pdfStyles.kpiSub },
            `${data.hotelTotals.totalBlockableRooms.toLocaleString("en-IN")} Blockable Rooms`
          )
        )
      ),

      // ---- Section 1: General Information ----
      PdfSectionHeading("01", "General Venue Information"),
      React.createElement(
        PdfView,
        { style: pdfStyles.tableHeader },
        React.createElement(PdfText, { style: { width: "30%", color: "#FFFFFF" } }, "Attribute"),
        React.createElement(PdfText, { style: { width: "70%", color: "#FFFFFF" } }, "Details")
      ),
      ...generalInfoRows.map(([k, v], idx) =>
        React.createElement(
          PdfView,
          {
            key: `gen-${idx}`,
            style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
            wrap: false,
          },
          React.createElement(
            PdfText,
            { style: { width: "30%", fontWeight: 700, color: THEME.darkTeal } },
            pdfSafe(k)
          ),
          React.createElement(PdfText, { style: { width: "70%" } }, pdfSafe(v))
        )
      ),

      // ---- Section 2: Spaces / Sub-Venues Overview ----
      PdfSectionHeading("02", `Proposed Spaces & Sub-Venues Summary (${data.subVenues.length})`),
      React.createElement(
        PdfView,
        { style: pdfStyles.tableHeader },
        React.createElement(PdfText, { style: { width: "24%", color: "#FFFFFF" } }, "Sub-Venue"),
        React.createElement(PdfText, { style: { width: "16%", color: "#FFFFFF" } }, "Type"),
        React.createElement(PdfText, { style: { width: "8%", color: "#FFFFFF" } }, "Plan"),
        React.createElement(PdfText, { style: { width: "12%", color: "#FFFFFF", textAlign: "right" } }, "Area sq.ft."),
        React.createElement(PdfText, { style: { width: "10%", color: "#FFFFFF", textAlign: "right" } }, "Seating"),
        React.createElement(PdfText, { style: { width: "15%", color: "#FFFFFF", textAlign: "right" } }, "Net Rental"),
        React.createElement(PdfText, { style: { width: "15%", color: "#FFFFFF", textAlign: "right" } }, "Total Cost")
      ),
      ...data.subVenues.map((sv, idx) =>
        React.createElement(
          PdfView,
          {
            key: `sv-sum-${idx}`,
            style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
            wrap: false,
          },
          React.createElement(PdfText, { style: { width: "24%", fontWeight: 700 } }, pdfSafe(sv.name)),
          React.createElement(PdfText, { style: { width: "16%" } }, pdfSafe(sv.subVenueTypeLabel)),
          React.createElement(
            PdfText,
            {
              style: {
                width: "8%",
                fontWeight: sv.isSelectedForEvent ? 700 : 400,
                color: sv.isSelectedForEvent ? THEME.advText : THEME.textMuted,
              },
            },
            sv.isSelectedForEvent ? "YES" : "No"
          ),
          React.createElement(
            PdfText,
            { style: { width: "12%", textAlign: "right" } },
            sv.totals.usableAreaSqFt.toLocaleString("en-IN")
          ),
          React.createElement(
            PdfText,
            { style: { width: "10%", textAlign: "right" } },
            sv.totals.seatingCapacity.toLocaleString("en-IN")
          ),
          React.createElement(
            PdfText,
            { style: { width: "15%", textAlign: "right" } },
            pdfInr(sv.totals.quotedRentalInr)
          ),
          React.createElement(
            PdfText,
            { style: { width: "15%", textAlign: "right", fontWeight: 700, color: THEME.darkTeal } },
            pdfInr(sv.totals.totalEstimatedCostInr)
          )
        )
      ),
      React.createElement(
        PdfView,
        { style: pdfStyles.tableTotalRow, wrap: false },
        React.createElement(
          PdfText,
          { style: { width: "40%", color: THEME.darkTeal } },
          `COMBINED SELECTED (${data.combined.selectedCount}/${data.combined.totalCount})`
        ),
        React.createElement(PdfText, { style: { width: "8%", color: THEME.darkTeal } }, "YES"),
        React.createElement(
          PdfText,
          { style: { width: "12%", textAlign: "right", color: THEME.darkTeal } },
          data.combined.totalUsableAreaSqFt.toLocaleString("en-IN")
        ),
        React.createElement(
          PdfText,
          { style: { width: "10%", textAlign: "right", color: THEME.darkTeal } },
          data.combined.totalSeatingCapacity.toLocaleString("en-IN")
        ),
        React.createElement(
          PdfText,
          { style: { width: "15%", textAlign: "right", color: THEME.darkTeal } },
          pdfInr(data.combined.totalQuotedRentalInr)
        ),
        React.createElement(
          PdfText,
          { style: { width: "15%", textAlign: "right", color: THEME.darkTeal } },
          pdfInr(data.combined.grandTotalInr)
        )
      ),

      // ---- Section 3: Individual Sub-Venue Deep-Dive ----
      ...(data.subVenues.length > 0
        ? [
            PdfSectionHeading("03", "Individual Hall & Sub-Venue Deep-Dive"),
            ...data.subVenues.flatMap((sv, idx) => {
              const rows = sv.sections.flatMap((sec) => sec.rows);
              return [
                React.createElement(
                  PdfView,
                  { key: `svd-hdr-${idx}`, style: pdfStyles.subBanner, minPresenceAhead: 50 },
                  React.createElement(
                    PdfText,
                    { style: pdfStyles.subBannerTitle },
                    pdfSafe(`3.${idx + 1} ${sv.name} (${sv.subVenueTypeLabel})`)
                  ),
                  React.createElement(
                    PdfText,
                    { style: pdfStyles.subBannerMeta },
                    pdfSafe(
                      `${sv.isSelectedForEvent ? "Included in Plan" : "Not Included"} | Seating: ${sv.totals.seatingCapacity.toLocaleString("en-IN")} pax | Area: ${sv.totals.usableAreaSqFt.toLocaleString("en-IN")} sq.ft. | Parking: ${sv.totals.parkingCars} cars | Est. Cost: ${pdfInr(sv.totals.totalEstimatedCostInr)}`
                    )
                  )
                ),
                ...(rows.length > 0
                  ? [
                      React.createElement(
                        PdfView,
                        { key: `svd-th-${idx}`, style: pdfStyles.tableHeader },
                        React.createElement(PdfText, { style: { width: "44%", color: "#FFFFFF" } }, "Checklist Parameter"),
                        React.createElement(PdfText, { style: { width: "56%", color: "#FFFFFF" } }, "Inspection Findings & Cost Notes")
                      ),
                      ...rows.map((r, rIdx) => {
                        const details = [
                          r.value,
                          r.comment ? `Note: ${r.comment}` : "",
                          r.costInr ? `[${r.costLabel || "Cost"}: ${pdfInr(r.costInr)}]` : "",
                        ]
                          .filter(Boolean)
                          .join(" | ");
                        return React.createElement(
                          PdfView,
                          {
                            key: `svd-r-${idx}-${rIdx}`,
                            style: rIdx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                            wrap: false,
                          },
                          React.createElement(
                            PdfText,
                            { style: { width: "44%", fontWeight: 700, color: THEME.textDark } },
                            pdfSafe(r.label)
                          ),
                          React.createElement(PdfText, { style: { width: "56%" } }, pdfSafe(details))
                        );
                      }),
                    ]
                  : [
                      React.createElement(
                        PdfText,
                        { key: `svd-empty-${idx}`, style: { fontSize: 8, color: THEME.textMuted, marginBottom: 4 } },
                        "No detailed checklist responses recorded for this sub-venue yet."
                      ),
                    ]),
              ];
            }),
          ]
        : []),

      // ---- Section 4: Consolidated Costs ----
      PdfSectionHeading("04", "Consolidated Venue Costs & Commercial Breakdown"),
      ...(selectedCostRows.length > 0
        ? [
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "28%", color: "#FFFFFF" } }, "Sub-Venue"),
              React.createElement(PdfText, { style: { width: "52%", color: "#FFFFFF" } }, "Cost Item"),
              React.createElement(PdfText, { style: { width: "20%", color: "#FFFFFF", textAlign: "right" } }, "Amount (INR)")
            ),
            ...selectedCostRows.map((row, idx) =>
              React.createElement(
                PdfView,
                {
                  key: `cost-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "28%" } }, pdfSafe(row.subVenue)),
                React.createElement(PdfText, { style: { width: "52%" } }, pdfSafe(row.label)),
                React.createElement(
                  PdfText,
                  { style: { width: "20%", textAlign: "right", fontWeight: 700 } },
                  pdfInr(row.amountInr)
                )
              )
            ),
            React.createElement(
              PdfView,
              { style: pdfStyles.tableTotalRow, wrap: false },
              React.createElement(PdfText, { style: { width: "80%", color: THEME.darkTeal } }, "GRAND TOTAL ESTIMATED VENUE COST (RENTAL + ADD-ONS + TAXES)"),
              React.createElement(
                PdfText,
                { style: { width: "20%", textAlign: "right", color: THEME.darkTeal } },
                pdfInr(data.combined.grandTotalInr)
              )
            ),
          ]
        : [
            React.createElement(
              PdfText,
              { style: { fontSize: 8.2, color: THEME.textMuted } },
              `Grand Total Estimate: ${pdfInr(data.combined.grandTotalInr)} (No itemized cost entries recorded yet).`
            ),
          ]),

      // ---- Section 5: Major Advantages & Disadvantages ----
      PdfSectionHeading("05", "Major Advantages, Disadvantages & Risks"),
      ...(data.advantages.length > 0
        ? [
            React.createElement(
              PdfView,
              { style: pdfStyles.calloutAdv },
              React.createElement(
                PdfText,
                { style: [pdfStyles.calloutHeading, { color: THEME.advText }] },
                `Major Advantages (${data.advantages.length})`
              ),
              ...data.advantages.map((a, i) =>
                React.createElement(
                  PdfText,
                  { key: `adv-${i}`, style: pdfStyles.listItem },
                  pdfSafe(`${i + 1}. [${a.source}] ${a.title}${a.detail ? ` - ${a.detail}` : ""}`)
                )
              )
            ),
          ]
        : []),
      ...(data.disadvantages.length > 0
        ? [
            React.createElement(
              PdfView,
              { style: pdfStyles.calloutDis },
              React.createElement(
                PdfText,
                { style: [pdfStyles.calloutHeading, { color: THEME.disText }] },
                `Major Disadvantages & Limitations (${data.disadvantages.length})`
              ),
              ...data.disadvantages.map((d, i) =>
                React.createElement(
                  PdfText,
                  { key: `dis-${i}`, style: pdfStyles.listItem },
                  pdfSafe(`${i + 1}. [${d.source}] ${d.title}${d.detail ? ` - ${d.detail}` : ""}`)
                )
              )
            ),
          ]
        : []),
      ...(data.advantages.length === 0 && data.disadvantages.length === 0
        ? [
            React.createElement(
              PdfText,
              { style: { fontSize: 8.2, color: THEME.textMuted } },
              "No advantages or disadvantages have been recorded yet."
            ),
          ]
        : []),

      // ---- Section 6: Linked Nearby Hotels ----
      PdfSectionHeading("06", `Surrounding Hotels Inspected Near ${data.venue.title} (${data.hotels.length})`),
      ...(data.hotels.length === 0
        ? [
            React.createElement(
              PdfText,
              { style: { fontSize: 8.2, color: THEME.textMuted } },
              "No hotels are linked to this venue yet. Link hotels from the Hotels & Stays page."
            ),
          ]
        : [
            // Comparison Table
            React.createElement(
              PdfView,
              { style: pdfStyles.tableHeader },
              React.createElement(PdfText, { style: { width: "24%", color: "#FFFFFF" } }, "Hotel"),
              React.createElement(PdfText, { style: { width: "12%", color: "#FFFFFF" } }, "Category"),
              React.createElement(PdfText, { style: { width: "14%", color: "#FFFFFF" } }, "Dist / Time"),
              React.createElement(PdfText, { style: { width: "14%", color: "#FFFFFF", textAlign: "right" } }, "Blockable"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF", textAlign: "right" } }, "Room Offered"),
              React.createElement(PdfText, { style: { width: "18%", color: "#FFFFFF" } }, "Quality / Bfast")
            ),
            ...data.hotels.map((h, idx) =>
              React.createElement(
                PdfView,
                {
                  key: `ht-row-${idx}`,
                  style: idx % 2 === 1 ? [pdfStyles.tableRow, pdfStyles.tableRowZebra] : pdfStyles.tableRow,
                  wrap: false,
                },
                React.createElement(PdfText, { style: { width: "24%", fontWeight: 700 } }, pdfSafe(h.name)),
                React.createElement(PdfText, { style: { width: "12%" } }, pdfSafe(h.categoryLabel)),
                React.createElement(
                  PdfText,
                  { style: { width: "14%" } },
                  pdfSafe(`${h.distanceToThisVenue.distanceKmLabel} / ${h.distanceToThisVenue.travelTimeLabel}`)
                ),
                React.createElement(
                  PdfText,
                  { style: { width: "14%", textAlign: "right", fontWeight: 700 } },
                  `${h.summary.totalBlockableRooms}`
                ),
                React.createElement(
                  PdfText,
                  { style: { width: "18%", textAlign: "right", fontWeight: 700, color: THEME.darkTeal } },
                  h.summary.doubleOfferedInr > 0 ? pdfInr(h.summary.doubleOfferedInr) : "-"
                ),
                React.createElement(
                  PdfText,
                  { style: { width: "18%" } },
                  pdfSafe(`${h.summary.roomQuality || "-"} | ${h.summary.breakfastIncluded ? (h.summary.breakfastIncluded.split("—")[0] ?? h.summary.breakfastIncluded).trim() : "-"}`)
                )
              )
            ),

            React.createElement(PdfView, { style: { height: 7 } }),

            // Detailed Hotel Cards
            ...data.hotels.map((h, idx) => {
              const s = h.summary;
              const d = h.details;
              return React.createElement(
                PdfView,
                { key: `hc-${idx}`, style: pdfStyles.hotelCard, wrap: false },
                React.createElement(
                  PdfView,
                  { style: pdfStyles.hotelHeader },
                  React.createElement(
                    PdfText,
                    { style: pdfStyles.hotelTitle },
                    pdfSafe(`${idx + 1}. ${h.name} (${h.categoryLabel})`)
                  ),
                  React.createElement(PdfText, { style: pdfStyles.hotelBadge }, pdfSafe(h.statusLabel))
                ),
                React.createElement(
                  PdfText,
                  { style: pdfStyles.hotelMetaLine },
                  pdfSafe(
                    `${h.address} | Distance: ${h.distanceToThisVenue.distanceKmLabel} (${h.distanceToThisVenue.travelTimeLabel}) | Transport: ${h.distanceToThisVenue.transportMode}`
                  )
                ),
                React.createElement(
                  PdfText,
                  { style: pdfStyles.hotelDetailLine },
                  pdfSafe(
                    `Inventory: ${s.totalBlockableRooms} Blockable (Single: ${s.singleBlockable}, Double: ${s.doubleBlockable}, Family: ${s.familyBlockable}, Suites: ${s.suiteBlockable}) | Tariffs (Offered + GST): Single ${s.singleOfferedInr > 0 ? `${pdfInr(s.singleOfferedInr)}${s.singleGstPercent ? ` + ${s.singleGstPercent}%` : ""}` : "-"} | Double ${s.doubleOfferedInr > 0 ? `${pdfInr(s.doubleOfferedInr)}${s.doubleGstPercent ? ` + ${s.doubleGstPercent}%` : ""}` : "-"} | Family ${s.familyOfferedInr > 0 ? `${pdfInr(s.familyOfferedInr)}${s.familyGstPercent ? ` + ${s.familyGstPercent}%` : ""}` : "-"} | Suite ${s.suiteOfferedInr > 0 ? `${pdfInr(s.suiteOfferedInr)}${s.suiteGstPercent ? ` + ${s.suiteGstPercent}%` : ""}` : "-"}`
                  )
                ),
                React.createElement(
                  PdfText,
                  { style: pdfStyles.hotelDetailLine },
                  pdfSafe(
                    `Check-in/Out: ${d.checkInTime || "-"} / ${d.checkOutTime || "-"} | Max Guests/Rm: ${d.maxGuestsPerRoom || "-"} | Extra Bed: ${d.extraBedsAvailable || "-"}${d.extraBedChargeInr ? ` (Rs. ${d.extraBedChargeInr}/night)` : ""} | Connecting Rms: ${d.connectingRoomsAvailable || "-"}${d.connectingRoomPairsCount ? ` (${d.connectingRoomPairsCount} pairs)` : ""}`
                  )
                ),
                React.createElement(
                  PdfText,
                  { style: pdfStyles.hotelDetailLine },
                  pdfSafe(
                    `Ratings (Rm/Toilet/HK): ${s.roomQuality || "-"} / ${s.toiletQuality || "-"} / ${s.housekeepingQuality || "-"} | Breakfast: ${s.breakfastIncluded || "-"} | Bus Parking: ${s.busParking || "-"} | Welcome Desk: ${s.welcomeDesk || "-"} | Lobby Mtg Rms: ${d.meetingRoomsLobby || "-"}`
                  )
                ),
                React.createElement(
                  PdfText,
                  { style: pdfStyles.hotelDetailLine },
                  pdfSafe(
                    `Room Block Terms: 7-Night Flat: ${d.flatRoomBlock7Nights || "-"} | 1:20 Comp: ${d.complimentaryRatio1to20 || "-"} | 10% Comm: ${d.commission10PercentOffer || "-"} | Planner Pts: ${d.meetingPlannerPoints || "-"} | 8-12m Online: ${d.advanceOnlineBooking8to12Months || "-"}${d.dateWindowPreferences ? ` | Date Prefs: ${d.dateWindowPreferences}` : ""} | Contact: ${[h.contactPerson, h.contactPhone].filter(Boolean).join(" / ") || "-"}`
                  )
                )
              );
            }),
          ]),

      // ---- Section 7: Media & Evidence Summary ----
      ...(totalMediaCount > 0
        ? [
            PdfSectionHeading("07", `Uploaded Evidence & Media Index (${totalMediaCount})`),
            React.createElement(
              PdfText,
              { style: { fontSize: 8, color: THEME.textMuted, marginBottom: 4 } },
              `Venue Photos: ${data.venuePhotos.length} | Venue Documents / Floorplans: ${data.venueDocuments.length} | Linked Hotel Media: ${data.hotels.reduce((s, h) => s + h.photos.length + h.documents.length, 0)} (View interactive photo gallery in the Web Presentation).`
            ),
            ...data.venuePhotos.slice(0, 12).map((p, idx) =>
              React.createElement(
                PdfText,
                { key: `vp-${idx}`, style: pdfStyles.listItem },
                pdfSafe(`- [Venue Photo] ${p.fileName} (${formatBytes(p.sizeBytes)}, uploaded by ${p.uploadedByName})`)
              )
            ),
            ...data.venueDocuments.slice(0, 12).map((d, idx) =>
              React.createElement(
                PdfText,
                { key: `vd-${idx}`, style: pdfStyles.listItem },
                pdfSafe(`- [Venue Doc] ${d.fileName} (${formatBytes(d.sizeBytes)}, uploaded by ${d.uploadedByName})`)
              )
            ),
          ]
        : []),

      // ---- Running Footer ----
      React.createElement(
        PdfView,
        { style: pdfStyles.footer, fixed: true },
        React.createElement(
          PdfText,
          null,
          pdfSafe(`Project Kochi - ${data.venue.referenceNo} ${data.venue.title} - Confidential`)
        ),
        React.createElement(PdfText, {
          render: ({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`,
        })
      )
    )
  );

  const bytes = await renderToBuffer(doc);
  return Buffer.from(bytes);
}
