import { describe, expect, it, vi } from "vitest";
import { parseBackendJson } from "../src/lib/backendClient.ts";
import {
  WAITLIST_IDEMPOTENCY_HEADER,
  buildUnmatchedWaitlistWebhookEventsBackendPath,
  buildWaitlistCampaignDetailBackendPath,
  buildWaitlistCampaignListBackendPath,
  buildWaitlistRegistrationsListBackendPath,
  isValidWaitlistCampaignId,
  isValidWaitlistRegistrationId,
  waitlistCampaignRetryFailedBackendPath,
  waitlistCampaignStartBackendPath,
  waitlistCampaignsCreateBackendPath,
  waitlistRegistrationDetailBackendPath,
  waitlistRegistrationRecoverConfirmationEmailBackendPath,
  waitlistRegistrationRetryConfirmationEmailBackendPath,
} from "../src/lib/bff/waitlist.ts";
import {
  handleWaitlistCampaignCreatePost,
  handleWaitlistCampaignDetailGet,
  handleWaitlistCampaignRetryFailedPost,
  handleWaitlistCampaignStartPost,
  handleWaitlistCampaignsListGet,
  handleWaitlistRegistrationDelete,
  handleWaitlistRegistrationDetailGet,
  handleWaitlistRegistrationRecoverConfirmationEmailPost,
  handleWaitlistRegistrationRetryConfirmationEmailPost,
  handleWaitlistRegistrationsListGet,
  handleWaitlistStatsGet,
  handleWaitlistUnmatchedWebhookEventsGet,
} from "../src/lib/bff/waitlistHandlers.ts";

const VALID_REGISTRATION_ID = "00000000-0000-4000-8000-000000000001";
const VALID_CAMPAIGN_ID = "00000000-0000-4000-8000-000000000002";
const VALID_TIMESTAMP = "2027-01-10T12:00:00.000Z";

