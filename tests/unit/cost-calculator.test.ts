import { describe, expect, it } from "vitest";
import { calculateCostVersionTotals } from "@/modules/costs/calculator";

describe("Decimal cost calculation engine", () => {
  it("computes line, category, contingency, tax, and grand totals without float drift", () => {
    const result = calculateCostVersionTotals({
      items: [
        { categoryId: "cat-util", quantity: "0.1", unitPrice: "0.2" },
        { categoryId: "cat-util", quantity: "3", unitPrice: "33.3333" },
        { categoryId: "cat-equip", quantity: "2", unitPrice: "500.50" },
      ],
      contingencyPercent: "10",
      taxPercent: "8.25",
      additionalCharges: "100.00",
    });

    // 0.02 + 99.9999 + 1001.00 = 1101.0199
    expect(result.lineTotals[0]?.toFixed(4)).toBe("0.0200");
    expect(result.categoryTotals.get("cat-util")?.toFixed(4)).toBe("100.0199");
    expect(result.subtotalAmount.toFixed(4)).toBe("1101.0199");
    expect(result.contingencyAmount.toFixed(4)).toBe("110.1020");
    // Taxable base = 1101.0199 + 110.1020 + 100.00 = 1311.1219
    // Tax = 1311.1219 * 0.0825 = 108.16755675 -> 108.1676
    expect(result.taxAmount.toFixed(4)).toBe("108.1676");
    expect(result.grandTotalAmount.toFixed(4)).toBe("1419.2895");
  });
});
