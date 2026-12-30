import { describe, expect, it, vi } from "vitest";
import { parseBackendJson } from "../src/lib/backendClient.ts";
import {
  handleWaitlistCampaignCreatePost,
  handleWaitlistCampaignDetailGet,
  handleWaitlistCampaignRetryFailedPost,
  handleWaitlistCampaignStartPost,
  handleWaitlistCampaignsListGet,
  handleWaitlistRegistrationDetailGet,
  handleWaitlistRegistrationRetryConfirmationEmailPost,
  handleWaitlistRegistrationsListGet,
  handleWaitlistStatsGet,
} from "../src/lib/bff/waitlistHandlers.ts";
import {
  validateWaitlistCampaignDetailPayload,
  validateWaitlistCampaignDetailResponsePayload,
  validateWaitlistCampaignListPayload,
  validateWaitlistCampaignRetryFailedPayload,
  validateWaitlistCampaignStartPayload,
  validateWaitlistConfirmationEmailRetryPayload,
  validateWaitlistRegistrationDeletePayload,
  validateWaitlistRegistrationDetailPayload,
  validateWaitlistRegistrationListPayload,
  validateWaitlistStatsPayload,
  validateWaitlistUnmatchedWebhookEventsPayload,
} from "../src/lib/bff/waitlistResponseValidation.ts";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from "../src/lib/auth/constants.ts";

const REGISTRATION_ID = "00000000-0000-4000-8000-000000000001";
const CAMPAIGN_ID = "00000000-0000-4000-8000-000000000002";
const RECIPIENT_ID = "00000000-0000-4000-8000-000000000003";
const TIMESTAMP = "2027-01-10T12:00:00.000Z";

const registrationItem = {
  id: REGISTRATION_ID,
  name: "Jane Doe",
  email: "jane@example.com",
  registeredAt: TIMESTAMP,
  status: "REGISTERED",
  eligibilityStatus: "ELIGIBLE",
  confirmationEmailStatus: "PENDING",
  confirmationEmailDisplayState: "PENDING",
  confirmationEmailAutoRolloutEligible: false,
  confirmationEmailDeliveryStatus: "UNKNOWN",
  confirmationEmailAttempts: 0,
  confirmationEmailSentAt: null,
};

const registrationList = {
  items: [registrationItem],
  page: 1,
  limit: 10,
  total: 1,
  totalPages: 1,
};

const stats = {
  totalRegistrations: 1,
  eligibleRegistrations: 1,
  ineligibleRegistrations: 0,
  afterCutoffRegistrations: 0,
  unsubscribedRegistrations: 0,
  confirmationEmailPending: 1,
  confirmationEmailSending: 0,
  confirmationEmailSent: 0,
  confirmationEmailFailed: 0,
  snapshotAt: TIMESTAMP,
};

const registrationDetail = {
  id: REGISTRATION_ID,
  name: "Jane Doe",
  email: "jane@example.com",
  source: "WAITLIST_PAGE",
  registeredAt: TIMESTAMP,
  status: "REGISTERED",
  eligibilityStatus: "ELIGIBLE",
  promotionStartsAt: TIMESTAMP,
  promotionEndsAt: TIMESTAMP,
  promotionPolicyStatus: "CURRENT_POLICY",
  confirmationEmailStatus: "FAILED",
  confirmationEmailDisplayState: "FAILED",
  confirmationEmailAutoRolloutEligible: false,
  confirmationEmailFailureClassification: "RETRYABLE",
  confirmationEmailAttempts: 2,
  confirmationEmailMaxAttempts: 5,
  confirmationEmailLastAttemptAt: TIMESTAMP,
  confirmationEmailSentAt: null,
  confirmationEmailNextAttemptAt: null,
  confirmationEmailProviderMessageId: null,
  confirmationEmailErrorCode: "EMAIL_DELIVERY_FAILED",
  confirmationEmailErrorMessage: "Safe delivery failure",
  confirmationEmailFirstSubmittedAt: null,
  confirmationEmailPayloadFingerprint: null,
  confirmationEmailDeliveryStatus: "UNKNOWN",
  confirmationEmailLastDeliveryEventAt: null,
  confirmationEmailDeliveredAt: null,
  confirmationEmailCanRetry: false,
  confirmationEmailRetryBlockedReason: null,
  confirmationEmailCanRecover: false,
  confirmationEmailRecoveryBlockedReason: null,
  reconciliationEvents: [],
  confirmationDeliveryEvents: [],
};

