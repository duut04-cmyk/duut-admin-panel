import { describe, expect, it, vi } from "vitest";
import type { WaitlistPolicySnapshot } from "../src/data/waitlistTypes.ts";
import { parseBackendJson } from "../src/lib/backendClient.ts";
import { handleWaitlistPolicyGet } from "../src/lib/bff/waitlistHandlers.ts";
import {
  getStaticWaitlistPolicySnapshot,
  loadWaitlistPolicySnapshot,
} from "../src/waitlist/waitlistPolicy.ts";
import { fetchWaitlistPolicy } from "../src/waitlist/api.ts";

const canonicalPolicy: WaitlistPolicySnapshot = {
  timeZone: "Asia/Kolkata",
  launchAt: "2027-01-12T18:30:00.000Z",
  registrationCutoffAt: "2027-01-12T18:29:59.000Z",
  promotionStartsAt: "2027-01-12T18:30:00.000Z",
  promotionEndsAt: "2027-04-12T18:30:00.000Z",
  promotionFeePercent: 5,
  regularPlatformFeeDefaultPercent: 10,
  gstPercent: 18,
  display: {
    launchDate: "January 13, 2027",
    launchDateTimeIst: "January 13, 2027, 00:00:00 IST",
    cutoffDateTimeIst: "January 12, 2027, 23:59:59 IST",
    promotionPeriodIst: "January 13, 2027 through April 12, 2027 inclusive IST",
  },
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("admin-panel backend policy integration", () => {
  it("forwards policy GET to the backend public policy path and validates data", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: true, data: canonicalPolicy }));
    const deps = { fetch, parse: parseBackendJson };

    const response = await handleWaitlistPolicyGet(deps);

    expect(fetch).toHaveBeenCalledWith("/api/v1/waitlist/policy");
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      success: true,
      data: canonicalPolicy,
    });
  });

  it("returns a safe 502 for malformed policy payload and 503 for backend failure", async () => {
    const malformedFetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: true, data: { launchAt: "bad" } }));
    const malformed = await handleWaitlistPolicyGet({
      fetch: malformedFetch,
      parse: parseBackendJson,
    });
    expect(malformed.status).toBe(502);

    const unavailable = await handleWaitlistPolicyGet({
      fetch: vi.fn().mockRejectedValue(new Error("network unavailable")),
      parse: parseBackendJson,
    });
    expect(unavailable.status).toBe(503);
  });

  it("uses static copy fallback when policy fetch fails", async () => {
    const result = await loadWaitlistPolicySnapshot(async () => ({
      success: false,
      error: "Service unavailable",
    }));
    expect(result).toEqual({
      policy: getStaticWaitlistPolicySnapshot(),
      source: "fallback",
    });
    expect(getStaticWaitlistPolicySnapshot()).toEqual(canonicalPolicy);
  });

  it("uses validated backend policy when retrieval succeeds", async () => {
    const result = await loadWaitlistPolicySnapshot(async () => ({
      success: true,
      data: canonicalPolicy,
      status: 200,
    }));
    expect(result).toEqual({ policy: canonicalPolicy, source: "backend" });
  });

  it("client calls same-origin policy BFF path", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: true, data: canonicalPolicy }));
    vi.stubGlobal("fetch", fetchMock);
    const result = await fetchWaitlistPolicy();
    expect(result).toEqual({ success: true, data: canonicalPolicy, status: 200 });
    expect(fetchMock).toHaveBeenCalledWith("/api/waitlist/policy", {
      cache: "no-store",
    });
    vi.unstubAllGlobals();
  });
});
