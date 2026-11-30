import { describe, it, expect } from "vitest";
import {
  getLocalDateString,
  getLocalHour,
  getFirstBookableHourForDate,
  zonedDateTimeToDate,
  addDaysToYMD,
  getDayOfWeekForYMD,
  isValidBookableYMD,
  formatYMDForDisplay,
} from "@/lib/booking-datetime";

// Every assertion uses explicit instants, so these pass no matter what
// timezone the machine running the tests is in (Vercel runs in UTC).
describe("booking dates/times are Lahore (UTC+5) wall-clock time", () => {
  it("'today' rolls over at Lahore midnight, not UTC midnight", () => {
    // 21:00 UTC on Dec 1 = 02:00 PKT on Dec 2
    expect(getLocalDateString(new Date("2026-12-01T21:00:00Z"))).toBe("2026-12-02");
    expect(getLocalDateString(new Date("2026-12-01T18:59:00Z"))).toBe("2026-12-01");
  });

  it("uses the Lahore hour", () => {
    expect(getLocalHour(new Date("2026-12-01T05:30:00Z"))).toBe(10);
  });

  it("does not allow booking slots that already passed this morning", () => {
    // 10:30 PKT -> the 10:00 slot has started, first bookable is 11:00
    const now = new Date("2026-12-01T05:30:00Z");
    expect(getFirstBookableHourForDate("2026-12-01", now)).toBe(11);
    expect(getFirstBookableHourForDate("2026-12-02", now)).toBe(0);
  });

  it("converts a Lahore slot time to the right instant (for the 2-hour cancellation rule)", () => {
    expect(zonedDateTimeToDate("2026-12-01", "18:00").toISOString()).toBe("2026-12-01T13:00:00.000Z");
    expect(zonedDateTimeToDate("2026-12-01", "24:00").toISOString()).toBe("2026-12-01T19:00:00.000Z");
    expect(zonedDateTimeToDate("not-a-date", "10:00")).toBeNull();
  });

  it("does calendar math on date strings without timezone drift", () => {
    expect(addDaysToYMD("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysToYMD("2026-03-01", -1)).toBe("2026-02-28");
    expect(getDayOfWeekForYMD("2026-12-05")).toBe(6); // Saturday
    expect(formatYMDForDisplay("2026-12-01")).toBe("Dec 1, 2026");
  });

  it("enforces the 30-day booking window", () => {
    expect(isValidBookableYMD("2026-12-31", "2026-12-01")).toBe(true);
    expect(isValidBookableYMD("2027-01-01", "2026-12-01")).toBe(false);
    expect(isValidBookableYMD("2026-11-30", "2026-12-01")).toBe(false);
    expect(isValidBookableYMD("2026-02-30", "2026-02-01")).toBe(false);
  });
});
