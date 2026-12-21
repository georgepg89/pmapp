import { describe, expect, it } from "vitest";
import {
  computeCombinedSubVenuesSummary,
  computeSubVenueTotals,
  formatIndianFigures,
  formatInr,
  formatInrScaleHint,
  parseDigitsNumber,
  sanitizeNumericRangeInput,
} from "@/modules/surveys/sub-venue-spec";

describe("Sub-Venue Field Checklist & INR Combination Calculator", () => {
  it("calculates Indoor / Exhibition Hall rental, add-on ₹ costs, seating, and area accurately", () => {
    const totals = computeSubVenueTotals("INDOOR_HALL", {
      usableAreaSqFt: { value: "45000", comment: "Pillar-less main convention hall" },
      seatingCapacity: { value: "4500" },
      additionalChairsToHire: { value: "1000" },
      parkingCapacityCars: { value: "600" },
      mensToiletsCount: { value: "24" },
      womensToiletsCount: { value: "20" },
      greenRoomsCount: { value: "3" },
      quotedRentalInr: { value: "1800000" },
      costAcInr: { value: "150000" },
      costAvInr: { value: "350000" },
      costChairHireInr: { value: "50000" },
      taxesDepositsChargesInr: { value: "324000" },
    });

    expect(totals.usableAreaSqFt).toBe(45000);
    expect(totals.seatingCapacity).toBe(4500);
    expect(totals.additionalChairs).toBe(1000);
    expect(totals.parkingCars).toBe(600);
    expect(totals.mensToilets).toBe(24);
    expect(totals.womensToilets).toBe(20);
    expect(totals.greenRooms).toBe(3);
    expect(totals.quotedRentalInr).toBe(1800000);
    expect(totals.addonCostsInr).toBe(550000);
    expect(totals.taxesAndFeesInr).toBe(324000);
    expect(totals.additionalCostInr).toBe(874000);
    expect(totals.totalEstimatedCostInr).toBe(2674000);
  });

  it("combines multiple selected sub-venues and excludes unselected sub-venues", () => {
    const subVenues = [
      {
        id: "sv-1",
        name: "Hall A (Indoor)",
        subVenueType: "INDOOR_HALL" as const,
        isSelectedForEvent: true,
        responses: {
          usableAreaSqFt: { value: 40000 },
          seatingCapacity: { value: 4000 },
          parkingCapacityCars: { value: 500 },
          quotedRentalInr: { value: 1500000 },
          costAvInr: { value: 300000 },
        },
      },
      {
        id: "sv-2",
        name: "Exhibition Hall B",
        subVenueType: "EXHIBITION_HALL" as const,
        isSelectedForEvent: true,
        responses: {
          usableAreaSqFt: { value: 35000 },
          seatingCapacity: { value: 3500 },
          parkingCapacityCars: { value: 400 },
          quotedRentalInr: { value: 1200000 },
          costAcInr: { value: 200000 },
        },
      },
      {
        id: "sv-3",
        name: "Outdoor Waterfront Lawn",
        subVenueType: "OUTDOOR" as const,
        isSelectedForEvent: false,
        responses: {
          usableAreaSqFt: { value: 90000 },
          germanTentAreaSqFt: { value: 60000 },
          seatingCapacity: { value: 6000 },
          parkingCapacityCars: { value: 1000 },
          quotedRentalInr: { value: 900000 },
          costGermanTentInr: { value: 1600000 },
        },
      },
    ];

    const combined = computeCombinedSubVenuesSummary(subVenues);
    expect(combined.totalCount).toBe(3);
    expect(combined.selectedCount).toBe(2);
    expect(combined.totalSeatingCapacity).toBe(7500);
    expect(combined.totalUsableAreaSqFt).toBe(75000);
    expect(combined.totalParkingCars).toBe(900);
    expect(combined.totalQuotedRentalInr).toBe(2700000);
    expect(combined.totalAdditionalCostInr).toBe(500000);
    expect(combined.grandTotalInr).toBe(3200000);

    // Single sub-venue selection mode ("Use Only This")
    const onlyOutdoor = computeCombinedSubVenuesSummary(
      subVenues.map((s) => ({ ...s, isSelectedForEvent: s.id === "sv-3" }))
    );
    expect(onlyOutdoor.selectedCount).toBe(1);
    expect(onlyOutdoor.totalSeatingCapacity).toBe(6000);
    expect(onlyOutdoor.totalTentAreaSqFt).toBe(60000);
    expect(onlyOutdoor.grandTotalInr).toBe(2500000);
    expect(formatInr(onlyOutdoor.grandTotalInr)).toBe("₹25,00,000");
  });

  it("formats Indian Rupee figures consistently and includes paired area costs (rooms, setup days, stage, acoustics)", () => {
    expect(formatIndianFigures("1500000")).toBe("15,00,000");
    expect(formatInrScaleHint("1500000")).toBe("₹ 15.00 Lakh");
    expect(formatInrScaleHint("25000000")).toBe("₹ 2.50 Crore");

    const totals = computeSubVenueTotals("INDOOR_HALL", {
      quotedRentalInr: { value: "10,00,000" },
      costAdditionalRoomsInr: { value: "50,000" },
      costOfficeRoomsInr: { value: "25,000" },
      costStorageRoomsInr: { value: "15,000" },
      costSetupDaysInr: { value: "1,00,000" },
      costAcousticsInr: { value: "75,000" },
      costStageSetupInr: { value: "1,35,000" },
      costOtherMiscInr: { value: "20,000" },
    });

    expect(totals.quotedRentalInr).toBe(1000000);
    expect(totals.additionalCostInr).toBe(420000);
    expect(totals.totalEstimatedCostInr).toBe(1420000);
  });

  it("supports numeric ranges like 600-650 and 12,00,000-15,00,000 without concatenating digits", () => {
    expect(sanitizeNumericRangeInput("600-650", false)).toBe("600-650");
    expect(sanitizeNumericRangeInput("600-650-700", false)).toBe("600-650700");
    expect(formatIndianFigures("600-650")).toBe("600-650");
    expect(formatIndianFigures("600-")).toBe("600-");
    expect(formatIndianFigures("5000-5500")).toBe("5,000-5,500");
    expect(formatIndianFigures("1200000-1500000")).toBe("12,00,000-15,00,000");
    expect(formatInrScaleHint("1200000-1500000")).toBe("₹ 12.00 Lakh – ₹ 15.00 Lakh");

    expect(parseDigitsNumber("600-650")).toBe(625);
    expect(parseDigitsNumber("600-")).toBe(600);
    expect(parseDigitsNumber("12,00,000-15,00,000")).toBe(1350000);

    const totals = computeSubVenueTotals("INDOOR_HALL", {
      seatingCapacity: { value: "600-650" },
      quotedRentalInr: { value: "1200000-1500000" },
    });
    expect(totals.seatingCapacity).toBe(625);
    expect(totals.quotedRentalInr).toBe(1350000);
  });
});
