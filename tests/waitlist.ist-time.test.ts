import { describe, expect, it } from "vitest";
import {
  formatWaitlistDateIst,
  formatWaitlistTimestampIst,
  istCalendarDateToUtcEndIso,
  istCalendarDateToUtcStartIso,
  parseIstCalendarDate,
} from "../src/waitlist/waitlistTime.ts";

describe("admin-panel IST calendar date and timestamp boundaries", () => {
  it("maps the required IST calendar-day boundaries exactly", () => {
    expect(istCalendarDateToUtcStartIso("2026-12-31")).toBe("2026-12-30T18:30:00.000Z");
    expect(istCalendarDateToUtcEndIso("2026-12-31")).toBe("2026-12-31T18:29:59.999Z");
    expect(istCalendarDateToUtcStartIso("2027-01-01")).toBe("2026-12-31T18:30:00.000Z");
    expect(istCalendarDateToUtcEndIso("2027-01-01")).toBe("2027-01-01T18:29:59.999Z");
  });

  it("rejects invalid calendar dates and malformed input without browser timezone parsing", () => {
    for (const value of [
      "",
      "bad",
      "2026-02-30",
      "2026-13-01",
      "2026-00-01",
      "2026-12-31T00:00",
      "2026-12-31T18:30:00.000Z",
    ]) {
      expect(parseIstCalendarDate(value)).toBeNull();
      expect(istCalendarDateToUtcStartIso(value)).toBeUndefined();
      expect(istCalendarDateToUtcEndIso(value)).toBeUndefined();
    }
  });

  it("formats timestamps and dates with explicit IST labels", () => {
    expect(formatWaitlistTimestampIst("2026-12-31T18:29:59.999Z")).toBe(
      "Dec 31, 2026, 11:59 PM IST",
    );
    expect(formatWaitlistTimestampIst("2026-12-31T18:30:00.000Z")).toBe(
      "Jan 1, 2027, 12:00 AM IST",
    );
    expect(formatWaitlistDateIst("2026-12-31T18:30:00.000Z")).toBe("Jan 1, 2027 IST");
    expect(formatWaitlistTimestampIst(null)).toBe("—");
    expect(formatWaitlistDateIst("invalid")).toBe("—");
  });
});
