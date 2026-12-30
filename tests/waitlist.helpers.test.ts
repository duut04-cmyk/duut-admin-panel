import { describe, expect, it, vi } from "vitest";
import type {
  PaginatedWaitlistCampaigns,
  PaginatedWaitlistRegistrations,
  WaitlistCampaignDetailResponse,
  WaitlistConfirmationEmailRetryResult,
  WaitlistRegistrationDeleteResult,
  WaitlistRegistrationDetail,
  WaitlistStats,
} from "../src/data/waitlistTypes.ts";
import {
  buildCampaignPreview,
  createCampaignIdempotencyKey,
  ensureCampaignIdempotencyKey,
  normalizeCampaignFormValues,
  resolveCampaignAttemptKeyAfterResult,
  validateCampaignForm,
} from "../src/waitlist/campaignForm.ts";
import { loadWaitlistCampaignsPage } from "../src/waitlist/campaignLoad.ts";
import {
  CAMPAIGN_RECIPIENT_PAGE_SIZE,
  DEFAULT_WAITLIST_FILTERS,
  buildWaitlistRegistrationQuery,
  countActiveWaitlistFilters,
  countSheetWaitlistFilters,
  validateWaitlistDateRange,
} from "../src/waitlist/waitlistFilters.ts";
import {
  loadWaitlistCampaignDetail,
  loadWaitlistRegistrations,
  loadWaitlistRegistrationDetail,
  loadWaitlistStats,
  runCampaignRetryFailedAction,
  runCampaignStartAction,
  runWaitlistConfirmationEmailRetryAction,
  runWaitlistRegistrationDeleteAction,
} from "../src/waitlist/waitlistLoad.ts";
import {
  buildWaitlistConfirmationEmailRetryNotice,
  canRetryWaitlistConfirmationEmail,
  campaignStatusLabel,
  campaignStatusVariant,
  confirmationEmailStatusLabel,
  confirmationEmailStatusVariant,
  eligibilityStatusLabel,
  eligibilityStatusVariant,
  formatWaitlistTimestamp,
  isWaitlistEmailDeliveryStatus,
  recipientStatusLabel,
  registrationStatusLabel,
  registrationStatusVariant,
  WAITLIST_EMAIL_DELIVERY_STATUSES,
} from "../src/waitlist/waitlistStatus.ts";
import {
  formatWaitlistDateIst,
  formatWaitlistTimestampIst,
  istCalendarDateToUtcEndIso,
  istCalendarDateToUtcStartIso,
  parseIstCalendarDate,
} from "../src/waitlist/waitlistTime.ts";

