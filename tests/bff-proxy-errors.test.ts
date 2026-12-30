import { describe, expect, it, vi } from "vitest";
import { parseBackendJson } from "../src/lib/backendClient.ts";
import {
  fetchBackendJson,
  proxyBackendJsonGet,
} from "../src/lib/bff/proxyBackendJson.ts";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from "../src/lib/auth/constants.ts";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setCookieHeader(response: Response): string {
  if (typeof response.headers.getSetCookie === "function") {
    return response.headers.getSetCookie().join(", ");
  }
  return response.headers.get("set-cookie") ?? "";
}

describe("admin-panel BFF upstream error hardening", () => {
  it("returns a safe JSON 503 when backend fetch rejects", async () => {
    const fetch = vi
      .fn()
      .mockRejectedValue(
        new Error("connect ECONNREFUSED https://internal.backend token=secret"),
      );
    const response = await proxyBackendJsonGet("/api/v1/admin/waitlist", "Fallback.", {
      fetch,
      parse: parseBackendJson,
    });

    expect(response.status).toBe(503);
    const body = await response.json();
    expect(body).toEqual({
      success: false,
      error: "Backend service is temporarily unavailable. Please try again.",
    });
    expect(JSON.stringify(body)).not.toContain("ECONNREFUSED");
    expect(JSON.stringify(body)).not.toContain("internal.backend");
    expect(JSON.stringify(body)).not.toContain("token=secret");
  });

  it("returns a safe JSON 502 for malformed upstream JSON", async () => {
    const fetch = vi.fn().mockResolvedValue(
      new Response("<html>stack trace</html>", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const response = await proxyBackendJsonGet("/api/v1/admin/waitlist", "Fallback.", {
      fetch,
      parse: parseBackendJson,
    });

    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({
      success: false,
      error: "Backend returned an invalid response. Please try again.",
    });
  });

  it.each([{}, { data: [] }, null, [], { success: "yes" }])(
    "returns a safe JSON 502 for unexpected upstream envelope %j",
    async (body) => {
      const fetch = vi.fn().mockResolvedValue(jsonResponse(body, 200));
      const response = await proxyBackendJsonGet(
        "/api/v1/admin/waitlist",
        "Fallback.",
        {
          fetch,
          parse: parseBackendJson,
        },
      );
      expect(response.status).toBe(502);
      expect(await response.json()).toEqual({
        success: false,
        error: "Backend returned an invalid response. Please try again.",
      });
    },
  );

  it("preserves valid upstream error status and safe message", async () => {
    const fetch = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "You do not have permission." },
        },
        403,
      ),
    );
    const response = await proxyBackendJsonGet("/api/v1/admin/waitlist", "Fallback.", {
      fetch,
      parse: parseBackendJson,
    });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      success: false,
      error: "You do not have permission.",
    });
  });

  it("preserves successful response shape", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(jsonResponse({ success: true, data: { items: [1] } }, 200));
    const response = await proxyBackendJsonGet("/api/v1/admin/waitlist", "Fallback.", {
      fetch,
      parse: parseBackendJson,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: { items: [1] } });
  });

  it("preserves one refresh retry, rotated cookies, body, and custom headers", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { success: false, error: { code: "TOKEN_EXPIRED", message: "Expired" } },
          401,
        ),
      )
      .mockResolvedValueOnce(jsonResponse({ success: true, data: { id: "c1" } }, 201));
    const refreshSession = vi.fn(async () => ({
      status: "refreshed" as const,
      tokens: {
        accessToken: "fresh-access",
        refreshToken: "fresh-refresh",
        expiresIn: 900,
      },
    }));

    const result = await fetchBackendJson<{ id: string }>(
      "/api/v1/admin/waitlist/campaigns",
      {
        method: "POST",
        headers: { "Idempotency-Key": "key-1" },
        body: JSON.stringify({ name: "Launch" }),
      },
      { fetch, parse: parseBackendJson, refreshSession },
    );

    expect(result.response.status).toBe(201);
    expect(result.refreshed?.accessToken).toBe("fresh-access");
    expect(refreshSession).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[1]?.[1]).toMatchObject({
      method: "POST",
      body: JSON.stringify({ name: "Launch" }),
      headers: { "Idempotency-Key": "key-1" },
      accessToken: "fresh-access",
    });
  });

  it("preserves rotated cookies and returns 502/503 if the refresh retry fails", async () => {
    for (const [retryResponse, expectedStatus] of [
      [new Response("bad-json", { status: 201 }), 502],
      [new Error("network down"), 503],
    ] as const) {
      const fetch = vi
        .fn()
        .mockResolvedValueOnce(
          jsonResponse(
            { success: false, error: { code: "TOKEN_EXPIRED", message: "Expired" } },
            401,
          ),
        )
        .mockRejectedValueOnce(
          retryResponse instanceof Error ? retryResponse : new Error("x"),
        );
      if (!(retryResponse instanceof Error)) {
        fetch.mockReset();
        fetch
          .mockResolvedValueOnce(
            jsonResponse(
              { success: false, error: { code: "TOKEN_EXPIRED", message: "Expired" } },
              401,
            ),
          )
          .mockResolvedValueOnce(retryResponse);
      }
      const refreshSession = vi.fn(async () => ({
        status: "refreshed" as const,
        tokens: {
          accessToken: "fresh-access",
          refreshToken: "fresh-refresh",
          expiresIn: 900,
        },
      }));
      const response = await proxyBackendJsonGet(
        "/api/v1/admin/waitlist",
        "Fallback.",
        { fetch, parse: parseBackendJson, refreshSession },
      );
      expect(response.status).toBe(expectedStatus);
      const body = await response.json();
      expect(body.success).toBe(false);
      expect(JSON.stringify(body)).not.toContain("network down");
      const cookies = setCookieHeader(response);
      expect(cookies).toContain(`${ACCESS_TOKEN_COOKIE}=fresh-access`);
      expect(cookies).toContain(`${REFRESH_TOKEN_COOKIE}=fresh-refresh`);
    }
  });

  it("preserves unavailable refresh 503 messaging without clearing cookies", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        jsonResponse(
          { success: false, error: { code: "TOKEN_EXPIRED", message: "Expired" } },
          401,
        ),
      );
    const refreshSession = vi.fn(async () => ({ status: "unavailable" as const }));
    const response = await proxyBackendJsonGet("/api/v1/admin/waitlist", "Fallback.", {
      fetch,
      parse: parseBackendJson,
      refreshSession,
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      success: false,
      error: "Unable to verify admin session right now. Please try again.",
    });
    expect(setCookieHeader(response)).not.toContain("Max-Age=0");
  });
});
