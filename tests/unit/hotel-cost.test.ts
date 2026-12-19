import { describe, expect, it } from "vitest";
import { calculateHotelStayCost } from "@/modules/hotels/service";
import { computeHotelChecklistSummary } from "@/modules/hotels/hotel-checklist-spec";

describe("Hotel stay Decimal cost calculation", () => {
  it("calculates room-nights base cost, GST, and total without floating-point drift", () => {
    const result = calculateHotelStayCost({
      blockedRooms: 120,
      nights: 3,
      ratePerNight: "6500.50",
      gstPercent: "18",
    });

    // 120 * 3 * 6500.50 = 2,340,180.00
    // 18% GST = 421,232.40
    // Total = 2,761,412.40
    expect(result.baseCost.toFixed(2)).toBe("2340180.00");
    expect(result.gstAmount.toFixed(2)).toBe("421232.40");
    expect(result.totalWithGst.toFixed(2)).toBe("2761412.40");
  });

  it("summarizes Rooming Coordinator hotel inspection checklist rooms, prices, and ratings", () => {
    const summary = computeHotelChecklistSummary({
      distanceKm: { value: "3.5" },
      travelTimeMinutes: { value: "12" },
      totalRoomsAvailable: { value: "180" },
      doubleRoomsBlockable: { value: "60" },
      doubleRoomPricesInr: { value: "7500", secondaryValue: "5500" },
      familyRoomsBlockable: { value: "15" },
      familyRoomPricesInr: { value: "11000", secondaryValue: "8500" },
      suitesBlockable: { value: "5" },
      suitePricesInr: { value: "18000", secondaryValue: "14000" },
      roomQuality: { value: "Excellent" },
      toiletQuality: { value: "Good" },
      housekeepingQuality: { value: "Excellent" },
      complimentaryRooms: { value: "3" },
      commissionRate: { value: "10%" },
    });

    expect(summary.distanceKm).toBe(3.5);
    expect(summary.travelTimeMinutes).toBe(12);
    expect(summary.totalBlockableRooms).toBe(80);
    expect(summary.doubleOnlineInr).toBe(7500);
    expect(summary.doubleOfferedInr).toBe(5500);
    // 60*5500 + 15*8500 + 5*14000 = 330000 + 127500 + 70000 = 527500
    expect(summary.estimatedPerNightInr).toBe(527500);
    expect(summary.roomQuality).toBe("Excellent");
    expect(summary.complimentaryRooms).toBe(3);
  });
});
