import { describe, expect, it } from "vitest";
import { calculateHotelStayCost } from "@/modules/hotels/service";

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
});
