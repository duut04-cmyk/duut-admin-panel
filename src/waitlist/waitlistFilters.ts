import type {
  WaitlistEligibilityStatus,
  WaitlistEmailDeliveryStatus,
  WaitlistListQueryParams,
  WaitlistRegistrationStatus,
} from "@/data/waitlistTypes";
import {
  istCalendarDateToUtcEndIso,
  istCalendarDateToUtcStartIso,
  parseIstCalendarDate,
} from "./waitlistTime";

export const WAITLIST_PAGE_SIZE = 10;
export const CAMPAIGN_PAGE_SIZE = 10;
export const CAMPAIGN_RECIPIENT_PAGE_SIZE = 10;

export type WaitlistFilterState = {
  search: string;
  status: "all" | WaitlistRegistrationStatus;
  eligibilityStatus: "all" | WaitlistEligibilityStatus;
  confirmationEmailStatus: "all" | WaitlistEmailDeliveryStatus;
  registeredFrom: string;
  registeredTo: string;
};

export const DEFAULT_WAITLIST_FILTERS: WaitlistFilterState = {
  search: "",
  status: "all",
  eligibilityStatus: "all",
  confirmationEmailStatus: "all",
  registeredFrom: "",
  registeredTo: "",
};

export const WAITLIST_STATUS_OPTIONS = [
  { value: "all", label: "All registration statuses" },
  { value: "REGISTERED", label: "Registered" },
  { value: "UNSUBSCRIBED", label: "Unsubscribed" },
] as const;

export const WAITLIST_ELIGIBILITY_OPTIONS = [
  { value: "all", label: "All eligibility statuses" },
  { value: "ELIGIBLE", label: "Eligible" },
  { value: "INELIGIBLE", label: "Ineligible" },
] as const;

export const WAITLIST_CONFIRMATION_EMAIL_OPTIONS = [
  { value: "all", label: "All confirmation statuses" },
  { value: "PENDING", label: "Pending" },
  { value: "SENDING", label: "Sending" },
  { value: "SENT", label: "Sent" },
  { value: "FAILED", label: "Failed" },
] as const;

export function validateWaitlistDateRange(input: {
  registeredFrom: string;
  registeredTo: string;
}): string | undefined {
  const fromRaw = input.registeredFrom.trim();
  const toRaw = input.registeredTo.trim();
  if (!fromRaw && !toRaw) return undefined;
  if (fromRaw && !parseIstCalendarDate(fromRaw)) {
    return "Registration start date is invalid.";
  }
  if (toRaw && !parseIstCalendarDate(toRaw)) {
    return "Registration end date is invalid.";
  }
  if (fromRaw && toRaw && fromRaw > toRaw) {
    return "Registration start date must be on or before the end date.";
  }
  return undefined;
}

export function buildWaitlistRegistrationQuery(input: {
  filters: WaitlistFilterState;
  page: number;
  limit?: number;
}): { params: WaitlistListQueryParams; error?: string } {
  const limit = input.limit ?? WAITLIST_PAGE_SIZE;
  const dateError = validateWaitlistDateRange({
    registeredFrom: input.filters.registeredFrom,
    registeredTo: input.filters.registeredTo,
  });
  if (dateError) {
    return {
      params: { page: input.page, limit },
      error: dateError,
    };
  }

  const params: WaitlistListQueryParams = {
    page: input.page,
    limit,
  };
  const search = input.filters.search.trim();
  if (search) params.search = search;
  if (input.filters.status !== "all") params.status = input.filters.status;
  if (input.filters.eligibilityStatus !== "all") {
    params.eligibilityStatus = input.filters.eligibilityStatus;
  }
  if (input.filters.confirmationEmailStatus !== "all") {
    params.confirmationEmailStatus = input.filters.confirmationEmailStatus;
  }
  const from = istCalendarDateToUtcStartIso(input.filters.registeredFrom);
  const to = istCalendarDateToUtcEndIso(input.filters.registeredTo);
  if (from) params.from = from;
  if (to) params.to = to;
  return { params };
}

export function countActiveWaitlistFilters(filters: WaitlistFilterState): number {
  let count = 0;
  if (filters.search.trim()) count += 1;
  if (filters.status !== "all") count += 1;
  if (filters.eligibilityStatus !== "all") count += 1;
  if (filters.confirmationEmailStatus !== "all") count += 1;
  if (filters.registeredFrom.trim()) count += 1;
  if (filters.registeredTo.trim()) count += 1;
  return count;
}

export function countSheetWaitlistFilters(filters: WaitlistFilterState): number {
  let count = 0;
  if (filters.status !== "all") count += 1;
  if (filters.eligibilityStatus !== "all") count += 1;
  if (filters.confirmationEmailStatus !== "all") count += 1;
  if (filters.registeredFrom.trim()) count += 1;
  if (filters.registeredTo.trim()) count += 1;
  return count;
}