const confirmationRetry = {
  id: REGISTRATION_ID,
  confirmationEmailStatus: "PENDING",
  confirmationEmailAttempts: 0,
  confirmationEmailNextAttemptAt: TIMESTAMP,
  requeuedCount: 1,
};

const campaignSummary = {
  id: CAMPAIGN_ID,
  name: "Launch",
  subject: "Doot launches",
  status: "QUEUED",
  createdAt: TIMESTAMP,
  startedAt: null,
  completedAt: null,
  recipientCount: 0,
  pendingCount: 0,
  sendingCount: 0,
  sentCount: 0,
  failedCount: 0,
};

const campaignDetail = {
  ...campaignSummary,
  body: "Hello",
};

const campaignList = {
  items: [campaignSummary],
  page: 1,
  limit: 10,
  total: 1,
  totalPages: 1,
};

const recipient = {
  id: RECIPIENT_ID,
  waitlistRegistrationId: REGISTRATION_ID,
  email: "jane@example.com",
  status: "PENDING",
  attempts: 0,
  nextAttemptAt: TIMESTAMP,
  lastAttemptAt: null,
  sentAt: null,
  failureCode: null,
  failureMessage: null,
};

const campaignDetailResponse = {
  campaign: campaignDetail,
  recipients: {
    items: [recipient],
    page: 1,
    limit: 10,
    total: 1,
    totalPages: 1,
  },
};

const campaignStart = {
  id: CAMPAIGN_ID,
  status: "RUNNING",
  recipientCount: 2,
  startedAt: TIMESTAMP,
  alreadyStarted: false,
};