describe("admin-panel waitlist filters", () => {
  it("converts IST calendar dates to UTC boundaries and validates date ranges", () => {
    expect(parseIstCalendarDate("2026-12-31")).toEqual({
      year: 2026,
      month: 12,
      day: 31,
    });
    expect(parseIstCalendarDate("2026-12-31T00:00")).toBeNull();
    expect(parseIstCalendarDate("2026-02-30")).toBeNull();
    expect(istCalendarDateToUtcStartIso("2026-12-31")).toBe("2026-12-30T18:30:00.000Z");
    expect(istCalendarDateToUtcEndIso("2026-12-31")).toBe("2026-12-31T18:29:59.999Z");
    expect(istCalendarDateToUtcStartIso("2027-01-01")).toBe("2026-12-31T18:30:00.000Z");
    expect(istCalendarDateToUtcEndIso("2027-01-01")).toBe("2027-01-01T18:29:59.999Z");
    expect(istCalendarDateToUtcStartIso("not-a-date")).toBeUndefined();

    expect(
      validateWaitlistDateRange({
        registeredFrom: "2026-12-31",
        registeredTo: "2026-12-31",
      }),
    ).toBeUndefined();
    expect(
      validateWaitlistDateRange({
        registeredFrom: "2026-12-31",
        registeredTo: "2026-12-01",
      }),
    ).toBe("Registration start date must be on or before the end date.");
    expect(
      validateWaitlistDateRange({ registeredFrom: "2026-02-30", registeredTo: "" }),
    ).toBe("Registration start date is invalid.");
    expect(validateWaitlistDateRange({ registeredFrom: "", registeredTo: "bad" })).toBe(
      "Registration end date is invalid.",
    );
  });

  it("builds allowlisted registration queries using IST calendar-day boundaries", () => {
    const built = buildWaitlistRegistrationQuery({
      filters: {
        search: "  Alice  ",
        status: "REGISTERED",
        eligibilityStatus: "ELIGIBLE",
        confirmationEmailStatus: "SENT",
        registeredFrom: "2026-12-31",
        registeredTo: "2026-12-31",
      },
      page: 2,
      limit: 10,
    });
    expect(built.error).toBeUndefined();
    expect(built.params).toEqual({
      page: 2,
      limit: 10,
      search: "Alice",
      status: "REGISTERED",
      eligibilityStatus: "ELIGIBLE",
      confirmationEmailStatus: "SENT",
      from: "2026-12-30T18:30:00.000Z",
      to: "2026-12-31T18:29:59.999Z",
    });

    const defaults = buildWaitlistRegistrationQuery({
      filters: DEFAULT_WAITLIST_FILTERS,
      page: 1,
    });
    expect(defaults).toEqual({ params: { page: 1, limit: 10 } });

    const invalid = buildWaitlistRegistrationQuery({
      filters: {
        ...DEFAULT_WAITLIST_FILTERS,
        registeredFrom: "2026-12-31",
        registeredTo: "2026-12-01",
      },
      page: 1,
    });
    expect(invalid.error).toBe(
      "Registration start date must be on or before the end date.",
    );
    expect(invalid.params).toEqual({ page: 1, limit: 10 });
  });

  it("counts active filters for the toolbar and filter sheet", () => {
    const filters = {
      ...DEFAULT_WAITLIST_FILTERS,
      search: "alice",
      status: "REGISTERED" as const,
      registeredFrom: "2026-12-01",
    };
    expect(countActiveWaitlistFilters(filters)).toBe(3);
    expect(countSheetWaitlistFilters(filters)).toBe(2);
  });

  it("formats timestamps explicitly in IST", () => {
    expect(formatWaitlistTimestampIst("2026-12-31T18:29:59.999Z")).toBe(
      "Dec 31, 2026, 11:59 PM IST",
    );
    expect(formatWaitlistDateIst("2026-12-31T18:30:00.000Z")).toBe("Jan 1, 2027 IST");
    expect(formatWaitlistTimestamp("2026-12-31T18:29:59.999Z")).toContain("IST");
  });
});

