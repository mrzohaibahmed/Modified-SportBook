import { describe, it, expect } from "vitest";
import { normalizeRequestedSlots, MAX_SLOTS_PER_BOOKING, sameSlotSet } from "@/lib/booking/slots";
import { computeItemHours, computeItemsTotalPrice } from "@/lib/dynamic-pricing";

const ground = { numberOfCourts: 2 };

describe("normalizeRequestedSlots (server-side slot grid)", () => {
  it("accepts whole-hour slots, including the last slot of the day", () => {
    const result = normalizeRequestedSlots(
      [
        { startTime: "23:00", endTime: "24:00", court: 2 },
        { startTime: "10:00", endTime: "11:00", court: "1" },
      ],
      ground
    );
    expect(result.ok).toBe(true);
    expect(result.slots).toEqual([
      { startTime: "10:00", endTime: "11:00", court: 1 },
      { startTime: "23:00", endTime: "24:00", court: 2 },
    ]);
  });

  it("fills in the canonical end time when the client omits it", () => {
    const result = normalizeRequestedSlots([{ startTime: "09:00", court: 1 }], ground);
    expect(result.ok).toBe(true);
    expect(result.slots[0].endTime).toBe("10:00");
  });

  it.each([
    ["a one-minute slot", { startTime: "10:00", endTime: "10:01", court: 1 }],
    ["a negative-duration slot", { startTime: "23:00", endTime: "00:01", court: 1 }],
    ["a 23-hour slot", { startTime: "00:00", endTime: "23:00", court: 1 }],
    ["a slot not on the hour", { startTime: "10:30", endTime: "11:30", court: 1 }],
    ["a garbage time", { startTime: "<img src=x>", endTime: "11:00", court: 1 }],
    ["a court the ground doesn't have", { startTime: "10:00", endTime: "11:00", court: 3 }],
    ["court 0", { startTime: "10:00", endTime: "11:00", court: 0 }],
    ["a fractional court", { startTime: "10:00", endTime: "11:00", court: 1.5 }],
  ])("rejects %s", (_label, slot) => {
    expect(normalizeRequestedSlots([slot], ground).ok).toBe(false);
  });

  it("rejects the price-manipulation combo from the audit (23h booking for ~1 minute's price)", () => {
    const result = normalizeRequestedSlots(
      [
        { startTime: "00:00", endTime: "23:00", court: 1 },
        { startTime: "23:00", endTime: "00:01", court: 2 },
      ],
      ground
    );
    expect(result.ok).toBe(false);
  });

  it("rejects duplicates and oversized selections", () => {
    const dup = { startTime: "10:00", endTime: "11:00", court: 1 };
    expect(normalizeRequestedSlots([dup, dup], ground).ok).toBe(false);

    const tooMany = Array.from({ length: MAX_SLOTS_PER_BOOKING + 1 }, (_, i) => ({
      startTime: `${String(i).padStart(2, "0")}:00`,
      court: 1,
    }));
    expect(normalizeRequestedSlots(tooMany, ground).ok).toBe(false);
  });

  it("compares slot sets regardless of order", () => {
    const a = [
      { startTime: "10:00", endTime: "11:00", court: 1 },
      { startTime: "11:00", endTime: "12:00", court: 1 },
    ];
    expect(sameSlotSet(a, [...a].reverse())).toBe(true);
    expect(sameSlotSet(a, a.slice(0, 1))).toBe(false);
  });
});

describe("pricing math", () => {
  it("treats 24:00 as end of day without relying on Date parsing", () => {
    expect(computeItemHours("23:00", "24:00")).toBe(1);
    expect(computeItemHours("10:00", "11:00")).toBe(1);
  });

  it("refuses to price a zero/negative/invalid slot instead of lowering the total", () => {
    expect(() =>
      computeItemsTotalPrice([
        { startTime: "00:00", endTime: "23:00", pricePerHour: 5000 },
        { startTime: "23:00", endTime: "00:01", pricePerHour: 5000 },
      ])
    ).toThrow();
    expect(() => computeItemsTotalPrice([{ startTime: "10:00", endTime: "abc", pricePerHour: 5000 }])).toThrow();
    expect(() => computeItemsTotalPrice([{ startTime: "10:00", endTime: "11:00", pricePerHour: -1 }])).toThrow();
  });

  it("prices valid slots per hour", () => {
    expect(
      computeItemsTotalPrice([
        { startTime: "10:00", endTime: "11:00", pricePerHour: 5000 },
        { startTime: "23:00", endTime: "24:00", pricePerHour: 6000 },
      ])
    ).toBe(11000);
  });
});