const campaignRetryFailed = {
  id: CAMPAIGN_ID,
  status: "RUNNING",
  recipientCount: 2,
  requeuedCount: 1,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("waitlist BFF response validators", () => {
  it("accepts valid payloads for every Waitlist BFF success contract", () => {
    expect(validateWaitlistRegistrationListPayload(registrationList)).toEqual(
      registrationList,
    );
    expect(validateWaitlistStatsPayload(stats)).toEqual(stats);
    expect(validateWaitlistRegistrationDetailPayload(registrationDetail)).toEqual(
      registrationDetail,
    );
    expect(validateWaitlistConfirmationEmailRetryPayload(confirmationRetry)).toEqual(
      confirmationRetry,
    );
    expect(
      validateWaitlistRegistrationDeletePayload({
        id: REGISTRATION_ID,
        deleted: true,
      }),
    ).toEqual({ id: REGISTRATION_ID, deleted: true });
    expect(validateWaitlistCampaignListPayload(campaignList)).toEqual(campaignList);
    expect(validateWaitlistCampaignDetailPayload(campaignDetail)).toEqual(
      campaignDetail,
    );
    expect(
      validateWaitlistCampaignDetailResponsePayload(campaignDetailResponse),
    ).toEqual(campaignDetailResponse);
    expect(validateWaitlistCampaignStartPayload(campaignStart)).toEqual(campaignStart);
    expect(validateWaitlistCampaignRetryFailedPayload(campaignRetryFailed)).toEqual(
      campaignRetryFailed,
    );
  });

  it("validates unmatched webhook event payloads and automatic rollout eligibility", () => {
    const payload = {
      items: [
        {
          id: "00000000-0000-4000-8000-000000000123",
          eventType: "email.delivered",
          providerEmailId: "provider_email_safe",
          occurredAt: TIMESTAMP,
          receivedAt: TIMESTAMP,
        },
      ],
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    };
    expect(validateWaitlistUnmatchedWebhookEventsPayload(payload)).toEqual(payload);
    expect(() =>
      validateWaitlistUnmatchedWebhookEventsPayload({
        ...payload,
        items: [{ ...payload.items[0], id: "not-a-uuid" }],
      }),
    ).toThrow();

    expect(
      validateWaitlistRegistrationDetailPayload({
        ...registrationDetail,
        confirmationEmailAutoRolloutEligible: true,
      }),
    ).toMatchObject({ confirmationEmailAutoRolloutEligible: true });
    expect(
      validateWaitlistRegistrationListPayload({
        ...registrationList,
        items: [{ ...registrationItem, confirmationEmailAutoRolloutEligible: true }],
      }).items[0],
    ).toMatchObject({ confirmationEmailAutoRolloutEligible: true });
  });

  it("accepts explicit nullable fields when strings or timestamps are present", () => {
    expect(
      validateWaitlistRegistrationDetailPayload({
        ...registrationDetail,
        confirmationEmailLastAttemptAt: null,
        confirmationEmailSentAt: TIMESTAMP,
        confirmationEmailErrorCode: null,
        confirmationEmailErrorMessage: "Safe error",
      }),
    ).toMatchObject({
      confirmationEmailLastAttemptAt: null,
      confirmationEmailSentAt: TIMESTAMP,
      confirmationEmailErrorCode: null,
      confirmationEmailErrorMessage: "Safe error",
    });
    expect(
      validateWaitlistCampaignDetailPayload({
        ...campaignDetail,
        startedAt: TIMESTAMP,
      }),
    ).toMatchObject({
      startedAt: TIMESTAMP,
      completedAt: null,
    });
  });

  it.each([
    [
      "registration list missing items",
      () =>
        validateWaitlistRegistrationListPayload({
          page: 1,
          limit: 10,
          total: 0,
          totalPages: 1,
        }),
    ],
    [
      "registration item missing id",
      () =>
        validateWaitlistRegistrationListPayload({
          ...registrationList,
          items: [{ ...registrationItem, id: undefined }],
        }),
    ],
    [
      "stats missing count",
      () => validateWaitlistStatsPayload({ ...stats, totalRegistrations: undefined }),
    ],
    [
      "detail missing source",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          source: undefined,
        }),
    ],
    [
      "retry missing requeuedCount",
      () =>
        validateWaitlistConfirmationEmailRetryPayload({
          ...confirmationRetry,
          requeuedCount: undefined,
        }),
    ],
    [
      "campaign detail missing body",
      () =>
        validateWaitlistCampaignDetailPayload({ ...campaignDetail, body: undefined }),
    ],
    [
      "campaign list missing totalPages",
      () =>
        validateWaitlistCampaignListPayload({ ...campaignList, totalPages: undefined }),
    ],
    [
      "campaign detail response missing recipients",
      () => validateWaitlistCampaignDetailResponsePayload({ campaign: campaignDetail }),
    ],
    [
      "campaign start missing alreadyStarted",
      () =>
        validateWaitlistCampaignStartPayload({
          ...campaignStart,
          alreadyStarted: undefined,
        }),
    ],
    [
      "campaign retry-failed missing requeuedCount",
      () =>
        validateWaitlistCampaignRetryFailedPayload({
          ...campaignRetryFailed,
          requeuedCount: undefined,
        }),
    ],
  ])("rejects %s", (_label, invoke) => {
    expect(invoke).toThrow("Invalid waitlist backend payload.");
  });

  it.each([
    [
      "non-array registration items",
      () =>
        validateWaitlistRegistrationListPayload({
          ...registrationList,
          items: "not-an-array",
        }),
    ],
    [
      "string registration count",
      () => validateWaitlistStatsPayload({ ...stats, confirmationEmailSent: "1" }),
    ],
    [
      "numeric detail source",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          source: 42,
        }),
    ],
    [
      "numeric retry attempts",
      () =>
        validateWaitlistConfirmationEmailRetryPayload({
          ...confirmationRetry,
          confirmationEmailAttempts: "0",
        }),
    ],
    [
      "numeric campaign name",
      () => validateWaitlistCampaignDetailPayload({ ...campaignDetail, name: 42 }),
    ],
    [
      "non-array campaign items",
      () => validateWaitlistCampaignListPayload({ ...campaignList, items: {} }),
    ],
    [
      "non-array recipient items",
      () =>
        validateWaitlistCampaignDetailResponsePayload({
          ...campaignDetailResponse,
          recipients: { ...campaignDetailResponse.recipients, items: "x" },
        }),
    ],
    [
      "string start alreadyStarted",
      () =>
        validateWaitlistCampaignStartPayload({
          ...campaignStart,
          alreadyStarted: "false",
        }),
    ],
    [
      "numeric retry status",
      () =>
        validateWaitlistCampaignRetryFailedPayload({
          ...campaignRetryFailed,
          status: 1,
        }),
    ],
  ])("rejects incorrect field types: %s", (_label, invoke) => {
    expect(invoke).toThrow("Invalid waitlist backend payload.");
  });

  it.each([
    [
      "unknown registration status",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          status: "PENDING",
        }),
    ],
    [
      "unknown eligibility status",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          eligibilityStatus: "MAYBE",
        }),
    ],
    [
      "unknown confirmation status",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          confirmationEmailStatus: "CANCELLED",
        }),
    ],
    [
      "unknown campaign status",
      () =>
        validateWaitlistCampaignDetailPayload({ ...campaignDetail, status: "PAUSED" }),
    ],
    [
      "unknown recipient status",
      () =>
        validateWaitlistCampaignDetailResponsePayload({
          ...campaignDetailResponse,
          recipients: {
            ...campaignDetailResponse.recipients,
            items: [{ ...recipient, status: "UNKNOWN" }],
          },
        }),
    ],
    [
      "unknown retry status",
      () =>
        validateWaitlistConfirmationEmailRetryPayload({
          ...confirmationRetry,
          confirmationEmailStatus: "RETRYING",
        }),
    ],
  ])("rejects %s", (_label, invoke) => {
    expect(invoke).toThrow("Invalid waitlist backend payload.");
  });

  it.each([
    [
      "zero page",
      () => validateWaitlistRegistrationListPayload({ ...registrationList, page: 0 }),
    ],
    [
      "negative limit",
      () => validateWaitlistRegistrationListPayload({ ...registrationList, limit: -1 }),
    ],
    [
      "negative total",
      () => validateWaitlistRegistrationListPayload({ ...registrationList, total: -1 }),
    ],
    [
      "zero totalPages",
      () =>
        validateWaitlistRegistrationListPayload({ ...registrationList, totalPages: 0 }),
    ],
    [
      "negative registration attempts",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          confirmationEmailAttempts: -1,
        }),
    ],
    [
      "negative stats count",
      () => validateWaitlistStatsPayload({ ...stats, eligibleRegistrations: -1 }),
    ],
    [
      "negative campaign count",
      () => validateWaitlistCampaignDetailPayload({ ...campaignDetail, sentCount: -1 }),
    ],
    [
      "negative recipient attempts",
      () =>
        validateWaitlistCampaignDetailResponsePayload({
          ...campaignDetailResponse,
          recipients: {
            ...campaignDetailResponse.recipients,
            items: [{ ...recipient, attempts: -1 }],
          },
        }),
    ],
    [
      "negative start recipientCount",
      () =>
        validateWaitlistCampaignStartPayload({ ...campaignStart, recipientCount: -1 }),
    ],
    [
      "negative retry requeuedCount",
      () =>
        validateWaitlistCampaignRetryFailedPayload({
          ...campaignRetryFailed,
          requeuedCount: -1,
        }),
    ],
  ])("rejects invalid pagination or count values: %s", (_label, invoke) => {
    expect(invoke).toThrow("Invalid waitlist backend payload.");
  });

  it.each([
    [
      "registration sent timestamp number",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          confirmationEmailSentAt: 123,
        }),
    ],
    [
      "registration error code boolean",
      () =>
        validateWaitlistRegistrationDetailPayload({
          ...registrationDetail,
          confirmationEmailErrorCode: false,
        }),
    ],
    [
      "retry next attempt invalid string",
      () =>
        validateWaitlistConfirmationEmailRetryPayload({
          ...confirmationRetry,
          confirmationEmailNextAttemptAt: "not-a-date",
        }),
    ],
    [
      "campaign started timestamp object",
      () => validateWaitlistCampaignDetailPayload({ ...campaignDetail, startedAt: {} }),
    ],
    [
      "recipient failureMessage number",
      () =>
        validateWaitlistCampaignDetailResponsePayload({
          ...campaignDetailResponse,
          recipients: {
            ...campaignDetailResponse.recipients,
            items: [{ ...recipient, failureMessage: 7 }],
          },
        }),
    ],
  ])("rejects invalid nullable field types: %s", (_label, invoke) => {
    expect(invoke).toThrow("Invalid waitlist backend payload.");
  });
});

