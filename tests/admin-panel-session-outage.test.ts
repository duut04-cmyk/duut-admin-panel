import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  classifyAdminSessionFailure,
  isForbiddenFailure,
  isServiceUnavailableFailure,
  isSessionRejectedFailure,
} from "../src/lib/auth/adminSessionState.ts";
import { parseBackendJson } from "../src/lib/backendClient.ts";
import { handleAdminMeGet } from "../src/lib/bff/adminSessionHandlers.ts";
import AdminServiceUnavailable from "../src/components/AdminServiceUnavailable.tsx";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from "../src/lib/auth/constants.ts";

function jsonResponse(body: unknown, status: number): Response {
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

describe("admin-panel session failure classification", () => {
  it("classifies backend unavailable, timeout, network, invalid response, expired, unauthorized and forbidden distinctly", () => {
    expect(classifyAdminSessionFailure({ status: 503 })).toMatchObject({
      kind: "backend-unavailable",
      retryable: true,
    });
    expect(classifyAdminSessionFailure({ status: 504 })).toMatchObject({
      kind: "timeout",
      retryable: true,
    });
    expect(
      classifyAdminSessionFailure({ status: null, errorName: "AbortError" }),
    ).toMatchObject({ kind: "timeout", retryable: true });
    expect(
      classifyAdminSessionFailure({ status: null, errorName: "TypeError" }),
    ).toMatchObject({ kind: "network-error", retryable: true });
    expect(classifyAdminSessionFailure({ status: 502 })).toMatchObject({
      kind: "invalid-response",
      retryable: true,
    });
    expect(classifyAdminSessionFailure({ status: 500 })).toMatchObject({
      kind: "service-error",
      retryable: true,
    });
    expect(
      classifyAdminSessionFailure({ status: 401, errorCode: "TOKEN_EXPIRED" }),
    ).toMatchObject({ kind: "session-expired", retryable: false });
    expect(classifyAdminSessionFailure({ status: 401 })).toMatchObject({
      kind: "unauthenticated",
      retryable: false,
    });
    expect(classifyAdminSessionFailure({ status: 403 })).toMatchObject({
      kind: "forbidden",
      retryable: false,
    });

    const expired = classifyAdminSessionFailure({
      status: 401,
      errorCode: "TOKEN_EXPIRED",
    });
    const unavailable = classifyAdminSessionFailure({ status: 503 });
    const forbidden = classifyAdminSessionFailure({ status: 403 });
    expect(isSessionRejectedFailure(expired)).toBe(true);
    expect(isSessionRejectedFailure(unavailable)).toBe(false);
    expect(isForbiddenFailure(forbidden)).toBe(true);
    expect(isServiceUnavailableFailure(unavailable)).toBe(true);
    expect(isServiceUnavailableFailure(expired)).toBe(false);
  });
});

describe("admin-panel /api/auth/me outage behavior", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns safe 503 without clearing session cookies on backend connection failure", async () => {
    const response = await handleAdminMeGet({
      fetch: vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED secret")),
      parse: parseBackendJson,
    });
    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({
      success: false,
      error: "Backend service is temporarily unavailable. Please try again.",
    });
    expect(JSON.stringify(body)).not.toContain("secret");
    const cookies = setCookieHeader(response);
    expect(cookies).not.toContain("Max-Age=0");
  });

  it("returns safe 504 without clearing session cookies on backend timeout abort", async () => {
    const abortError = new Error("aborted");
    abortError.name = "AbortError";
    const response = await handleAdminMeGet({
      fetch: vi.fn().mockRejectedValue(abortError),
      parse: parseBackendJson,
    });
    expect(response.status).toBe(504);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      success: false,
      error: "Backend service timed out. Please try again.",
    });
    expect(setCookieHeader(response)).not.toContain("Max-Age=0");
  });

  it("returns safe 502 without clearing session cookies on invalid backend payload", async () => {
    const response = await handleAdminMeGet({
      fetch: vi
        .fn()
        .mockResolvedValue(new Response("<html>bad</html>", { status: 200 })),
      parse: parseBackendJson,
    });
    expect(response.status).toBe(502);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      success: false,
      error: "Backend returned an invalid response. Please try again.",
    });
    expect(setCookieHeader(response)).not.toContain("Max-Age=0");
  });

  it("clears cookies only for explicit 401 invalid-session code and keeps no-store", async () => {
    const response = await handleAdminMeGet({
      fetch: vi.fn().mockResolvedValue(
        jsonResponse(
          {
            success: false,
            error: { code: "TOKEN_EXPIRED", message: "Expired" },
          },
          401,
        ),
      ),
      parse: parseBackendJson,
    });
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    const cookies = setCookieHeader(response);
    expect(cookies).toContain(ACCESS_TOKEN_COOKIE);
    expect(cookies).toContain(REFRESH_TOKEN_COOKIE);
    expect(cookies).toContain("Max-Age=0");
  });

  it("preserves 403 forbidden without clearing cookies", async () => {
    const response = await handleAdminMeGet({
      fetch: vi
        .fn()
        .mockResolvedValue(
          jsonResponse(
            { success: false, error: { code: "FORBIDDEN", message: "No access" } },
            403,
          ),
        ),
      parse: parseBackendJson,
    });
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(setCookieHeader(response)).not.toContain("Max-Age=0");
  });
});

describe("admin-panel outage shell content", () => {
  it.each([
    ["backend-unavailable", "Admin service is temporarily unavailable"],
    ["timeout", "Admin service is taking too long to respond"],
    ["network-error", "Unable to reach the admin service"],
    ["invalid-response", "Unexpected response from the admin service"],
    ["service-error", "Admin service error"],
  ] as const)(
    "renders a clear retryable state for %s without false success",
    (kind, heading) => {
      const failure = classifyAdminSessionFailure(
        kind === "backend-unavailable"
          ? { status: 503 }
          : kind === "timeout"
            ? { status: 504 }
            : kind === "invalid-response"
              ? { status: 502 }
              : kind === "service-error"
                ? { status: 500 }
                : { status: null, errorName: "TypeError" },
      );
      const html = renderToStaticMarkup(
        createElement(AdminServiceUnavailable, {
          failure,
          onRetry: () => undefined,
        }),
      );
      expect(html).toContain(heading);
      expect(html).toContain("data-session-unavailable");
      expect(html).toContain(`data-failure-kind="${kind}"`);
      expect(html).toContain("Retry");
      expect(html).toContain("preserved");
      expect(html).not.toContain("success");
    },
  );
});
