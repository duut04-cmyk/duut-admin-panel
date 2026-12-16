export type ReportingDateRangeKey = "7d" | "30d" | "month";

export const REPORTING_TIME_ZONE = "Asia/Kolkata";

type ZonedParts = {
  year: number;
  month: number;
  day: number;
};

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = formatter.formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  return { year, month, day };
}

function zonedMidnightToUtcIso(parts: ZonedParts, timeZone: string): string {
  const utcGuess = Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0);
  const firstOffset = getTimeZoneOffsetMinutes(new Date(utcGuess), timeZone);
  const firstCandidate = utcGuess - firstOffset * 60_000;
  // Re-check the offset at the actual target instant so DST transitions do not
  // shift the boundary by an hour.
  const secondOffset = getTimeZoneOffsetMinutes(new Date(firstCandidate), timeZone);
  return new Date(utcGuess - secondOffset * 60_000).toISOString();
}

function getTimeZoneOffsetMinutes(date: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = formatter.formatToParts(date);
  const part = (type: string) =>
    Number(parts.find((item) => item.type === type)?.value);
  const zonedAsUtcMs = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  const dateSecondsMs = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((zonedAsUtcMs - dateSecondsMs) / 60_000);
}

/** Converts a UTC instant to the Asia/Kolkata calendar date (YYYY-MM-DD). */
export function reportingInstantToIstDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid reporting instant: ${iso}`);
  }
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: REPORTING_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const part = (type: string) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/**
 * Converts a half-open reporting window [from, toExclusive) into inclusive
 * Asia/Kolkata calendar dates suitable for chart labels.
 */
export function reportingWindowInclusiveIstDates(window: {
  from: string;
  toExclusive: string;
}): { fromDate: string; toDate: string } {
  const endInclusiveInstant = new Date(
    new Date(window.toExclusive).getTime() - 1,
  );
  const fromDate = reportingInstantToIstDate(window.from);
  const toDate = reportingInstantToIstDate(endInclusiveInstant.toISOString());
  return fromDate <= toDate ? { fromDate, toDate } : { fromDate, toDate: fromDate };
}

export function resolveReportingWindow(
  range: ReportingDateRangeKey,
  now = new Date(),
): {
  from: string;
  to: string;
} {
  const today = getZonedParts(now, REPORTING_TIME_ZONE);
  const startOfTomorrow: ZonedParts = { ...today };
  const startOfPeriod: ZonedParts = { ...today };

  if (range === "7d") {
    const anchor = zonedMidnightToUtcIso(today, REPORTING_TIME_ZONE);
    const anchorDate = new Date(anchor);
    anchorDate.setUTCDate(anchorDate.getUTCDate() - 6);
    const parts = getZonedParts(anchorDate, REPORTING_TIME_ZONE);
    startOfPeriod.year = parts.year;
    startOfPeriod.month = parts.month;
    startOfPeriod.day = parts.day;
  } else if (range === "30d") {
    const anchor = zonedMidnightToUtcIso(today, REPORTING_TIME_ZONE);
    const anchorDate = new Date(anchor);
    anchorDate.setUTCDate(anchorDate.getUTCDate() - 29);
    const parts = getZonedParts(anchorDate, REPORTING_TIME_ZONE);
    startOfPeriod.year = parts.year;
    startOfPeriod.month = parts.month;
    startOfPeriod.day = parts.day;
  } else {
    startOfPeriod.day = 1;
  }

  const tomorrow = new Date(zonedMidnightToUtcIso(today, REPORTING_TIME_ZONE));
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const tomorrowParts = getZonedParts(tomorrow, REPORTING_TIME_ZONE);
  startOfTomorrow.year = tomorrowParts.year;
  startOfTomorrow.month = tomorrowParts.month;
  startOfTomorrow.day = tomorrowParts.day;

  return {
    from: zonedMidnightToUtcIso(startOfPeriod, REPORTING_TIME_ZONE),
    to: zonedMidnightToUtcIso(startOfTomorrow, REPORTING_TIME_ZONE),
  };
}