describe("admin-panel campaign form helpers", () => {
  it("validates campaign content bounds and control characters", () => {
    expect(validateCampaignForm({ name: "", subject: "", body: "" })).toEqual({
      name: "Campaign name is required.",
      subject: "Campaign subject is required.",
      body: "Campaign body is required.",
    });

    expect(validateCampaignForm({ name: "A", subject: "Hi", body: "x" })).toEqual({
      name: "Campaign name is too short.",
      subject: "Campaign subject is too short.",
    });

    expect(
      validateCampaignForm({
        name: "Launch",
        subject: "Doot launches",
        body: "Hello",
      }),
    ).toEqual({});

    expect(
      validateCampaignForm({
        name: "La\u0000unch",
        subject: "Doot\nlaunches",
        body: "bad\u0000body",
      }),
    ).toEqual({
      name: "Campaign name contains invalid control characters.",
      subject: "Campaign subject must be a single line without control characters.",
      body: "Campaign body contains invalid characters.",
    });

    expect(
      validateCampaignForm({
        name: "x".repeat(121),
        subject: "x".repeat(201),
        body: "x".repeat(5001),
      }),
    ).toEqual({
      name: "Campaign name must be 120 characters or fewer.",
      subject: "Campaign subject must be 200 characters or fewer.",
      body: "Campaign body must be 5000 characters or fewer.",
    });
  });

  it("normalizes line endings and trims only allowed fields", () => {
    const raw = {
      name: "  Launch  ",
      subject: "  Doot launches  ",
      body: "  Line one\r\nLine two\rLine three  ",
    };
    expect(normalizeCampaignFormValues(raw)).toEqual({
      name: "Launch",
      subject: "Doot launches",
      body: "Line one\nLine two\nLine three",
    });
    expect(buildCampaignPreview(raw)).toEqual(normalizeCampaignFormValues(raw));
  });

  it("generates and reuses one idempotency key per logical create attempt", () => {
    const key = createCampaignIdempotencyKey();
    expect(key.startsWith("campaign-")).toBe(true);
    expect(key.length).toBeLessThanOrEqual(128);

    const generator = vi.fn(() => "campaign-generated");
    expect(ensureCampaignIdempotencyKey("campaign-existing", generator)).toBe(
      "campaign-existing",
    );
    expect(generator).not.toHaveBeenCalled();
    expect(ensureCampaignIdempotencyKey(null, generator)).toBe("campaign-generated");
    expect(generator).toHaveBeenCalledTimes(1);
  });

  it("keeps the key after uncertain failures and resets on success or conflict", () => {
    expect(resolveCampaignAttemptKeyAfterResult("key-1", { success: true })).toBeNull();
    expect(
      resolveCampaignAttemptKeyAfterResult("key-1", {
        success: false,
        status: 409,
      }),
    ).toBeNull();
    expect(
      resolveCampaignAttemptKeyAfterResult("key-1", {
        success: false,
        status: 0,
      }),
    ).toBe("key-1");
    expect(
      resolveCampaignAttemptKeyAfterResult("key-1", {
        success: false,
        status: 503,
      }),
    ).toBe("key-1");
  });
});

