export const WAITLIST_ADMIN_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const timestampFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: WAITLIST_ADMIN_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dateFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: WAITLIST_ADMIN_TIME_ZONE,
  month: "short",
  day: "numeric",
  year: "numeric",
});

function partsOf(formatter: Intl.DateTimeFormat, date: Date): Record<string, string> {
  return Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
}

export function formatWaitlistTimestampIst(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = partsOf(timestampFormatter, date);
  return `${parts.month} ${parts.day}, ${parts.year}, ${parts.hour}:${parts.minute} ${parts.dayPeriod} IST`;
}

export function formatWaitlistDateIst(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const parts = partsOf(dateFormatter, date);
  return `${parts.month} ${parts.day}, ${parts.year} IST`;
}

export type IstCalendarDate = {
  year: number;
  month: number;
  day: number;
};

/** Strictly parses a YYYY-MM-DD IST calendar date (validates real calendar days). */
export function parseIstCalendarDate(value: string): IstCalendarDate | null {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const [yearRaw, monthRaw, dayRaw] = trimmed.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return null;
  }
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export function istCalendarDateToUtcStartIso(value: string): string | undefined {
  const parsed = parseIstCalendarDate(value);
  if (!parsed) return undefined;
  return new Date(
    Date.UTC(parsed.year, parsed.month - 1, parsed.day) - IST_OFFSET_MS,
  ).toISOString();
}

export function istCalendarDateToUtcEndIso(value: string): string | undefined {
  const parsed = parseIstCalendarDate(value);
  if (!parsed) return undefined;
  return new Date(
    Date.UTC(parsed.year, parsed.month - 1, parsed.day) - IST_OFFSET_MS + DAY_MS - 1,
  ).toISOString();
}
