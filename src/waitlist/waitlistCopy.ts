/**
 * Display-only copy for admin guidance. Backend policy constants remain the
 * authoritative source for eligibility, pricing, and campaign audience rules;
 * UTC values are also used as explicit static fallback for GET /api/v1/waitlist/policy.
 */
export const WAITLIST_ADMIN_COPY = {
  timeZone: "Asia/Kolkata",
  launchDate: "January 13, 2027",
  launchDateTimeIst: "January 13, 2027, 00:00:00 IST",
  launchAtUtc: "2027-01-12T18:30:00.000Z",
  promotionPeriodIst: "January 13, 2027 through April 12, 2027 inclusive IST",
  promotionStartsAtUtc: "2027-01-12T18:30:00.000Z",
  promotionEndsAtUtc: "2027-04-12T18:30:00.000Z",
  cutoffDateTimeIst: "January 12, 2027, 23:59:59 IST",
  cutoffRuleUtc: "2027-01-12T18:29:59.000Z",
  promotionFeePercent: 5,
  regularPlatformFeeDefaultPercent: 10,
  gstPercent: 18,
  regularFeeDescription: "runtime-configured platform fee (default 10%)",
  gstDescription: "18% GST on the provider quote plus platform fee",
} as const;