describe("admin-panel waitlist loaders", () => {
  const stats: WaitlistStats = {
    totalRegistrations: 5,
    eligibleRegistrations: 3,
    ineligibleRegistrations: 2,
    afterCutoffRegistrations: 1,
    unsubscribedRegistrations: 1,
    confirmationEmailPending: 1,
    confirmationEmailSending: 0,
    confirmationEmailSent: 3,
    confirmationEmailFailed: 1,
    snapshotAt: "2027-01-10T12:00:00.000Z",
  };

  it("loads stats and maps success/error responses", async () => {
    await expect(
      loadWaitlistStats(async () => ({ success: true, data: stats, status: 200 })),
    ).resolves.toEqual({ data: stats, error: null, status: 200 });

    await expect(
      loadWaitlistStats(async () => ({
        success: false,
        error: "Forbidden.",
        status: 403,
      })),
    ).resolves.toEqual({ data: null, error: "Forbidden.", status: 403 });
  });

  it("does not call registration API for invalid date ranges", async () => {
    const fetchRegistrations = vi.fn();
    const result = await loadWaitlistRegistrations({
      filters: {
        ...DEFAULT_WAITLIST_FILTERS,
        registeredFrom: "2026-12-31",
        registeredTo: "2026-12-01",
      },
      page: 1,
      fetchRegistrations,
    });
    expect(result).toEqual({
      data: null,
      error: "Registration start date must be on or before the end date.",
    });
    expect(fetchRegistrations).not.toHaveBeenCalled();
  });

  it("passes built query params to registration list API", async () => {
    const page: PaginatedWaitlistRegistrations = {
      items: [],
      page: 2,
      limit: 10,
      total: 0,
      totalPages: 1,
    };
    const fetchRegistrations = vi.fn().mockResolvedValue({
      success: true,
      data: page,
      status: 200,
    });
    const result = await loadWaitlistRegistrations({
      filters: {
        ...DEFAULT_WAITLIST_FILTERS,
        search: "alice",
        eligibilityStatus: "ELIGIBLE",
      },
      page: 2,
      limit: 10,
      fetchRegistrations,
    });
    expect(fetchRegistrations).toHaveBeenCalledWith({
      page: 2,
      limit: 10,
      search: "alice",
      eligibilityStatus: "ELIGIBLE",
    });
    expect(result).toEqual({ data: page, error: null, status: 200 });
  });

  it("loads registration detail and campaign detail", async () => {
    const detail = { id: "r1" } as WaitlistRegistrationDetail;
    const fetchDetail = vi.fn().mockResolvedValue({
      success: true,
      data: detail,
      status: 200,
    });
    await expect(
      loadWaitlistRegistrationDetail({ registrationId: "r1", fetchDetail }),
    ).resolves.toEqual({ data: detail, error: null, status: 200 });
    expect(fetchDetail).toHaveBeenCalledWith("r1");

    const campaignData = {
      campaign: { id: "c1" },
      recipients: { items: [], page: 1, limit: 10, total: 0, totalPages: 1 },
    } as unknown as WaitlistCampaignDetailResponse;
    const fetchCampaignDetail = vi.fn().mockResolvedValue({
      success: true,
      data: campaignData,
      status: 200,
    });
    await expect(
      loadWaitlistCampaignDetail({
        campaignId: "c1",
        page: 2,
        limit: CAMPAIGN_RECIPIENT_PAGE_SIZE,
        fetchDetail: fetchCampaignDetail,
      }),
    ).resolves.toEqual({ data: campaignData, error: null, status: 200 });
    expect(fetchCampaignDetail).toHaveBeenCalledWith("c1", {
      page: 2,
      limit: 10,
    });
  });

  it("maps confirmation retry action success/error results and retry eligibility", async () => {
    await expect(
      runWaitlistConfirmationEmailRetryAction({
        registrationId: "r1",
        retryConfirmationEmail: async () => ({
          success: true,
          data: {
            id: "r1",
            confirmationEmailStatus: "PENDING",
            confirmationEmailAttempts: 0,
            confirmationEmailNextAttemptAt: "2027-01-10T12:00:00.000Z",
            requeuedCount: 1,
          },
          status: 200,
        }),
      }),
    ).resolves.toMatchObject({
      data: { id: "r1", confirmationEmailStatus: "PENDING", requeuedCount: 1 },
      error: null,
      status: 200,
    });

    await expect(
      runWaitlistConfirmationEmailRetryAction({
        registrationId: "r1",
        retryConfirmationEmail: async () => ({
          success: false,
          error: "Only failed confirmation emails can be retried.",
          status: 409,
        }),
      }),
    ).resolves.toEqual({
      data: null,
      error: "Only failed confirmation emails can be retried.",
      status: 409,
    });

    expect(canRetryWaitlistConfirmationEmail("FAILED")).toBe(true);
    expect(canRetryWaitlistConfirmationEmail("SENT")).toBe(false);
    expect(canRetryWaitlistConfirmationEmail("PENDING")).toBe(false);
    expect(canRetryWaitlistConfirmationEmail("SENDING")).toBe(false);
  });

  it("validates and maps all legitimate confirmation retry states and nullable nextAttemptAt", async () => {
    const baseResult: WaitlistConfirmationEmailRetryResult = {
      id: "r1",
      confirmationEmailStatus: "PENDING",
      confirmationEmailAttempts: 0,
      confirmationEmailNextAttemptAt: "2027-01-10T12:00:00.000Z",
      requeuedCount: 1,
    };
    for (const status of WAITLIST_EMAIL_DELIVERY_STATUSES) {
      expect(isWaitlistEmailDeliveryStatus(status)).toBe(true);
      const result: WaitlistConfirmationEmailRetryResult = {
        ...baseResult,
        confirmationEmailStatus: status,
        confirmationEmailAttempts: status === "FAILED" ? 1 : 0,
        confirmationEmailNextAttemptAt:
          status === "PENDING" ? baseResult.confirmationEmailNextAttemptAt : null,
      };
      await expect(
        runWaitlistConfirmationEmailRetryAction({
          registrationId: "r1",
          retryConfirmationEmail: async () => ({
            success: true,
            data: result,
            status: 200,
          }),
        }),
      ).resolves.toEqual({ data: result, error: null, status: 200 });
    }
    expect(isWaitlistEmailDeliveryStatus("WEIRD")).toBe(false);
    expect(isWaitlistEmailDeliveryStatus(null)).toBe(false);
  });

  it("builds status-specific retry notices and only renders valid non-null nextAttemptAt dates", () => {
    const base: WaitlistConfirmationEmailRetryResult = {
      id: "r1",
      confirmationEmailStatus: "PENDING",
      confirmationEmailAttempts: 0,
      confirmationEmailNextAttemptAt: "2027-01-10T12:00:00.000Z",
      requeuedCount: 1,
    };

    const scheduled = buildWaitlistConfirmationEmailRetryNotice(base);
    expect(scheduled).toMatchObject({
      variant: "success",
      title: "Confirmation email requeued",
    });
    expect(scheduled.message).toContain("Next attempt: Jan 10, 2027, 5:30 PM IST.");

    const unscheduled = buildWaitlistConfirmationEmailRetryNotice({
      ...base,
      confirmationEmailNextAttemptAt: null,
    });
    expect(unscheduled.message).not.toContain("Next attempt");
    expect(unscheduled.message).not.toContain("Invalid Date");

    const invalidSchedule = buildWaitlistConfirmationEmailRetryNotice({
      ...base,
      confirmationEmailNextAttemptAt: "not-a-date",
    });
    expect(invalidSchedule.message).not.toContain("Next attempt");
    expect(invalidSchedule.message).not.toContain("Invalid Date");
    expect(invalidSchedule.message).not.toContain("not-a-date");

    const sending = buildWaitlistConfirmationEmailRetryNotice({
      ...base,
      confirmationEmailStatus: "SENDING",
      confirmationEmailAttempts: 1,
      confirmationEmailNextAttemptAt: null,
    });
    expect(sending).toMatchObject({
      variant: "success",
      title: "Confirmation email in progress",
    });
    expect(sending.message).toContain("being processed");
    expect(sending.message).not.toMatch(/already sent|has been sent|marked as sent/i);

    const sent = buildWaitlistConfirmationEmailRetryNotice({
      ...base,
      confirmationEmailStatus: "SENT",
      confirmationEmailAttempts: 1,
      confirmationEmailNextAttemptAt: null,
    });
    expect(sent).toMatchObject({
      variant: "success",
      title: "Confirmation email updated",
    });
    expect(sent.message).toContain("marked as sent");

    const failedAgain = buildWaitlistConfirmationEmailRetryNotice({
      ...base,
      confirmationEmailStatus: "FAILED",
      confirmationEmailAttempts: 1,
      confirmationEmailNextAttemptAt: null,
    });
    expect(failedAgain).toMatchObject({
      variant: "warning",
      title: "Confirmation email still failed",
    });
    expect(failedAgain.message).toContain("FAILED again");
  });

  it("rejects unexpected or malformed retry responses without claiming success", async () => {
    const malformedPayloads: unknown[] = [
      {
        id: "r1",
        confirmationEmailStatus: "WEIRD",
        confirmationEmailAttempts: 0,
        confirmationEmailNextAttemptAt: null,
        requeuedCount: 1,
      },
      {
        id: "r1",
        confirmationEmailStatus: "PENDING",
        confirmationEmailAttempts: 0,
        requeuedCount: 1,
      },
      {
        id: "r1",
        confirmationEmailStatus: "SENDING",
        confirmationEmailAttempts: "1",
        confirmationEmailNextAttemptAt: null,
        requeuedCount: 1,
      },
      {
        id: "r1",
        confirmationEmailStatus: "SENT",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        requeuedCount: "1",
      },
    ];
    for (const malformed of malformedPayloads) {
      await expect(
        runWaitlistConfirmationEmailRetryAction({
          registrationId: "r1",
          retryConfirmationEmail: async () => ({
            success: true,
            data: malformed as WaitlistConfirmationEmailRetryResult,
            status: 200,
          }),
        }),
      ).resolves.toEqual({
        data: null,
        error: "Server returned an unexpected confirmation email retry response.",
        status: 200,
      });
    }
  });

  it("maps campaign list and action success/error results", async () => {
    const campaigns: PaginatedWaitlistCampaigns = {
      items: [],
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 1,
    };
    await expect(
      loadWaitlistCampaignsPage({
        page: 1,
        limit: 10,
        fetchCampaigns: async () => ({ success: true, data: campaigns, status: 200 }),
      }),
    ).resolves.toEqual({ data: campaigns, error: null, status: 200 });

    await expect(
      runCampaignStartAction({
        campaignId: "c1",
        start: async () => ({
          success: false,
          error: "Campaign not found.",
          status: 404,
        }),
      }),
    ).resolves.toEqual({
      data: null,
      error: "Campaign not found.",
      status: 404,
    });

    await expect(
      runCampaignRetryFailedAction({
        campaignId: "c1",
        retryFailed: async () => ({
          success: true,
          data: {
            id: "c1",
            status: "RUNNING",
            recipientCount: 2,
            requeuedCount: 0,
          },
          status: 200,
        }),
      }),
    ).resolves.toMatchObject({
      data: { requeuedCount: 0 },
      error: null,
      status: 200,
    });
  });

  it("maps registration delete action success/error/malformed results", async () => {
    const data: WaitlistRegistrationDeleteResult = {
      id: "reg-1",
      deleted: true,
    };
    await expect(
      runWaitlistRegistrationDeleteAction({
        registrationId: "reg-1",
        deleteRegistration: async () => ({ success: true, data, status: 200 }),
      }),
    ).resolves.toEqual({ data, error: null, status: 200 });

    await expect(
      runWaitlistRegistrationDeleteAction({
        registrationId: "reg-1",
        deleteRegistration: async () => ({
          success: false,
          error:
            "This waitlist registration is linked to a launch campaign and cannot be deleted.",
          status: 409,
        }),
      }),
    ).resolves.toEqual({
      data: null,
      error:
        "This waitlist registration is linked to a launch campaign and cannot be deleted.",
      status: 409,
    });

    await expect(
      runWaitlistRegistrationDeleteAction({
        registrationId: "reg-1",
        deleteRegistration: async () => ({
          success: true,
          data: {
            id: "reg-1",
            deleted: false,
          } as unknown as WaitlistRegistrationDeleteResult,
          status: 200,
        }),
      }),
    ).resolves.toEqual({
      data: null,
      error: "Server returned an unexpected delete response.",
      status: 200,
    });
  });
});