describe("waitlist BFF handler validation safety", () => {
  it.each([
    [
      "registration list",
      200,
      () =>
        handleWaitlistRegistrationsListGet(
          new Request("http://localhost/api/waitlist"),
          {
            fetch: vi
              .fn()
              .mockResolvedValue(
                jsonResponse(
                  { success: true, data: { unexpected: "internal-provider-error" } },
                  200,
                ),
              ),
            parse: parseBackendJson,
          },
        ),
    ],
    [
      "stats",
      200,
      () =>
        handleWaitlistStatsGet({
          fetch: vi
            .fn()
            .mockResolvedValue(
              jsonResponse(
                { success: true, data: { secret: "internal-provider-error" } },
                200,
              ),
            ),
          parse: parseBackendJson,
        }),
    ],
    [
      "registration detail",
      200,
      () =>
        handleWaitlistRegistrationDetailGet(REGISTRATION_ID, {
          fetch: vi
            .fn()
            .mockResolvedValue(
              jsonResponse(
                { success: true, data: { secret: "internal-provider-error" } },
                200,
              ),
            ),
          parse: parseBackendJson,
        }),
    ],
    [
      "confirmation retry",
      200,
      () =>
        handleWaitlistRegistrationRetryConfirmationEmailPost(REGISTRATION_ID, {
          fetch: vi
            .fn()
            .mockResolvedValue(
              jsonResponse(
                { success: true, data: { secret: "internal-provider-error" } },
                200,
              ),
            ),
          parse: parseBackendJson,
        }),
    ],
    [
      "campaign list",
      200,
      () =>
        handleWaitlistCampaignsListGet(
          new Request("http://localhost/api/waitlist/campaigns"),
          {
            fetch: vi
              .fn()
              .mockResolvedValue(
                jsonResponse(
                  { success: true, data: { secret: "internal-provider-error" } },
                  200,
                ),
              ),
            parse: parseBackendJson,
          },
        ),
    ],
    [
      "campaign create",
      201,
      () =>
        handleWaitlistCampaignCreatePost(
          new Request("http://localhost/api/waitlist/campaigns", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              name: "Launch",
              subject: "Doot launches",
              body: "Hello",
            }),
          }),
          {
            fetch: vi
              .fn()
              .mockResolvedValue(
                jsonResponse(
                  { success: true, data: { secret: "internal-provider-error" } },
                  201,
                ),
              ),
            parse: parseBackendJson,
          },
        ),
    ],
    [
      "campaign detail",
      200,
      () =>
        handleWaitlistCampaignDetailGet(
          CAMPAIGN_ID,
          new Request("http://localhost/api/waitlist/campaigns/x"),
          {
            fetch: vi
              .fn()
              .mockResolvedValue(
                jsonResponse(
                  { success: true, data: { secret: "internal-provider-error" } },
                  200,
                ),
              ),
            parse: parseBackendJson,
          },
        ),
    ],
    [
      "campaign start",
      200,
      () =>
        handleWaitlistCampaignStartPost(CAMPAIGN_ID, {
          fetch: vi
            .fn()
            .mockResolvedValue(
              jsonResponse(
                { success: true, data: { secret: "internal-provider-error" } },
                200,
              ),
            ),
          parse: parseBackendJson,
        }),
    ],
    [
      "campaign retry-failed",
      200,
      () =>
        handleWaitlistCampaignRetryFailedPost(CAMPAIGN_ID, {
          fetch: vi
            .fn()
            .mockResolvedValue(
              jsonResponse(
                { success: true, data: { secret: "internal-provider-error" } },
                200,
              ),
            ),
          parse: parseBackendJson,
        }),
    ],
  ])(
    "returns a safe 502 for malformed successful payload on %s",
    async (_label, expectedOriginalStatus, invoke) => {
      void expectedOriginalStatus;
      const response = await invoke();
      expect(response.status).toBe(502);
      const body = await response.json();
      expect(body).toEqual({
        success: false,
        error: "Backend returned an invalid response. Please try again.",
      });
      expect(JSON.stringify(body)).not.toContain("internal-provider-error");
    },
  );

  it("returns a safe 502 for malformed JSON on a successful Waitlist response", async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response("not-json", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const response = await handleWaitlistRegistrationsListGet(
      new Request("http://localhost/api/waitlist"),
      { fetch, parse: parseBackendJson },
    );
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      error: "Backend returned an invalid response. Please try again.",
    });
  });

  it("preserves refreshed session cookies when validation rejects a retried response", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { success: false, error: { code: "TOKEN_EXPIRED", message: "Expired" } },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: { totalRegistrations: "bad" } }, 200),
      );
    const refreshSession = vi.fn(async () => ({
      status: "refreshed" as const,
      tokens: {
        accessToken: "fresh-access",
        refreshToken: "fresh-refresh",
        expiresIn: 900,
      },
    }));

    const response = await handleWaitlistStatsGet({
      fetch,
      parse: parseBackendJson,
      refreshSession,
    });

    expect(response.status).toBe(502);
    const cookies = response.headers.getSetCookie();
    expect(cookies.join(",")).toContain(`${ACCESS_TOKEN_COOKIE}=fresh-access`);
    expect(cookies.join(",")).toContain(`${REFRESH_TOKEN_COOKIE}=fresh-refresh`);
  });
});
