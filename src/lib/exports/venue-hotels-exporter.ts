import React from "react";
import ExcelJS from "exceljs";
import {
  Document,
  Page,
  renderToBuffer,
  StyleSheet,
  Text,
  View,
} from "@react-pdf/renderer";
import {
  SUB_VENUE_TYPE_LABELS,
  type SubVenueComputedTotals,
  type SubVenueTypeCode,
  type VenueGeneralDetails,
} from "@/modules/surveys/sub-venue-spec";
import {
  formatHotelTypeLabel,
  type HotelChecklistSummary,
} from "@/modules/hotels/hotel-checklist-spec";
import { formatDateTimeIST } from "@/lib/utils";

export interface VenueHotelsReportData {
  generatedAtIso: string;
  preparedBy: string;
  venue: {
    referenceNo: string;
    title: string;
    locationName: string;
    address: string;
    city: string;
    status: string;
    visitDetails: VenueGeneralDetails;
  };
  combined: {
    selectedCount: number;
    totalCount: number;
    selectedNames: string[];
    totalSeatingCapacity: number;
    totalUsableAreaSqFt: number;
    totalTentAreaSqFt: number;
    totalParkingCars: number;
    totalAdditionalChairs: number;
    totalMensToilets: number;
    totalWomensToilets: number;
    totalGreenRooms: number;
    totalQuotedRentalInr: number;
    totalAdditionalCostInr: number;
    grandTotalInr: number;
  };
  subVenues: Array<{
    name: string;
    subVenueType: SubVenueTypeCode;
    isSelectedForEvent: boolean;
    totals: SubVenueComputedTotals;
    advantages: string;
    disadvantages: string;
  }>;
  hotels: Array<{
    name: string;
    category: string;
    address: string;
    status: string;
    summary: HotelChecklistSummary;
  }>;
}

function formatVenueAvailableDates(details: VenueGeneralDetails): string {
  const ranges = details.availableDateRanges?.filter(
    (r) => r.from.trim() !== "" || r.to.trim() !== ""
  );
  const rangesText =
    ranges && ranges.length > 0
      ? ranges.map((r) => (r.from && r.to ? `${r.from} to ${r.to}` : r.from || r.to)).join("; ")
      : details.availableDateFrom && details.availableDateTo
        ? `${details.availableDateFrom} to ${details.availableDateTo}`
        : details.availableDateFrom || "";
  return [rangesText, details.availableDates || ""].filter(Boolean).join(" • ") || "—";
}

function pdfInr(amount: number): string {
  return `Rs. ${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(
    Math.round(amount || 0)
  )}`;
}