describe("admin-panel waitlist status presentation", () => {
  it("maps statuses to human labels and variants", () => {
    expect(registrationStatusLabel("REGISTERED")).toBe("Registered");
    expect(registrationStatusLabel("UNSUBSCRIBED")).toBe("Unsubscribed");
    expect(registrationStatusVariant("UNSUBSCRIBED")).toBe("cancelled");
    expect(eligibilityStatusLabel("ELIGIBLE")).toBe("Eligible");
    expect(eligibilityStatusVariant("INELIGIBLE")).toBe("warning");
    expect(confirmationEmailStatusLabel("PENDING")).toBe("Pending");
    expect(confirmationEmailStatusLabel("SENDING")).toBe("Sending");
    expect(confirmationEmailStatusLabel("SENT")).toBe("Sent");
    expect(confirmationEmailStatusLabel("FAILED")).toBe("Failed");
    expect(confirmationEmailStatusVariant("PENDING")).toBe("pending");
    expect(confirmationEmailStatusVariant("SENDING")).toBe("active");
    expect(confirmationEmailStatusVariant("SENT")).toBe("success");
    expect(confirmationEmailStatusVariant("FAILED")).toBe("failed");
    expect(recipientStatusLabel("PENDING")).toBe("Pending");
    expect(campaignStatusLabel("QUEUED")).toBe("Queued");
    expect(campaignStatusLabel("COMPLETED_WITH_FAILURES")).toBe(
      "Completed with failures",
    );
    expect(campaignStatusVariant("FAILED")).toBe("failed");
  });

  it("formats timestamps safely with IST", () => {
    expect(formatWaitlistTimestamp(null)).toBe("—");
    expect(formatWaitlistTimestamp("not-a-date")).toBe("—");
    expect(formatWaitlistTimestamp("2027-01-10T10:00:00.000Z")).toBe(
      "Jan 10, 2027, 3:30 PM IST",
    );
  });
});
