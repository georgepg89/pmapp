import { describe, expect, it } from "vitest";
import {
  mergeChecklistResponses,
  type GenericChecklistAnswer,
} from "@/lib/checklist-merge";

describe("Smart Field-Level Checklist Merge", () => {
  it("preserves User A's concurrently saved answers when User B saves different sections", () => {
    // Latest DB state after User A saved Section 1
    const dbAfterUserA = {
      seatingCapacity: { value: "4500", comment: "Measured by User A" },
      quotedRentalInr: { value: "6500000" },
    };

    // User B had opened the form BEFORE User A saved, so User B's form has blank Section 1,
    // and User B only filled Section 2 (parking & restrooms)
    const userBIncoming = {
      seatingCapacity: { value: "" },
      parkingCars: { value: "1200" },
      restroomsCount: { value: "60", comment: "Clean" },
    };

    const merged = mergeChecklistResponses(dbAfterUserA, userBIncoming, [
      "parkingCars",
      "restroomsCount",
    ]);

    // User A's answers are preserved!
    expect(merged.seatingCapacity).toEqual({ value: "4500", comment: "Measured by User A" });
    expect(merged.quotedRentalInr).toEqual({ value: "6500000" });
    // User B's new answers are saved!
    expect(merged.parkingCars).toEqual({ value: "1200" });
    expect(merged.restroomsCount).toEqual({ value: "60", comment: "Clean" });
  });

  it("allows a user to intentionally clear a field they explicitly edited", () => {
    const dbExisting = {
      seatingCapacity: { value: "4500" },
      parkingCars: { value: "800" },
    };

    const incoming = {
      seatingCapacity: { value: "4500" },
      parkingCars: { value: "", comment: "" },
    };

    const merged = mergeChecklistResponses(dbExisting, incoming, ["parkingCars"]);

    expect(merged.seatingCapacity).toEqual({ value: "4500" });
    expect(merged.parkingCars).toBeUndefined();
  });

  it("preserves multi-date ranges and INR tariff pairs for hotel checklists", () => {
    const dbExisting = {
      availableStayDates: {
        value: "2027-11-12 to 2027-11-14",
        ranges: [{ from: "2027-11-12", to: "2027-11-14" }],
      },
    };

    const userBIncoming: Record<string, GenericChecklistAnswer> = {
      doubleRoomPricesInr: { value: "14500", secondaryValue: "11800" },
    };

    const merged = mergeChecklistResponses(dbExisting, userBIncoming, [
      "doubleRoomPricesInr",
    ]);

    expect(merged.availableStayDates?.ranges).toEqual([
      { from: "2027-11-12", to: "2027-11-14" },
    ]);
    expect(merged.doubleRoomPricesInr).toEqual({
      value: "14500",
      secondaryValue: "11800",
    });
  });
});