export async function renderVenueHotelsReportXlsx(
  data: VenueHotelsReportData
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = data.preparedBy;
  wb.created = new Date();

  // Sheet 1: Venue & Combined Sub-Venues Summary
  const wsVenue = wb.addWorksheet("Venue & Sub-Venues");
  wsVenue.addRow(["PROJECT KOCHI — VENUE & SURROUNDING HOTELS REPORT"]);
  wsVenue.getRow(1).font = { bold: true, size: 14 };
  wsVenue.addRow([
    "Venue",
    `${data.venue.referenceNo} — ${data.venue.title}`,
    "Status",
    data.venue.status,
  ]);
  wsVenue.addRow([
    "Location",
    `${data.venue.locationName}, ${data.venue.address}, ${data.venue.city}`,
    "Generated",
    formatDateTimeIST(data.generatedAtIso),
  ]);
  wsVenue.addRow([
    "Contact Person",
    data.venue.visitDetails.contactPersonName || "—",
    "Prepared By",
    data.preparedBy,
  ]);
  wsVenue.addRow([
    "Available Event Dates",
    formatVenueAvailableDates(data.venue.visitDetails),
    "Decision-Maker",
    data.venue.visitDetails.decisionMakerStatus || "—",
  ]);
  wsVenue.addRow([]);

  wsVenue.addRow(["COMBINED SELECTED SUB-VENUES TOTALS"]);
  wsVenue.getRow(7).font = { bold: true, size: 11 };
  wsVenue.addRow(["Selected Sub-Venues", data.combined.selectedNames.join(", ") || "None"]);
  wsVenue.addRow(["Combined Seating Capacity", data.combined.totalSeatingCapacity]);
  wsVenue.addRow([
    "80% Mandatory Planning Capacity",
    Math.floor(data.combined.totalSeatingCapacity * 0.8),
  ]);
  wsVenue.addRow(["Combined Usable Area (sq. ft.)", data.combined.totalUsableAreaSqFt]);
  wsVenue.addRow(["Combined Car Parking", data.combined.totalParkingCars]);
  wsVenue.addRow(["Additional Chairs to Hire", data.combined.totalAdditionalChairs]);
  wsVenue.addRow([
    "Toilets (Men / Women) & Green Rooms",
    `${data.combined.totalMensToilets} M / ${data.combined.totalWomensToilets} W • ${data.combined.totalGreenRooms} Green Rooms`,
  ]);
  wsVenue.addRow(["Combined 3-Day Net Rental (INR)", data.combined.totalQuotedRentalInr]);
  wsVenue.addRow(["Combined Additional Setup & Taxes (INR)", data.combined.totalAdditionalCostInr]);
  const gtRow = wsVenue.addRow(["GRAND TOTAL VENUE ESTIMATE (INR)", data.combined.grandTotalInr]);
  gtRow.font = { bold: true };
  wsVenue.addRow([]);

  const subHeader = wsVenue.addRow([
    "Sub-Venue Name",
    "Type",
    "Included in Plan",
    "Area (sq. ft.)",
    "Seating (pax)",
    "Parking (cars)",
    "3-Day Rental (INR)",
    "Add-ons & Tax (INR)",
    "Sub-Venue Total (INR)",
    "Key Advantages",
    "Key Disadvantages",
  ]);
  subHeader.font = { bold: true };

  for (const sv of data.subVenues) {
    wsVenue.addRow([
      sv.name,
      SUB_VENUE_TYPE_LABELS[sv.subVenueType],
      sv.isSelectedForEvent ? "YES" : "NO",
      sv.totals.usableAreaSqFt,
      sv.totals.seatingCapacity,
      sv.totals.parkingCars,
      sv.totals.quotedRentalInr,
      sv.totals.additionalCostInr,
      sv.totals.totalEstimatedCostInr,
      sv.advantages || "—",
      sv.disadvantages || "—",
    ]);
  }
  wsVenue.columns.forEach((c) => {
    c.width = 22;
  });

  // Sheet 2: Sub-Venue Itemized ₹ Costs
  const wsCosts = wb.addWorksheet("Sub-Venue Cost Breakdown");
  const costHdr = wsCosts.addRow(["Sub-Venue", "Included", "Cost Item", "Amount (INR)"]);
  costHdr.font = { bold: true };
  for (const sv of data.subVenues) {
    for (const item of sv.totals.costBreakdown) {
      wsCosts.addRow([
        sv.name,
        sv.isSelectedForEvent ? "YES" : "NO",
        item.label,
        item.amountInr,
      ]);
    }
  }
  wsCosts.columns.forEach((c) => {
    c.width = 28;
  });

  // Sheet 3: Surrounding Hotels Comparison
  const wsHotels = wb.addWorksheet("Nearby Hotels");
  wsHotels.addRow([`HOTELS INSPECTED AROUND ${data.venue.title.toUpperCase()}`]);
  wsHotels.getRow(1).font = { bold: true, size: 13 };
  wsHotels.addRow([]);
  const hotelHdr = wsHotels.addRow([
    "Hotel Name",
    "Type",
    "Status",
    "Distance (km)",
    "Travel Time (min)",
    "Total Blockable Rooms",
    "Double Rooms Blockable",
    "Double Room Online Tariff (INR)",
    "Double Room Offered Tariff (INR)",
    "Family Rooms Blockable",
    "Family Room Offered Tariff (INR)",
    "Suites Blockable",
    "Suite Offered Tariff (INR)",
    "Room Quality",
    "Toilet Quality",
    "Housekeeping",
    "Breakfast",
    "Bus Parking",
    "Welcome Desk",
    "Complimentary Rooms",
    "Commission",
    "Available Stay Dates",
    "Contact Person",
    "Address",
  ]);
  hotelHdr.font = { bold: true };

  for (const h of data.hotels) {
    const s = h.summary;
    wsHotels.addRow([
      h.name,
      formatHotelTypeLabel(h.category),
      h.status.replace(/_/g, " "),
      s.distanceKm ?? "—",
      s.travelTimeMinutes ?? "—",
      s.totalBlockableRooms,
      s.doubleBlockable,
      s.doubleOnlineInr,
      s.doubleOfferedInr,
      s.familyBlockable,
      s.familyOfferedInr,
      s.suiteBlockable,
      s.suiteOfferedInr,
      s.roomQuality || "—",
      s.toiletQuality || "—",
      s.housekeepingQuality || "—",
      s.breakfastIncluded || "—",
      s.busParking || "—",
      s.welcomeDesk || "—",
      s.complimentaryRooms,
      s.commissionRate || "—",
      s.availableStayLabel,
      s.contactPersonName || "—",
      h.address,
    ]);
  }
  wsHotels.columns.forEach((c) => {
    c.width = 20;
  });

  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

const pdfStyles = StyleSheet.create({
  page: { padding: 28, fontSize: 9, fontFamily: "Helvetica", color: "#0f172a" },
  title: { fontSize: 15, fontWeight: 700, color: "#1d4ed8", marginBottom: 4 },
  subtitle: { fontSize: 9, color: "#475569", marginBottom: 12 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: 700,
    color: "#0f172a",
    backgroundColor: "#eff6ff",
    padding: 5,
    marginTop: 12,
    marginBottom: 6,
  },
  gridRow: { flexDirection: "row", gap: 8, marginBottom: 6 },
  kpiBox: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 6,
  },
  kpiLabel: { fontSize: 7.5, color: "#64748b" },
  kpiVal: { fontSize: 11, fontWeight: 700, marginTop: 2 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f1f5f9",
    borderBottomWidth: 1,
    borderBottomColor: "#94a3b8",
    padding: 4,
    fontWeight: 700,
    fontSize: 8,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.5,
    borderBottomColor: "#e2e8f0",
    padding: 4,
    fontSize: 8,
  },
  hotelCard: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 4,
    padding: 7,
    marginBottom: 6,
  },
  footer: {
    position: "absolute",
    bottom: 16,
    left: 28,
    right: 28,
    fontSize: 7.5,
    color: "#64748b",
    flexDirection: "row",
    justifyContent: "space-between",
  },
});

