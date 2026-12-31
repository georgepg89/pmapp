import { describe, expect, it } from "vitest";
import {
  extractSubVenueReportSections,
  resolveHotelDistanceForVenue,
  type VenueHotelsReportData,
} from "@/modules/reports/venue-hotels-data";
import {
  renderVenueHotelsReportDocx,
  renderVenueHotelsReportPdf,
  renderVenueHotelsReportXlsx,
} from "@/lib/exports/venue-hotels-exporter";
import {
  renderCostBreakdownPdf,
  renderCostBreakdownXlsx,
} from "@/lib/exports/cost-exporter";

const SAMPLE_VENUE_REPORT: VenueHotelsReportData = {
  generatedAtIso: "2026-12-30T08:00:00.000Z",
  preparedBy: "George P George (gpg)",
  venue: {
    id: "venue-1",
    referenceNo: "SRV-2026-0001",
    title: "ADLUX International Convention Centre",
    locationName: "Karukutty, Angamaly",
    address: "NH 544, Angamaly",
    city: "Kochi",
    state: "Kerala",
    country: "India",
    venueType: "HYBRID",
    distanceFromAirportKm: "12.5",
    surveyDate: "2026-12-20T05:30:00.000Z",
    status: "UNDER_REVIEW",
    description: "Premier convention centre near Cochin International Airport.",
    overallEvaluation: "Strong candidate with large pillar-less halls and ample parking.",
    ownerName: "George P George",
    createdByName: "George P George",
    updatedByName: "George P George",
    updatedAt: "2026-12-29T10:00:00.000Z",
    availableDatesLabel: "2028-01-14 to 2028-01-16",
    visitDetails: {
      inspectionDateTime: "20 Dec 2026, 11:00 AM IST",
      contactPersonName: "Mr. Rajesh Kumar — General Manager",
      teamResponsiveness: "Excellent — Very Cooperative & Proactive",
      decisionMakerStatus: "Yes — Authorised Decision-Maker",
      generalVenueComments: "Includes backup DG and wide porch drop-off.",
    },
  },
  combined: {
    selectedCount: 1,
    totalCount: 1,
    selectedNames: ["Main Convention Hall"],
    totalSeatingCapacity: 5000,
    planningCapacity80: 4000,
    totalUsableAreaSqFt: 48000,
    totalTentAreaSqFt: 0,
    totalParkingCars: 1200,
    totalAdditionalChairs: 500,
    totalMensToilets: 30,
    totalWomensToilets: 32,
    totalGreenRooms: 4,
    totalQuotedRentalInr: 1500000,
    totalAddonCostsInr: 250000,
    totalTaxesAndFeesInr: 270000,
    totalAdditionalCostInr: 520000,
    grandTotalInr: 2020000,
  },
  subVenues: [
    {
      id: "sv-1",
      name: "Main Convention Hall",
      subVenueType: "INDOOR_HALL",
      subVenueTypeLabel: "Indoor Hall / Auditorium",
      isSelectedForEvent: true,
      totals: {
        usableAreaSqFt: 48000,
        tentAreaSqFt: 0,
        seatingCapacity: 5000,
        additionalChairs: 500,
        parkingCars: 1200,
        mensToilets: 30,
        womensToilets: 32,
        greenRooms: 4,
        quotedRentalInr: 1500000,
        taxesAndFeesInr: 270000,
        addonCostsInr: 250000,
        additionalCostInr: 520000,
        totalEstimatedCostInr: 2020000,
        answeredCount: 15,
        totalQuestions: 45,
        costBreakdown: [
          { key: "quotedRentalInr", label: "3-Day Net Venue Rental", amountInr: 1500000 },
          { key: "costAvInr", label: "Additional Video / AV Cost (₹)", amountInr: 250000 },
          { key: "taxesDepositsChargesInr", label: "GST & Service Charges", amountInr: 270000 },
        ],
      },
      advantages: "Pillar-less clear span\nAmple 1,200 car parking",
      disadvantages: "Requires supplemental LED screens",
      inspectedByName: "George P George",
      updatedAt: "2026-12-29T10:00:00.000Z",
      sections: [
        {
          id: "space_layout",
          title: "1. Hall Space, Layout & Access",
          rows: [
            {
              key: "usableAreaSqFt",
              label: "Total usable area of the hall (in sq. ft.)",
              value: "48,000 sq. ft.",
              comment: "Verified from CAD layout",
            },
          ],
        },
      ],
    },
  ],
  advantages: [
    { source: "Main Convention Hall", title: "Pillar-less clear span" },
    { source: "Main Convention Hall", title: "Ample 1,200 car parking" },
  ],
  disadvantages: [
    { source: "Main Convention Hall", title: "Requires supplemental LED screens" },
  ],
  risksAndOpportunities: [],
  hotels: [
    {
      id: "hotel-1",
      name: "Courtyard by Marriott Kochi Airport",
      category: "FIVE_STAR",
      categoryLabel: "5-Star",
      area: "Nedumbassery",
      address: "Opposite Cochin International Airport",
      status: "PROPOSAL_RECEIVED",
      statusLabel: "PROPOSAL RECEIVED",
      contactPerson: "Ms. Anitha Nair",
      contactPhone: "+91 98470 00000",
      contactEmail: "sales@hotel.example",
      notes: "Strong group block flexibility.",
      mealPlan: "CP (Breakfast Included)",
      distanceToThisVenue: {
        distanceKmLabel: "8.5 km",
        distanceKmNum: 8.5,
        transportMode: "Event Bus / Shuttle + Cab + Auto",
        travelTimeLabel: "14 min",
        travelTimeMin: 14,
        comment: "Direct NH highway access",
      },
      summary: {
        answeredCount: 28,
        totalQuestions: 32,
        distanceKm: 8.5,
        travelTimeMinutes: 14,
        totalRoomsAvailable: 106,
        singleBlockable: 15,
        doubleBlockable: 60,
        familyBlockable: 10,
        suiteBlockable: 5,
        totalBlockableRooms: 90,
        singleOnlineInr: 7200,
        singleOfferedInr: 5500,
        singleGstPercent: "12",
        doubleOnlineInr: 8500,
        doubleOfferedInr: 6200,
        doubleGstPercent: "12",
        familyOnlineInr: 11000,
        familyOfferedInr: 8500,
        familyGstPercent: "18",
        suiteOnlineInr: 16000,
        suiteOfferedInr: 12000,
        suiteGstPercent: "18",
        estimatedPerNightInr: 517000,
        roomQuality: "Excellent",
        toiletQuality: "Excellent",
        housekeepingQuality: "Excellent",
        breakfastIncluded: "Yes — Buffet Breakfast Included",
        busParking: "Yes — Dedicated Bus Parking Space",
        welcomeDesk: "Yes — Complimentary",
        complimentaryRooms: 3,
        commissionRate: "10%",
        contactPersonName: "Ms. Anitha Nair",
        availableStayLabel: "2028-01-13 to 2028-01-17",
      },
      details: {
        visitDateTime: "21 Dec 2026, 03:00 PM IST",
        teamResponsiveness: "Excellent — Very Cooperative & Proactive",
        decisionMakerStatus: "Yes — Authorised Decision-Maker",
        nearbyHotels: "Flora Airport Hotel (1.2 km)",
        checkInTime: "2:00 PM — Flexible (Early Check-in Possible)",
        checkOutTime: "12:00 PM — Flexible (Late Check-out Possible)",
        singleRoomsAvailable: "20",
        doubleRoomsAvailable: "80",
        familyRoomsAvailable: "16",
        suitesAvailable: "10",
        maxGuestsPerRoom: "3",
        extraBedsAvailable: "Yes",
        extraBedChargeInr: "1500",
        connectingRoomsAvailable: "Yes",
        connectingRoomPairsCount: "12",
        roomConcerns: "No Concerns — Clean, Fresh & Quiet",
        restaurantAvailable: "Yes",
        meetingRoomsLobby: "Yes — Complimentary",
        swimmingPoolAvailable: "Yes",
        flatRoomBlock7Nights: "Yes",
        complimentaryRatio1to20: "Yes",
        commission10PercentOffer: "Yes",
        meetingPlannerPoints: "Yes",
        advanceOnlineBooking8to12Months: "Yes",
        dateWindowPreferences: "1st: 2028-01-12 to 2028-01-19",
        paymentMethods: "Credit Card, Bank Transfer / NEFT, GPay / UPI",
        advanceBookingPeriod: "More than 12 Months",
        minPaymentDays: "25%–50% Token Advance (Note terms in comments)",
        photographsTaken: "Yes — Complete Photos Taken",
      },
      sections: [],
      photos: [],
      documents: [],
    },
  ],
  hotelTotals: {
    totalHotels: 1,
    activeHotels: 1,
    totalBlockableRooms: 90,
    totalSingleBlockable: 15,
    totalDoubleBlockable: 60,
    totalFamilyBlockable: 10,
    totalSuiteBlockable: 5,
    avgDoubleOfferedInr: 6200,
    minDoubleOfferedInr: 6200,
    maxDoubleOfferedInr: 6200,
  },
  venuePhotos: [
    {
      id: "att-1",
      fileName: "main-hall-aerial.jpg",
      mimeType: "image/jpeg",
      sizeBytes: 420000,
      isImage: true,
      uploadedByName: "George P George",
      createdAt: "2026-12-29T09:00:00.000Z",
      inlineUrl: "/api/attachments/att-1/download?inline=1",
      downloadUrl: "/api/attachments/att-1/download",
      entityLabel: "ADLUX International Convention Centre",
    },
  ],
  venueDocuments: [
    {
      id: "att-2",
      fileName: "adlux-floorplan.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1250000,
      isImage: false,
      uploadedByName: "George P George",
      createdAt: "2026-12-29T09:05:00.000Z",
      inlineUrl: "/api/attachments/att-2/download?inline=1",
      downloadUrl: "/api/attachments/att-2/download",
      entityLabel: "ADLUX International Convention Centre",
    },
  ],
};

