import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createWaitlistCampaign,
  deleteWaitlistRegistration,
  fetchWaitlistCampaignDetail,
  fetchWaitlistCampaigns,
  fetchWaitlistRegistration,
  fetchWaitlistRegistrations,
  fetchUnmatchedWaitlistWebhookEvents,
  fetchWaitlistStats,
  fetchWaitlistWorkerReadiness,
  retryFailedWaitlistCampaignRecipients,
  retryFailedWaitlistConfirmationEmail,
  startWaitlistCampaign,
} from "../src/waitlist/api.ts";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("admin-panel waitlist API client", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches registrations with allowlisted query params", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        success: true,
        data: { items: [], page: 1, limit: 10, total: 0, totalPages: 1 },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchWaitlistRegistrations({
      page: 1,
      limit: 10,
      search: "  Alice  ",
      status: "REGISTERED",
      eligibilityStatus: "ELIGIBLE",
      confirmationEmailStatus: "SENT",
      from: "2026-12-01T00:00:00.000Z",
      to: "2027-01-12T18:29:59.000Z",
    });

    expect(result.success).toBe(true);
    const call = fetchMock.mock.calls[0]!;
    const url = new URL(String(call[0]), "http://localhost");
    expect(url.pathname).toBe("/api/waitlist");
    expect(Object.fromEntries(url.searchParams.entries())).toEqual({
      page: "1",
      limit: "10",
      search: "Alice",
      status: "REGISTERED",
      eligibilityStatus: "ELIGIBLE",
      confirmationEmailStatus: "SENT",
      from: "2026-12-01T00:00:00.000Z",
      to: "2027-01-12T18:29:59.000Z",
    });
    expect(call[1]).toEqual({ cache: "no-store" });
  });

  it("uses same-origin waitlist BFF paths for stats and detail", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => jsonResponse({ success: true, data: {} }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchWaitlistStats();
    expect(fetchMock).toHaveBeenLastCalledWith("/api/waitlist/stats", {
      cache: "no-store",
    });

    await fetchWaitlistRegistration("reg-1");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/waitlist/reg-1", {
      cache: "no-store",
    });
  });

  it("creates campaigns with an idempotency header and only allowlisted fields", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        jsonResponse({ success: true, data: { id: "campaign-1" } }, 201),
      );
    vi.stubGlobal("fetch", fetchMock);

    const result = await createWaitlistCampaign(
      {
        name: "Launch",
        subject: "Doot launches",
        body: "Hello",
      },
      "campaign-key-1",
    );

    expect(result).toEqual({
      success: true,
      data: { id: "campaign-1" },
      status: 201,
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/waitlist/campaigns", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": "campaign-key-1",
      },
      body: JSON.stringify({
        name: "Launch",
        subject: "Doot launches",
        body: "Hello",
      }),
      cache: "no-store",
    });
  });

  it("omits the idempotency header when no key is provided", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: true, data: {} }, 201));
    vi.stubGlobal("fetch", fetchMock);

    await createWaitlistCampaign({
      name: "Launch",
      subject: "Doot launches",
      body: "Hello",
    });
    const init = fetchMock.mock.calls[0]?.[1] as {
      headers: Record<string, string>;
    };
    expect(init.headers["Idempotency-Key"]).toBeUndefined();
  });

  it("fetches campaigns and campaign detail with pagination only", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => jsonResponse({ success: true, data: {} }));
    vi.stubGlobal("fetch", fetchMock);

    await fetchWaitlistCampaigns({ page: 2, limit: 10 });
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/waitlist/campaigns?page=2&limit=10",
      { cache: "no-store" },
    );

    await fetchWaitlistCampaignDetail("campaign-1", { page: 3, limit: 10 });
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/waitlist/campaigns/campaign-1?page=3&limit=10",
      { cache: "no-store" },
    );
  });

  it("posts confirmation-email retry mutations to the same-origin BFF path", async () => {
    const data = {
      id: "reg-1",
      confirmationEmailStatus: "PENDING",
      confirmationEmailAttempts: 0,
      confirmationEmailNextAttemptAt: "2027-01-10T12:00:00.000Z",
      requeuedCount: 1,
    };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ success: true, data }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await retryFailedWaitlistConfirmationEmail("reg-1");

    expect(result).toEqual({ success: true, data, status: 200 });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/waitlist/reg-1/retry-confirmation-email",
      { method: "POST", cache: "no-store" },
    );
  });

  it("preserves legitimate retry statuses and nullable nextAttemptAt from the BFF", async () => {
    const responses = [
      {
        id: "reg-1",
        confirmationEmailStatus: "SENDING",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        requeuedCount: 1,
      },
      {
        id: "reg-1",
        confirmationEmailStatus: "SENT",
        confirmationEmailAttempts: 1,
        confirmationEmailNextAttemptAt: null,
        requeuedCount: 1,
      },
      {
        id: "reg-1",
        confirmationEmailStatus: "PENDING",
        confirmationEmailAttempts: 0,
        confirmationEmailNextAttemptAt: null,
        requeuedCount: 1,
      },
    ];
    for (const data of responses) {
      const fetchMock = vi
        .fn()
        .mockResolvedValue(jsonResponse({ success: true, data }));
      vi.stubGlobal("fetch", fetchMock);

      const result = await retryFailedWaitlistConfirmationEmail("reg-1");

      expect(result).toEqual({ success: true, data, status: 200 });
    }
  });

  it("posts start and retry-failed mutations to same-origin BFF paths", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => jsonResponse({ success: true, data: {} }));
    vi.stubGlobal("fetch", fetchMock);

    await startWaitlistCampaign("campaign-1");
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/waitlist/campaigns/campaign-1/start",
      { method: "POST", cache: "no-store" },
    );

    await retryFailedWaitlistCampaignRecipients("campaign-1");
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/waitlist/campaigns/campaign-1/retry-failed",
      { method: "POST", cache: "no-store" },
    );
  });

  it("propagates 4xx status and message and hides raw 5xx errors", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          success: false,
          error: "Idempotency key was reused with a different request payload.",
        },
        409,
      ),
    );
    const conflict = await createWaitlistCampaign(
      { name: "Launch", subject: "Doot launches", body: "Hello" },
      "key-1",
    );
    expect(conflict).toEqual({
      success: false,
      error: "Idempotency key was reused with a different request payload.",
      status: 409,
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: false, error: "Campaign not found." }, 404),
    );
    const notFound = await fetchWaitlistCampaignDetail("campaign-1", {
      page: 1,
      limit: 10,
    });
    expect(notFound).toEqual({
      success: false,
      error: "Campaign not found.",
      status: 404,
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { success: false, error: "Raw provider error: token=secret stack trace" },
        500,
      ),
    );
    const serverError = await startWaitlistCampaign("campaign-1");
    expect(serverError).toEqual({
      success: false,
      error: "Service is temporarily unavailable. Please try again.",
      status: 500,
    });
    expect(serverError.error).not.toContain("raw provider");
  });

  it("handles invalid responses and network failures safely", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    fetchMock.mockResolvedValueOnce(new Response("not-json", { status: 502 }));
    const invalid = await fetchWaitlistStats();
    expect(invalid).toEqual({
      success: false,
      error: "Server returned an invalid response.",
      status: 502,
    });

    fetchMock.mockRejectedValueOnce(new Error("network down"));
    const network = await fetchWaitlistRegistrations({ page: 1, limit: 10 });
    expect(network).toEqual({
      success: false,
      error: "Network request failed. Check your connection and try again.",
      status: 0,
    });
  });
  it("deletes a registration through the same-origin BFF route", async () => {
    const data = { id: "reg-1", deleted: true as const };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ success: true, data }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await deleteWaitlistRegistration("reg-1");

    expect(result).toEqual({ success: true, data, status: 200 });
    expect(fetchMock).toHaveBeenCalledWith("/api/waitlist/reg-1", {
      method: "DELETE",
      cache: "no-store",
    });
  });
  it("fetches unmatched webhook events through the same-origin BFF route", async () => {
    const data = {
      items: [
        {
          id: "00000000-0000-4000-8000-000000000123",
          eventType: "email.delivered",
          providerEmailId: "provider_email_safe",
          occurredAt: "2027-01-10T12:00:00.000Z",
          receivedAt: "2027-01-10T12:00:01.000Z",
        },
      ],
      page: 1,
      limit: 10,
      total: 1,
      totalPages: 1,
    };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ success: true, data }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchUnmatchedWaitlistWebhookEvents({ page: 1, limit: 10 });

    expect(result).toEqual({ success: true, data, status: 200 });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/waitlist/webhook-events/unmatched?page=1&limit=10",
      { cache: "no-store" },
    );
  });
  it("fetches worker readiness through the same-origin BFF route", async () => {
    const data = {
      status: "ready",
      checkedAt: "2027-01-10T12:00:00.000Z",
      launchMode: false,
      http: { live: true },
      database: { reachable: true, authSchemaReady: true, waitlistSchemaReady: true },
      directEmailDelivery: { mode: "direct", provider: "resend" },
      workers: { campaign: {} },
      queues: { confirmationEmail: {}, campaignRecipients: {} },
      blockingReasons: [],
      warnings: ["campaign_worker_disabled_optional"],
    };
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ success: true, data }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await fetchWaitlistWorkerReadiness();

    expect(result).toEqual({ success: true, data, status: 200 });
    expect(fetchMock).toHaveBeenCalledWith("/api/waitlist/worker-readiness", {
      cache: "no-store",
    });
  });
});