export async function renderVenueHotelsReportPdf(
  data: VenueHotelsReportData
): Promise<Buffer> {
  const totalHotelRooms = data.hotels.reduce(
    (sum, h) => (h.status === "REJECTED" ? sum : sum + h.summary.totalBlockableRooms),
    0
  );

  const doc = React.createElement(
    Document,
    null,
    React.createElement(
      Page,
      { size: "A4", style: pdfStyles.page },
      React.createElement(
        Text,
        { style: pdfStyles.title },
        `PROJECT KOCHI — VENUE & SURROUNDING HOTELS REPORT`
      ),
      React.createElement(
        Text,
        { style: pdfStyles.subtitle },
        `${data.venue.referenceNo} • ${data.venue.title} (${data.venue.locationName}, ${data.venue.city}) • Generated ${formatDateTimeIST(data.generatedAtIso)} • Prepared by ${data.preparedBy}`
      ),

      // Combined Venue KPIs
      React.createElement(
        Text,
        { style: pdfStyles.sectionTitle },
        `1. Venue Summary & Combined Selected Sub-Venues (${data.combined.selectedCount}/${data.combined.totalCount} Selected)`
      ),
      React.createElement(
        View,
        { style: pdfStyles.gridRow },
        React.createElement(
          View,
          { style: pdfStyles.kpiBox },
          React.createElement(Text, { style: pdfStyles.kpiLabel }, "Grand Total Venue Cost"),
          React.createElement(
            Text,
            { style: pdfStyles.kpiVal },
            pdfInr(data.combined.grandTotalInr)
          ),
          React.createElement(
            Text,
            { style: pdfStyles.kpiLabel },
            `Rent: ${pdfInr(data.combined.totalQuotedRentalInr)} + Add-ons/Tax: ${pdfInr(data.combined.totalAdditionalCostInr)}`
          )
        ),
        React.createElement(
          View,
          { style: pdfStyles.kpiBox },
          React.createElement(Text, { style: pdfStyles.kpiLabel }, "Combined Seating & Area"),
          React.createElement(
            Text,
            { style: pdfStyles.kpiVal },
            `${data.combined.totalSeatingCapacity.toLocaleString()} pax (80%: ${Math.floor(data.combined.totalSeatingCapacity * 0.8).toLocaleString()})`
          ),
          React.createElement(
            Text,
            { style: pdfStyles.kpiLabel },
            `${data.combined.totalUsableAreaSqFt.toLocaleString()} sq. ft. • Parking: ${data.combined.totalParkingCars} cars`
          )
        ),
        React.createElement(
          View,
          { style: pdfStyles.kpiBox },
          React.createElement(Text, { style: pdfStyles.kpiLabel }, "Nearby Hotels Inspected"),
          React.createElement(
            Text,
            { style: pdfStyles.kpiVal },
            `${data.hotels.length} Hotel${data.hotels.length === 1 ? "" : "s"}`
          ),
          React.createElement(
            Text,
            { style: pdfStyles.kpiLabel },
            `Total Blockable Rooms: ${totalHotelRooms.toLocaleString()}`
          )
        )
      ),
      data.venue.visitDetails.contactPersonName
        ? React.createElement(
            Text,
            { style: { marginBottom: 4, fontSize: 8.5 } },
            `Venue Contact: ${data.venue.visitDetails.contactPersonName} • Decision-Maker: ${data.venue.visitDetails.decisionMakerStatus || "—"} • Available Dates: ${formatVenueAvailableDates(data.venue.visitDetails)}`
          )
        : null,

      // Sub-Venues Table
      React.createElement(
        Text,
        { style: pdfStyles.sectionTitle },
        `2. Sub-Venue Breakdown (${data.subVenues.length})`
      ),
      React.createElement(
        View,
        { style: pdfStyles.tableHeader },
        React.createElement(Text, { style: { width: "26%" } }, "Sub-Venue"),
        React.createElement(Text, { style: { width: "16%" } }, "Type"),
        React.createElement(Text, { style: { width: "10%" } }, "In Plan"),
        React.createElement(Text, { style: { width: "12%" } }, "Seating"),
        React.createElement(Text, { style: { width: "18%" } }, "Net Rental"),
        React.createElement(Text, { style: { width: "18%" } }, "Total Cost")
      ),
      ...data.subVenues.map((sv, i) =>
        React.createElement(
          View,
          { key: `sv-${i}`, style: pdfStyles.tableRow },
          React.createElement(Text, { style: { width: "26%" } }, sv.name),
          React.createElement(
            Text,
            { style: { width: "16%" } },
            SUB_VENUE_TYPE_LABELS[sv.subVenueType]
          ),
          React.createElement(
            Text,
            { style: { width: "10%" } },
            sv.isSelectedForEvent ? "YES" : "No"
          ),
          React.createElement(
            Text,
            { style: { width: "12%" } },
            `${sv.totals.seatingCapacity.toLocaleString()}`
          ),
          React.createElement(
            Text,
            { style: { width: "18%" } },
            pdfInr(sv.totals.quotedRentalInr)
          ),
          React.createElement(
            Text,
            { style: { width: "18%", fontWeight: 700 } },
            pdfInr(sv.totals.totalEstimatedCostInr)
          )
        )
      ),

      // Surrounding Hotels Section
      React.createElement(
        Text,
        { style: pdfStyles.sectionTitle },
        `3. Surrounding Hotels Inspected Near ${data.venue.title} (${data.hotels.length})`
      ),
      data.hotels.length === 0
        ? React.createElement(
            Text,
            { style: { fontSize: 8.5, color: "#64748b" } },
            "No hotels have been linked to this venue yet. Link hotels from the Hotels & Stays page."
          )
        : React.createElement(
            View,
            null,
            ...data.hotels.map((h, idx) => {
              const s = h.summary;
              return React.createElement(
                View,
                { key: `h-${idx}`, style: pdfStyles.hotelCard, wrap: false },
                React.createElement(
                  Text,
                  { style: { fontSize: 9.5, fontWeight: 700, marginBottom: 2 } },
                  `${idx + 1}. ${h.name} (${formatHotelTypeLabel(h.category)}) — ${h.status.replace(/_/g, " ")}`
                ),
                React.createElement(
                  Text,
                  { style: { fontSize: 8, color: "#475569", marginBottom: 3 } },
                  `${h.address} • Distance: ${s.distanceKm != null ? `${s.distanceKm} km` : "—"} • Travel Time: ${s.travelTimeMinutes != null ? `${s.travelTimeMinutes} min` : "—"} • Contact: ${s.contactPersonName || "—"}`
                ),
                React.createElement(
                  Text,
                  { style: { fontSize: 8, marginBottom: 2 } },
                  `Blockable Rooms: ${s.totalBlockableRooms} (Double: ${s.doubleBlockable}, Family: ${s.familyBlockable}, Suites: ${s.suiteBlockable}) • Double Room Tariff: ${s.doubleOfferedInr > 0 ? pdfInr(s.doubleOfferedInr) : "—"} (Online: ${s.doubleOnlineInr > 0 ? pdfInr(s.doubleOnlineInr) : "—"}) • Family Tariff: ${s.familyOfferedInr > 0 ? pdfInr(s.familyOfferedInr) : "—"} • Suite Tariff: ${s.suiteOfferedInr > 0 ? pdfInr(s.suiteOfferedInr) : "—"}`
                ),
                React.createElement(
                  Text,
                  { style: { fontSize: 8, color: "#334155" } },
                  `Ratings (Room/Toilet/HK): ${s.roomQuality || "—"} / ${s.toiletQuality || "—"} / ${s.housekeepingQuality || "—"} • Breakfast: ${s.breakfastIncluded || "—"} • Bus Parking: ${s.busParking || "—"} • Welcome Desk: ${s.welcomeDesk || "—"} • Free Rooms: ${s.complimentaryRooms} • Commission: ${s.commissionRate || "—"}`
                )
              );
            })
          ),

      React.createElement(
        View,
        { style: pdfStyles.footer, fixed: true },
        React.createElement(Text, null, "Project Kochi — Confidential Internal Report"),
        React.createElement(Text, {
          render: ({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`,
        })
      )
    )
  );

  return renderToBuffer(doc);
}