describe("Executive Venue + Hotels & Cost Breakdown Reports", () => {
  it("resolves venue-specific distance and travel time for multi-venue linked hotels", () => {
    const resolved = resolveHotelDistanceForVenue({
      surveyId: "venue-b",
      surveyTitle: "KINFRA Convention Centre",
      responses: {
        primaryDistanceVenue: { value: "venue-a" },
        distanceKm: { value: "3.2" },
        travelTimeMinutes: { value: "8" },
        transportModes: { value: "Walking Distance to Venue" },
        additionalVenueDistances: {
          venueDistances: [
            {
              surveyId: "venue-b",
              venueName: "KINFRA Convention Centre",
              distanceKm: "11.5-12.5",
              transportMode: "Event Bus / Shuttle + Cab + Auto",
              travelTimeMinutes: "22-25",
              comment: "Via Seaport-Airport Rd",
            },
          ],
        },
      },
      fallbackDistanceKm: 3.2,
      fallbackTravelMinutes: 8,
    });

    expect(resolved.distanceKmLabel).toBe("11.5-12.5 km");
    expect(resolved.distanceKmNum).toBe(12);
    expect(resolved.travelTimeLabel).toBe("22-25 min");
    expect(resolved.transportMode).toBe("Event Bus / Shuttle + Cab + Auto");
    expect(resolved.comment).toBe("Via Seaport-Airport Rd");
  });

  it("extracts structured sub-venue sections including comments and paired INR costs", () => {
    const sections = extractSubVenueReportSections("INDOOR_HALL", {
      usableAreaSqFt: { value: "45000", comment: "Measured on site" },
      acAvailable: { value: "Yes — Central AC (Charged Extra / Per Hour)" },
      costAcInr: { value: "180000" },
    });

    expect(sections.length).toBe(2);
    expect(sections[0]?.rows[0]?.value).toBe("45,000 sq. ft.");
    expect(sections[0]?.rows[0]?.comment).toBe("Measured on site");
    expect(sections[1]?.rows[0]?.costInr).toBe(180000);
  });

  it("generates valid PDF, Word (.docx), and Excel (.xlsx) buffers for Venue + Hotels Report", async () => {
    const [pdfBuf, docxBuf, xlsxBuf] = await Promise.all([
      renderVenueHotelsReportPdf(SAMPLE_VENUE_REPORT),
      renderVenueHotelsReportDocx(SAMPLE_VENUE_REPORT),
      renderVenueHotelsReportXlsx(SAMPLE_VENUE_REPORT),
    ]);

    expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(docxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
    expect(xlsxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
  });

  it("generates valid executive PDF and Excel buffers for Cost Breakdown", async () => {
    const payload = {
      surveyReferenceNo: "SRV-2026-0001",
      surveyTitle: "ADLUX Convention Centre",
      estimateTitle: "Primary Venue Costing",
      versionNumber: 2,
      status: "APPROVED",
      currency: "INR",
      preparedBy: "George P George",
      subtotal: "1500000.00",
      contingencyPercent: "5.00",
      contingencyAmount: "75000.00",
      taxPercent: "18.00",
      taxAmount: "283500.00",
      additionalCharges: "50000.00",
      grandTotal: "1908500.00",
      lineItems: [
        {
          categoryName: "Venue Rental",
          description: "3-Day Main Hall Rental",
          quantity: "3",
          unit: "days",
          unitPrice: "500000.00",
          lineTotal: "1500000.00",
          costStatus: "CONFIRMED",
          vendorName: "ADLUX Management",
        },
      ],
    };

    const [pdfBuf, xlsxBuf] = await Promise.all([
      renderCostBreakdownPdf(payload),
      renderCostBreakdownXlsx(payload),
    ]);

    expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(xlsxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
  });
});