const validCampaignDetail = {
  id: VALID_CAMPAIGN_ID,
  name: "Launch",
  subject: "Doot launches",
  body: "Hello\nWorld",
  status: "QUEUED",
  createdAt: VALID_TIMESTAMP,
  startedAt: null,
  completedAt: null,
  recipientCount: 0,
  pendingCount: 0,
  sendingCount: 0,
  sentCount: 0,
  failedCount: 0,
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("admin-panel waitlist BFF helpers", () => {
  it("validates registration and campaign UUIDs", () => {
    expect(isValidWaitlistRegistrationId(VALID_REGISTRATION_ID)).toBe(true);
    expect(isValidWaitlistCampaignId(VALID_CAMPAIGN_ID)).toBe(true);
    expect(isValidWaitlistRegistrationId("../campaigns")).toBe(false);
    expect(isValidWaitlistCampaignId("campaign-uuid-1")).toBe(false);
    expect(isValidWaitlistRegistrationId("")).toBe(false);
    expect(isValidWaitlistRegistrationId(` ${VALID_REGISTRATION_ID} `)).toBe(false);
  });

  it("allowlists registration list query params and drops unknown params", () => {
    const path = buildWaitlistRegistrationsListBackendPath(
      new URLSearchParams({
        page: "2",
        limit: "10",
        search: "Alice New",
        status: "REGISTERED",
        eligibilityStatus: "ELIGIBLE",
        confirmationEmailStatus: "SENT",
        from: "2026-12-01T00:00:00.000Z",
        to: "2027-01-12T18:29:59.000Z",
        recipientSearch: "do-not-forward",
        foo: "bar",
      }),
    );
    const url = new URL(path, "http://localhost");
    expect(url.pathname).toBe("/api/v1/admin/waitlist");
    expect(Object.fromEntries(url.searchParams.entries())).toEqual({
      page: "2",
      limit: "10",
      search: "Alice New",
      status: "REGISTERED",
      eligibilityStatus: "ELIGIBLE",
      confirmationEmailStatus: "SENT",
      from: "2026-12-01T00:00:00.000Z",
      to: "2027-01-12T18:29:59.000Z",
    });
  });

  it("omits blank query values and builds encoded detail/mutation paths", () => {
    const path = buildWaitlistRegistrationsListBackendPath(
      new URLSearchParams({ page: " 1 ", search: "   ", limit: "" }),
    );
    expect(path).toBe("/api/v1/admin/waitlist?page=1");
    expect(waitlistRegistrationDetailBackendPath(VALID_REGISTRATION_ID)).toBe(
      `/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}`,
    );
    expect(
      waitlistRegistrationRetryConfirmationEmailBackendPath(VALID_REGISTRATION_ID),
    ).toBe(`/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}/retry-confirmation-email`);
    expect(
      waitlistRegistrationRecoverConfirmationEmailBackendPath(VALID_REGISTRATION_ID),
    ).toBe(
      `/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}/recover-confirmation-email`,
    );
    expect(waitlistCampaignsCreateBackendPath()).toBe(
      "/api/v1/admin/waitlist/campaigns",
    );
    expect(waitlistCampaignStartBackendPath(VALID_CAMPAIGN_ID)).toBe(
      `/api/v1/admin/waitlist/campaigns/${VALID_CAMPAIGN_ID}/start`,
    );
    expect(waitlistCampaignRetryFailedBackendPath(VALID_CAMPAIGN_ID)).toBe(
      `/api/v1/admin/waitlist/campaigns/${VALID_CAMPAIGN_ID}/retry-failed`,
    );
  });

  it("allows only page and limit on campaign list/detail queries", () => {
    const listUrl = new URL(
      buildWaitlistCampaignListBackendPath(
        new URLSearchParams({
          page: "3",
          limit: "10",
          search: "ignored",
          status: "FAILED",
        }),
      ),
      "http://localhost",
    );
    expect(listUrl.pathname).toBe("/api/v1/admin/waitlist/campaigns");
    expect(Object.fromEntries(listUrl.searchParams.entries())).toEqual({
      page: "3",
      limit: "10",
    });

    const detailUrl = new URL(
      buildWaitlistCampaignDetailBackendPath(
        VALID_CAMPAIGN_ID,
        new URLSearchParams({ page: "2", limit: "10", status: "SENT" }),
      ),
      "http://localhost",
    );
    expect(detailUrl.pathname).toBe(
      `/api/v1/admin/waitlist/campaigns/${VALID_CAMPAIGN_ID}`,
    );
    expect(Object.fromEntries(detailUrl.searchParams.entries())).toEqual({
      page: "2",
      limit: "10",
    });
  });
});

describe("admin-panel waitlist BFF handlers", () => {
  it("rejects malformed registration and campaign ids before backend calls", async () => {
    const fetch = vi.fn();
    const deps = { fetch, parse: parseBackendJson };

    const registration = await handleWaitlistRegistrationDetailGet("bad-id", deps);
    expect(registration.status).toBe(400);
    expect(await registration.json()).toEqual({
      success: false,
      error: "Invalid waitlist registration id.",
    });

    const campaign = await handleWaitlistCampaignDetailGet(
      "bad-id",
      new Request("http://localhost/api/waitlist/campaigns/bad-id"),
      deps,
    );
    expect(campaign.status).toBe(400);
    expect(await campaign.json()).toEqual({
      success: false,
      error: "Invalid campaign id.",
    });

    const start = await handleWaitlistCampaignStartPost("bad-id", deps);
    expect(start.status).toBe(400);

    const retry = await handleWaitlistCampaignRetryFailedPost("bad-id", deps);
    expect(retry.status).toBe(400);

    const confirmationRetry =
      await handleWaitlistRegistrationRetryConfirmationEmailPost("bad-id", deps);
    expect(confirmationRetry.status).toBe(400);
    expect(await confirmationRetry.json()).toEqual({
      success: false,
      error: "Invalid waitlist registration id.",
    });

    const deleteRegistration = await handleWaitlistRegistrationDelete("bad-id", deps);
    expect(deleteRegistration.status).toBe(400);
    expect(await deleteRegistration.json()).toEqual({
      success: false,
      error: "Invalid waitlist registration id.",
    });

    expect(fetch).not.toHaveBeenCalled();
  });

  it("forwards list, stats, and detail GET requests to expected backend paths", async () => {
    const registrationListPath = "/api/v1/admin/waitlist?page=2&limit=10&search=alice";
    const campaignListPath = "/api/v1/admin/waitlist/campaigns?page=1&limit=10";
    const campaignDetailPath = `/api/v1/admin/waitlist/campaigns/${VALID_CAMPAIGN_ID}?page=3&limit=10`;
    const validPayloads: Record<string, unknown> = {
      [registrationListPath]: {
        items: [],
        page: 2,
        limit: 10,
        total: 0,
        totalPages: 1,
      },
      "/api/v1/admin/waitlist/stats": {
        totalRegistrations: 0,
        eligibleRegistrations: 0,
        ineligibleRegistrations: 0,
        afterCutoffRegistrations: 0,
        unsubscribedRegistrations: 0,
        confirmationEmailPending: 0,
        confirmationEmailSending: 0,
        confirmationEmailSent: 0,
        confirmationEmailFailed: 0,
        snapshotAt: VALID_TIMESTAMP,
      },
      [`/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}`]: {
        id: VALID_REGISTRATION_ID,
        name: "Jane Doe",
        email: "jane@example.com",
        source: "WAITLIST_PAGE",
        registeredAt: VALID_TIMESTAMP,
        status: "REGISTERED",
        eligibilityStatus: "ELIGIBLE",
        promotionStartsAt: "2027-01-12T18:30:00.000Z",
        promotionEndsAt: "2027-04-12T18:30:00.000Z",
        promotionPolicyStatus: "CURRENT_POLICY",
        confirmationEmailStatus: "PENDING",
        confirmationEmailAttempts: 0,
        confirmationEmailLastAttemptAt: null,
        confirmationEmailSentAt: null,
        confirmationEmailErrorCode: null,
        confirmationEmailErrorMessage: null,
      },
      [campaignListPath]: {
        items: [],
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
      },
      [campaignDetailPath]: {
        campaign: { ...validCampaignDetail, body: "Hello", name: "Campaign detail" },
        recipients: { items: [], page: 3, limit: 10, total: 0, totalPages: 1 },
      },
    };
    const fetch = vi
      .fn()
      .mockImplementation(async (path: string) =>
        jsonResponse({ success: true, data: validPayloads[path] }, 200),
      );
    const deps = { fetch, parse: parseBackendJson };

    await handleWaitlistRegistrationsListGet(
      new Request("http://localhost/api/waitlist?page=2&limit=10&search=alice&extra=1"),
      deps,
    );
    expect(fetch).toHaveBeenLastCalledWith(
      "/api/v1/admin/waitlist?page=2&limit=10&search=alice",
    );

    await handleWaitlistStatsGet(deps);
    expect(fetch).toHaveBeenLastCalledWith("/api/v1/admin/waitlist/stats");

    await handleWaitlistRegistrationDetailGet(VALID_REGISTRATION_ID, deps);
    expect(fetch).toHaveBeenLastCalledWith(
      `/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}`,
    );

    await handleWaitlistCampaignsListGet(
      new Request(
        "http://localhost/api/waitlist/campaigns?page=1&limit=10&status=RUNNING",
      ),
      deps,
    );
    expect(fetch).toHaveBeenLastCalledWith(
      "/api/v1/admin/waitlist/campaigns?page=1&limit=10",
    );

    await handleWaitlistCampaignDetailGet(
      VALID_CAMPAIGN_ID,
      new Request(
        "http://localhost/api/waitlist/campaigns/id?page=3&limit=10&search=x",
      ),
      deps,
    );
    expect(fetch).toHaveBeenLastCalledWith(
      `/api/v1/admin/waitlist/campaigns/${VALID_CAMPAIGN_ID}?page=3&limit=10`,
    );
  });

  it("forwards unmatched webhook event list requests with allowlisted pagination", async () => {
    const payload = {
      items: [
        {
          id: "00000000-0000-4000-8000-000000000123",
          eventType: "email.delivered",
          providerEmailId: "provider_email_safe",
          occurredAt: VALID_TIMESTAMP,
          receivedAt: VALID_TIMESTAMP,
        },
      ],
      page: 2,
      limit: 10,
      total: 1,
      totalPages: 1,
    };
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: true, data: payload }, 200));
    const response = await handleWaitlistUnmatchedWebhookEventsGet(
      new Request(
        "http://localhost/api/waitlist/webhook-events/unmatched?page=2&limit=10&search=ignored&extra=1",
      ),
      { fetch, parse: parseBackendJson },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: payload });
    expect(fetch).toHaveBeenCalledWith(
      "/api/v1/admin/waitlist/webhook-events/unmatched?page=2&limit=10",
    );
    expect(
      buildUnmatchedWaitlistWebhookEventsBackendPath(
        new URLSearchParams("page=1&limit=10&extra=1"),
      ),
    ).toBe("/api/v1/admin/waitlist/webhook-events/unmatched?page=1&limit=10");
  });

  it("creates a campaign with validated allowlisted body and idempotency header", async () => {
    const fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: true,
          data: validCampaignDetail,
        },
        201,
      ),
    );
    const deps = { fetch, parse: parseBackendJson };

    const response = await handleWaitlistCampaignCreatePost(
      new Request("http://localhost/api/waitlist/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [WAITLIST_IDEMPOTENCY_HEADER]: "launch-key-1",
        },
        body: JSON.stringify({
          name: "  Launch  ",
          subject: "  Doot launches  ",
          body: "  Hello\r\nWorld  ",
        }),
      }),
      deps,
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({
      success: true,
      data: { id: VALID_CAMPAIGN_ID },
    });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/api/v1/admin/waitlist/campaigns", {
      method: "POST",
      body: JSON.stringify({
        name: "Launch",
        subject: "Doot launches",
        body: "Hello\nWorld",
      }),
      headers: { [WAITLIST_IDEMPOTENCY_HEADER]: "launch-key-1" },
    });
  });

  it("does not forward an idempotency header when absent", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ success: true, data: validCampaignDetail }, 201),
      );
    const response = await handleWaitlistCampaignCreatePost(
      new Request("http://localhost/api/waitlist/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Launch",
          subject: "Doot launches",
          body: "Hello",
        }),
      }),
      { fetch, parse: parseBackendJson },
    );
    expect(response.status).toBe(201);
    const init = fetch.mock.calls[0]?.[1] as { headers?: Record<string, string> };
    expect(init.headers?.[WAITLIST_IDEMPOTENCY_HEADER]).toBeUndefined();
  });

  it("rejects invalid create bodies and idempotency keys before backend calls", async () => {
    const fetch = vi.fn();
    const deps = { fetch, parse: parseBackendJson };
    const validBody = {
      name: "Launch",
      subject: "Doot launches",
      body: "Hello",
    };
    const makeRequest = (body: string, headers?: Record<string, string>) =>
      new Request("http://localhost/api/waitlist/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body,
      });

    const invalidJson = await handleWaitlistCampaignCreatePost(makeRequest("{"), deps);
    expect(invalidJson.status).toBe(400);

    for (const badBody of [
      { ...validBody, extra: "nope" },
      { ...validBody, name: "A" },
      { ...validBody, subject: "Hi" },
      { ...validBody, subject: "Doot\r\nBcc: attacker@example.com" },
      { ...validBody, body: "   " },
      { ...validBody, body: "x".repeat(5001) },
      { ...validBody, body: "bad\u0000body" },
      { ...validBody, body: null },
    ]) {
      const response = await handleWaitlistCampaignCreatePost(
        makeRequest(JSON.stringify(badBody)),
        deps,
      );
      expect(response.status).toBe(400);
      expect((await response.json()).success).toBe(false);
    }

    const longKey = await handleWaitlistCampaignCreatePost(
      makeRequest(JSON.stringify(validBody), {
        [WAITLIST_IDEMPOTENCY_HEADER]: "k".repeat(129),
      }),
      deps,
    );
    expect(longKey.status).toBe(400);
    expect(await longKey.json()).toEqual({
      success: false,
      error: "Idempotency-Key is too long.",
    });

    const badKey = await handleWaitlistCampaignCreatePost(
      makeRequest(JSON.stringify(validBody), {
        [WAITLIST_IDEMPOTENCY_HEADER]: "bad key",
      }),
      deps,
    );
    expect(badKey.status).toBe(400);
    expect(await badKey.json()).toEqual({
      success: false,
      error: "Idempotency-Key contains invalid characters.",
    });

    expect(fetch).not.toHaveBeenCalled();
  });

  it("preserves backend error statuses and messages, including idempotency conflicts", async () => {
    const conflictFetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: false,
          error: {
            code: "IDEMPOTENCY_CONFLICT",
            message: "Idempotency key was reused with a different request payload.",
          },
        },
        409,
      ),
    );
    const conflict = await handleWaitlistCampaignCreatePost(
      new Request("http://localhost/api/waitlist/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [WAITLIST_IDEMPOTENCY_HEADER]: "launch-key-1",
        },
        body: JSON.stringify({
          name: "Launch",
          subject: "Doot launches",
          body: "Hello",
        }),
      }),
      { fetch: conflictFetch, parse: parseBackendJson },
    );
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({
      success: false,
      error: "Idempotency key was reused with a different request payload.",
    });

    for (const [status, message] of [
      [403, "You do not have permission to access this resource."],
      [404, "Campaign not found."],
      [503, "BACKEND_API_URL is not configured."],
    ] as const) {
      const fetch = vi
        .fn()
        .mockResolvedValue(
          jsonResponse({ success: false, error: { message } }, status),
        );
      const response = await handleWaitlistCampaignDetailGet(
        VALID_CAMPAIGN_ID,
        new Request("http://localhost/api/waitlist/campaigns/id"),
        { fetch, parse: parseBackendJson },
      );
      expect(response.status).toBe(status);
      expect(await response.json()).toEqual({ success: false, error: message });
    }
  });

  it("preserves idempotency header and body through one refresh retry", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { success: false, error: { code: "TOKEN_EXPIRED", message: "Expired" } },
          401,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({ success: true, data: validCampaignDetail }, 201),
      );
    const refreshSession = vi.fn(async () => ({
      status: "refreshed" as const,
      tokens: {
        accessToken: "fresh-access",
        refreshToken: "fresh-refresh",
        expiresIn: 900,
      },
    }));
    const response = await handleWaitlistCampaignCreatePost(
      new Request("http://localhost/api/waitlist/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          [WAITLIST_IDEMPOTENCY_HEADER]: "launch-key-retry",
        },
        body: JSON.stringify({
          name: "Launch",
          subject: "Doot launches",
          body: "Hello",
        }),
      }),
      { fetch, parse: parseBackendJson, refreshSession },
    );

    expect(response.status).toBe(201);
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[1]?.[1]).toMatchObject({
      method: "POST",
      accessToken: "fresh-access",
      headers: { [WAITLIST_IDEMPOTENCY_HEADER]: "launch-key-retry" },
    });
  });

  it("forwards confirmation-email retry POST and preserves 409 status/message", async () => {
    const retryPayloads = [
      {
        id: VALID_REGISTRATION_ID,
        confirmationEmailStatus: "PENDING",
        confirmationEmailAttempts: 0,
        confirmationEmailNextAttemptAt: "2027-01-10T12:00:00.000Z",
        requeuedCount: 1,
      },
      {
        id: VALID_REGISTRATION_ID,
        confirmationEmailStatus: "SENDING",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        requeuedCount: 1,
      },
      {
        id: VALID_REGISTRATION_ID,
        confirmationEmailStatus: "SENT",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        requeuedCount: 1,
      },
    ];
    for (const payload of retryPayloads) {
      const fetch = vi.fn().mockResolvedValue(
        jsonResponse(
          {
            success: true,
            data: payload,
          },
          200,
        ),
      );
      const response = await handleWaitlistRegistrationRetryConfirmationEmailPost(
        VALID_REGISTRATION_ID,
        { fetch, parse: parseBackendJson },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ success: true, data: payload });
      expect(fetch).toHaveBeenCalledWith(
        `/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}/retry-confirmation-email`,
        { method: "POST" },
      );
    }

    const conflictFetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: false,
          error: {
            code: "WAITLIST_CONFIRMATION_EMAIL_NOT_FAILED",
            message: "Only failed confirmation emails can be retried.",
          },
        },
        409,
      ),
    );
    const conflict = await handleWaitlistRegistrationRetryConfirmationEmailPost(
      VALID_REGISTRATION_ID,
      { fetch: conflictFetch, parse: parseBackendJson },
    );
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({
      success: false,
      error: "Only failed confirmation emails can be retried.",
    });
  });

  it("forwards confirmation-email recovery POST and validates its response contract", async () => {
    const payloads = [
      {
        id: VALID_REGISTRATION_ID,
        confirmationEmailStatus: "SENT",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        confirmationEmailErrorCode: null,
        recoveryOutcome: "DELIVERY_ATTEMPTED",
        requeuedCount: 1,
      },
      {
        id: VALID_REGISTRATION_ID,
        confirmationEmailStatus: "FAILED",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        confirmationEmailErrorCode: "EMAIL_DELIVERY_INTERRUPTED_AMBIGUOUS",
        recoveryOutcome: "AMBIGUOUS_MARKED",
        requeuedCount: 0,
      },
      {
        id: VALID_REGISTRATION_ID,
        confirmationEmailStatus: "FAILED",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        confirmationEmailErrorCode: "EMAIL_DELIVERY_LEGACY_REVIEW_REQUIRED",
        recoveryOutcome: "ACTION_REQUIRED_MARKED",
        requeuedCount: 0,
      },
    ];
    for (const payload of payloads) {
      const fetch = vi
        .fn()
        .mockResolvedValue(jsonResponse({ success: true, data: payload }, 200));
      const response = await handleWaitlistRegistrationRecoverConfirmationEmailPost(
        VALID_REGISTRATION_ID,
        { fetch, parse: parseBackendJson },
      );
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ success: true, data: payload });
      expect(fetch).toHaveBeenCalledWith(
        `/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}/recover-confirmation-email`,
        { method: "POST" },
      );
    }

    const badFetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: true,
          data: {
            id: VALID_REGISTRATION_ID,
            confirmationEmailStatus: "SENT",
            confirmationEmailAttempts: 1,
            confirmationEmailNextAttemptAt: null,
            confirmationEmailErrorCode: null,
            recoveryOutcome: "WEIRD",
            requeuedCount: 1,
          },
        },
        200,
      ),
    );
    const bad = await handleWaitlistRegistrationRecoverConfirmationEmailPost(
      VALID_REGISTRATION_ID,
      { fetch: badFetch, parse: parseBackendJson },
    );
    expect(bad.status).toBe(502);

    const conflictFetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: false,
          error: {
            code: "WAITLIST_CONFIRMATION_EMAIL_RECOVERY_IN_PROGRESS",
            message: "Recovery is not available while the attempt is recent.",
          },
        },
        409,
      ),
    );
    const conflict = await handleWaitlistRegistrationRecoverConfirmationEmailPost(
      VALID_REGISTRATION_ID,
      { fetch: conflictFetch, parse: parseBackendJson },
    );
    expect(conflict.status).toBe(409);
  });

  it("forwards start and retry-failed POST requests to backend mutation paths", async () => {
    const startFetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: true,
          data: {
            id: VALID_CAMPAIGN_ID,
            status: "RUNNING",
            recipientCount: 2,
            startedAt: "2027-01-10T10:00:00.000Z",
            alreadyStarted: false,
          },
        },
        200,
      ),
    );
    const startResponse = await handleWaitlistCampaignStartPost(VALID_CAMPAIGN_ID, {
      fetch: startFetch,
      parse: parseBackendJson,
    });
    expect(startResponse.status).toBe(200);
    expect(startFetch).toHaveBeenCalledWith(
      `/api/v1/admin/waitlist/campaigns/${VALID_CAMPAIGN_ID}/start`,
      { method: "POST" },
    );

    const retryFetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: true,
          data: {
            id: VALID_CAMPAIGN_ID,
            status: "RUNNING",
            recipientCount: 2,
            requeuedCount: 1,
          },
        },
        200,
      ),
    );
    const retryResponse = await handleWaitlistCampaignRetryFailedPost(
      VALID_CAMPAIGN_ID,
      { fetch: retryFetch, parse: parseBackendJson },
    );
    expect(retryResponse.status).toBe(200);
    expect(retryFetch).toHaveBeenCalledWith(
      `/api/v1/admin/waitlist/campaigns/${VALID_CAMPAIGN_ID}/retry-failed`,
      { method: "POST" },
    );
  });
  it("forwards DELETE registration and validates deleted/conflict/malformed responses", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { success: true, data: { id: VALID_REGISTRATION_ID, deleted: true } },
          200,
        ),
      );
    const deps = { fetch, parse: parseBackendJson };
    const response = await handleWaitlistRegistrationDelete(
      VALID_REGISTRATION_ID,
      deps,
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      data: { id: VALID_REGISTRATION_ID, deleted: true },
    });
    expect(fetch).toHaveBeenCalledWith(
      `/api/v1/admin/waitlist/${VALID_REGISTRATION_ID}`,
      { method: "DELETE" },
    );

    const conflictFetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: false,
          error: {
            code: "WAITLIST_REGISTRATION_HAS_CAMPAIGN_RECIPIENTS",
            message:
              "This waitlist registration is linked to a launch campaign and cannot be deleted.",
          },
        },
        409,
      ),
    );
    const conflict = await handleWaitlistRegistrationDelete(VALID_REGISTRATION_ID, {
      fetch: conflictFetch,
      parse: parseBackendJson,
    });
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({
      success: false,
      error:
        "This waitlist registration is linked to a launch campaign and cannot be deleted.",
    });

    const malformedFetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { success: true, data: { id: VALID_REGISTRATION_ID, deleted: false } },
          200,
        ),
      );
    const malformed = await handleWaitlistRegistrationDelete(VALID_REGISTRATION_ID, {
      fetch: malformedFetch,
      parse: parseBackendJson,
    });
    expect(malformed.status).toBe(502);
  });
});
