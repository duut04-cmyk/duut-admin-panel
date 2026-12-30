import { describe, expect, it } from "vitest";
import {
  DELETE as deleteRegistration,
  GET as getRegistration,
} from "../src/app/api/waitlist/[id]/route.ts";
import { POST as recoverConfirmationEmail } from "../src/app/api/waitlist/[id]/recover-confirmation-email/route.ts";
import { POST as retryConfirmationEmail } from "../src/app/api/waitlist/[id]/retry-confirmation-email/route.ts";
import { GET as getCampaign } from "../src/app/api/waitlist/campaigns/[id]/route.ts";
import { POST as startCampaign } from "../src/app/api/waitlist/campaigns/[id]/start/route.ts";
import { POST as retryFailed } from "../src/app/api/waitlist/campaigns/[id]/retry-failed/route.ts";
import { POST as createCampaign } from "../src/app/api/waitlist/campaigns/route.ts";
import { evaluateProtectedApiRequest } from "../src/lib/auth/apiRequestPolicy.ts";
import { CSRF_REJECTION_MESSAGE } from "../src/lib/auth/csrf.ts";

function headers(map: Record<string, string>) {
  return {
    get(name: string): string | null {
      const key = Object.keys(map).find((k) => k.toLowerCase() === name.toLowerCase());
      return key ? map[key] : null;
    },
  };
}

describe("admin-panel waitlist BFF route validation", () => {
  it("rejects malformed registration ids in the route before backend access", async () => {
    const response = await getRegistration(
      new Request("http://localhost/api/waitlist/bad-id"),
      { params: Promise.resolve({ id: "bad-id" }) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      error: "Invalid waitlist registration id.",
    });
  });

  it("rejects malformed registration ids on the delete route", async () => {
    const response = await deleteRegistration(
      new Request("http://localhost/api/waitlist/bad-id", { method: "DELETE" }),
      { params: Promise.resolve({ id: "bad-id" }) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      error: "Invalid waitlist registration id.",
    });
  });

  it("rejects malformed registration ids on the confirmation recovery route", async () => {
    const response = await recoverConfirmationEmail(
      new Request("http://localhost/api/waitlist/bad-id/recover-confirmation-email", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "bad-id" }) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      error: "Invalid waitlist registration id.",
    });
  });

  it("rejects malformed registration ids on the confirmation retry route", async () => {
    const response = await retryConfirmationEmail(
      new Request("http://localhost/api/waitlist/bad-id/retry-confirmation-email", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "bad-id" }) },
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      success: false,
      error: "Invalid waitlist registration id.",
    });
  });

  it("rejects malformed campaign ids for detail, start, and retry routes", async () => {
    const context = { params: Promise.resolve({ id: "bad-id" }) };
    const detail = await getCampaign(
      new Request("http://localhost/api/waitlist/campaigns/bad-id"),
      context,
    );
    expect(detail.status).toBe(400);
    expect(await detail.json()).toEqual({
      success: false,
      error: "Invalid campaign id.",
    });

    const start = await startCampaign(
      new Request("http://localhost/api/waitlist/campaigns/bad-id/start", {
        method: "POST",
      }),
      context,
    );
    expect(start.status).toBe(400);

    const retry = await retryFailed(
      new Request("http://localhost/api/waitlist/campaigns/bad-id/retry-failed", {
        method: "POST",
      }),
      context,
    );
    expect(retry.status).toBe(400);
  });

  it("rejects malformed campaign create bodies and invalid keys at the route", async () => {
    const invalidBody = await createCampaign(
      new Request("http://localhost/api/waitlist/campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{",
      }),
    );
    expect(invalidBody.status).toBe(400);
    expect(await invalidBody.json()).toEqual({
      success: false,
      error: "Invalid JSON request body.",
    });

    const invalidKey = await createCampaign(
      new Request("http://localhost/api/waitlist/campaigns", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": "bad key",
        },
        body: JSON.stringify({
          name: "Launch",
          subject: "Doot launches",
          body: "Hello",
        }),
      }),
    );
    expect(invalidKey.status).toBe(400);
    expect(await invalidKey.json()).toEqual({
      success: false,
      error: "Idempotency-Key contains invalid characters.",
    });
  });
});

describe("admin-panel waitlist CSRF and session policy", () => {
  it("rejects cross-origin waitlist mutations before session checks", () => {
    for (const [pathname, method] of [
      ["/api/waitlist/campaigns", "POST"],
      ["/api/waitlist/00000000-0000-4000-8000-000000000001", "DELETE"],
      [
        "/api/waitlist/00000000-0000-4000-8000-000000000001/retry-confirmation-email",
        "POST",
      ],
      [
        "/api/waitlist/00000000-0000-4000-8000-000000000001/recover-confirmation-email",
        "POST",
      ],
      ["/api/waitlist/campaigns/00000000-0000-4000-8000-000000000002/start", "POST"],
      [
        "/api/waitlist/campaigns/00000000-0000-4000-8000-000000000002/retry-failed",
        "POST",
      ],
    ] as const) {
      const decision = evaluateProtectedApiRequest({
        pathname,
        method,
        headers: headers({
          host: "localhost:3000",
          origin: "https://attacker.example",
        }),
        hasSession: true,
      });
      expect(decision).toEqual({
        action: "reject",
        status: 403,
        error: CSRF_REJECTION_MESSAGE,
      });
    }
  });

  it("requires a session for waitlist GET and same-origin POST routes", () => {
    expect(
      evaluateProtectedApiRequest({
        pathname: "/api/waitlist/worker-readiness",
        method: "GET",
        headers: headers({ host: "localhost:3000" }),
        hasSession: false,
      }),
    ).toEqual({
      action: "reject",
      status: 401,
      error: "Authentication required.",
    });

    expect(
      evaluateProtectedApiRequest({
        pathname: "/api/waitlist/stats",
        method: "GET",
        headers: headers({ host: "localhost:3000" }),
        hasSession: false,
      }),
    ).toEqual({
      action: "reject",
      status: 401,
      error: "Authentication required.",
    });

    expect(
      evaluateProtectedApiRequest({
        pathname: "/api/waitlist/campaigns",
        method: "POST",
        headers: headers({
          host: "localhost:3000",
          origin: "http://localhost:3000",
        }),
        hasSession: false,
      }),
    ).toEqual({
      action: "reject",
      status: 401,
      error: "Authentication required.",
    });

    expect(
      evaluateProtectedApiRequest({
        pathname: "/api/waitlist/00000000-0000-4000-8000-000000000001",
        method: "DELETE",
        headers: headers({
          host: "localhost:3000",
          origin: "http://localhost:3000",
        }),
        hasSession: false,
      }),
    ).toEqual({
      action: "reject",
      status: 401,
      error: "Authentication required.",
    });

    expect(
      evaluateProtectedApiRequest({
        pathname: "/api/waitlist/00000000-0000-4000-8000-000000000001",
        method: "DELETE",
        headers: headers({
          host: "localhost:3000",
          origin: "http://localhost:3000",
        }),
        hasSession: true,
      }),
    ).toEqual({ action: "next" });

    expect(
      evaluateProtectedApiRequest({
        pathname: "/api/waitlist/campaigns",
        method: "POST",
        headers: headers({
          host: "localhost:3000",
          origin: "http://localhost:3000",
        }),
        hasSession: true,
      }),
    ).toEqual({ action: "next" });
  });
});
