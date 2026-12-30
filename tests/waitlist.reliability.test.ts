import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  WaitlistConfirmationEmailDisplayState,
  WaitlistReadinessSnapshot,
  WaitlistRegistrationDetail,
} from "../src/data/waitlistTypes.ts";
import { parseBackendJson } from "../src/lib/backendClient.ts";
import { handleWaitlistWorkerReadinessGet } from "../src/lib/bff/waitlistHandlers.ts";
import { validateWaitlistWorkerReadinessPayload } from "../src/lib/bff/waitlistResponseValidation.ts";
import WaitlistRegistrationDetailCard from "../src/waitlist/components/WaitlistRegistrationDetailCard.tsx";
import WaitlistWorkerReadinessPanel from "../src/waitlist/components/WaitlistWorkerReadinessPanel.tsx";
import { loadWaitlistWorkerReadiness } from "../src/waitlist/waitlistLoad.ts";
import {
  canRetryWaitlistConfirmationEmail,
  confirmationEmailDisplayStateDescription,
  confirmationEmailDisplayStateLabel,
  confirmationEmailDisplayStateVariant,
  confirmationEmailFailureClassificationLabel,
} from "../src/waitlist/waitlistStatus.ts";

const TIMESTAMP = "2027-01-10T12:00:00.000Z";

function readinessSnapshot(
  overrides: Partial<WaitlistReadinessSnapshot> = {},
): WaitlistReadinessSnapshot {
  const disabledWorker = {
    requestedEnabled: false,
    configured: true,
    enabled: false,
    started: false,
    ready: false,
    healthy: false,
    state: "disabled" as const,
    reason: "disabled" as const,
    lastCycleAt: null,
    lastSuccessfulCycleAt: null,
    lastFailedCycleAt: null,
    lastCycleStatus: "never" as const,
    maxAttempts: 5,
  };
  return {
    status: "ready",
    checkedAt: TIMESTAMP,
    launchMode: false,
    http: { live: true },
    database: { reachable: true, authSchemaReady: true, waitlistSchemaReady: true },
    directEmailDelivery: { mode: "direct", provider: "resend" },
    workers: { campaign: disabledWorker },
    queues: {
      confirmationEmail: {
        pendingCount: 2,
        oldestPendingAt: TIMESTAMP,
        oldestPendingAgeSeconds: 60,
        failedCount: 1,
        staleSendingCount: 0,
        retryingCount: 0,
        reconciliationRequiredCount: 0,
        approachingIdempotencyDeadlineCount: 0,
        expiredIdempotencyWindowCount: 0,
        eligibleCount: 0,
        ineligibleOrExpiredCount: 0,
        scheduledNotDueCount: 0,
        blockedByRolloutCount: 0,
        blockedByWorkerCount: 0,
        claimableCount: 0,
        providerAcceptedCount: 0,
        deliveredCount: 0,
        deliveryDelayedCount: 0,
        deliveryProblemCount: 0,
        unmatchedDeliveryEventCount: 0,
      },
      campaignRecipients: {
        pendingCount: 0,
        oldestPendingAt: null,
        oldestPendingAgeSeconds: null,
        failedCount: 0,
        staleSendingCount: 0,
      },
    },
    blockingReasons: [],
    warnings: ["campaign_worker_disabled_optional"],
    ...overrides,
  };
}

function detailForState(
  displayState: WaitlistConfirmationEmailDisplayState,
): WaitlistRegistrationDetail {
  const failed =
    displayState === "FAILED" ||
    displayState === "ACTION_REQUIRED" ||
    displayState === "RECONCILIATION_REQUIRED";
  return {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Waitlist User",
    email: "waitlist-user@example.com",
    source: "WAITLIST_PAGE",
    registeredAt: TIMESTAMP,
    status: "REGISTERED",
    eligibilityStatus: "ELIGIBLE",
    promotionStartsAt: "2027-01-12T18:30:00.000Z",
    promotionEndsAt: "2027-04-12T18:30:00.000Z",
    promotionPolicyStatus: "CURRENT_POLICY",
    confirmationEmailStatus:
      displayState === "SENT"
        ? "SENT"
        : displayState === "FAILED" ||
            displayState === "ACTION_REQUIRED" ||
            displayState === "RECONCILIATION_REQUIRED"
          ? "FAILED"
          : displayState === "SENDING" ||
              displayState === "PROCESSING" ||
              displayState === "RETRYING"
            ? "PENDING"
            : "PENDING",
    confirmationEmailDisplayState: displayState,
    confirmationEmailAutoRolloutEligible: false,
    confirmationEmailFailureClassification: failed
      ? displayState === "RECONCILIATION_REQUIRED"
        ? "AMBIGUOUS"
        : "PERMANENT"
      : null,
    confirmationEmailAttempts:
      displayState === "PENDING" ? 0 : displayState === "SENT" ? 1 : 2,
    confirmationEmailMaxAttempts: 5,
    confirmationEmailLastAttemptAt:
      failed || displayState === "SENDING" ? TIMESTAMP : null,
    confirmationEmailNextAttemptAt: displayState === "RETRYING" ? TIMESTAMP : null,
    confirmationEmailSentAt: displayState === "SENT" ? TIMESTAMP : null,
    confirmationEmailProviderMessageId:
      displayState === "SENT" || displayState === "RECONCILIATION_REQUIRED"
        ? "provider-message-safe-123"
        : null,
    confirmationEmailErrorCode: failed
      ? displayState === "RECONCILIATION_REQUIRED"
        ? "EMAIL_DELIVERY_TIMEOUT_AMBIGUOUS"
        : "EMAIL_DELIVERY_PERMANENT"
      : null,
    confirmationEmailErrorMessage: failed
      ? displayState === "RECONCILIATION_REQUIRED"
        ? "Timed out; reconciliation required before any resend."
        : displayState === "ACTION_REQUIRED"
          ? "Manual owner review required."
          : "Permanent provider rejection."
      : null,
    confirmationEmailFirstSubmittedAt: null,
    confirmationEmailPayloadFingerprint: null,
    confirmationEmailDeliveryStatus: "UNKNOWN",
    confirmationEmailLastDeliveryEventAt: null,
    confirmationEmailDeliveredAt: null,
    confirmationEmailCanRetry: displayState === "FAILED",
    confirmationEmailRetryBlockedReason: null,
    confirmationEmailCanRecover: false,
    confirmationEmailRecoveryBlockedReason: null,
    reconciliationEvents: [],
    confirmationDeliveryEvents: [],
  };
}

describe("waitlist worker readiness validator and BFF handler", () => {
  it("validates a complete readiness payload and rejects malformed variants", () => {
    const snapshot = readinessSnapshot();
    expect(validateWaitlistWorkerReadinessPayload(snapshot)).toEqual(snapshot);

    expect(() =>
      validateWaitlistWorkerReadinessPayload({ ...snapshot, status: "unknown" }),
    ).toThrow();
    expect(() =>
      validateWaitlistWorkerReadinessPayload({
        ...snapshot,
        workers: {
          campaign: { ...snapshot.workers.campaign, state: "weird" },
        },
      }),
    ).toThrow();
    expect(() =>
      validateWaitlistWorkerReadinessPayload({
        ...snapshot,
        directEmailDelivery: { mode: "direct", provider: "other" },
      }),
    ).toThrow();
    expect(() =>
      validateWaitlistWorkerReadinessPayload({
        ...snapshot,
        queues: {
          ...snapshot.queues,
          confirmationEmail: { ...snapshot.queues.confirmationEmail, pendingCount: -1 },
        },
      }),
    ).toThrow();
  });

  it("forwards worker readiness through the protected admin BFF contract path", async () => {
    const snapshot = readinessSnapshot();
    const fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: snapshot }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const response = await handleWaitlistWorkerReadinessGet({
      fetch,
      parse: parseBackendJson,
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ success: true, data: snapshot });
    expect(fetch).toHaveBeenCalledWith("/api/v1/admin/waitlist/worker-readiness");
  });
});

it("loads worker readiness safely and maps errors", async () => {
  const snapshot = readinessSnapshot();
  await expect(
    loadWaitlistWorkerReadiness(async () => ({
      success: true,
      data: snapshot,
      status: 200,
    })),
  ).resolves.toEqual({ data: snapshot, error: null, status: 200 });
  await expect(
    loadWaitlistWorkerReadiness(async () => ({
      success: false,
      error: "Failed to load worker readiness.",
      status: 503,
    })),
  ).resolves.toEqual({
    data: null,
    error: "Failed to load worker readiness.",
    status: 503,
  });
});

describe("admin worker readiness presentation", () => {
  it("renders direct confirmation delivery and the optional campaign worker independently", () => {
    const html = renderToStaticMarkup(
      createElement(WaitlistWorkerReadinessPanel, { readiness: readinessSnapshot() }),
    );
    expect(html).toContain("Email delivery readiness");
    expect(html).toContain("Direct confirmation delivery");
    expect(html).toContain("Synchronous API delivery");
    expect(html).toContain("Resend");
    expect(html).toContain("Confirmation worker required");
    expect(html).toContain("No");
    expect(html).toContain("Campaign worker");
    expect(html).toContain("Ready");
    expect(html).toContain("Disabled");
    expect(html).toContain("campaign_worker_disabled_optional");
    expect(html).toContain("No background worker runs");
    expect(html).not.toContain("Confirmation email worker");
    expect(html).not.toContain("confirmation_worker_disabled");
    expect(html).not.toContain("claimToken");
    expect(html).not.toContain("@example.com");
  });

  it("renders unmatched webhook events count and list when provided", () => {
    const snapshot = readinessSnapshot();
    const html = renderToStaticMarkup(
      createElement(WaitlistWorkerReadinessPanel, {
        readiness: snapshot,
        unmatchedWebhookEvents: {
          items: [
            {
              id: "00000000-0000-4000-8000-000000000123",
              eventType: "email.delivered",
              providerEmailId: "provider_unmatched_safe",
              occurredAt: TIMESTAMP,
              receivedAt: TIMESTAMP,
            },
          ],
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      }),
    );
    expect(html).toContain("Unmatched webhook events");
    expect(html).toContain("email.delivered");
    expect(html).toContain("provider_unmatched_safe");
  });

  it("renders degraded readiness when the requested campaign worker is unhealthy", () => {
    const base = readinessSnapshot();
    const snapshot = readinessSnapshot({
      status: "degraded",
      workers: {
        campaign: {
          ...base.workers.campaign,
          requestedEnabled: true,
          enabled: true,
          started: true,
          ready: false,
          healthy: false,
          state: "unhealthy",
          reason: "failed",
          lastCycleStatus: "failed",
        },
      },
      blockingReasons: ["campaign_worker_unhealthy"],
      warnings: [],
    });
    const html = renderToStaticMarkup(
      createElement(WaitlistWorkerReadinessPanel, { readiness: snapshot }),
    );
    expect(html).toContain("Degraded");
    expect(html).toContain("campaign_worker_unhealthy");
    expect(html).toContain("Direct confirmation delivery");
    expect(html).toContain("Campaign worker");
    expect(html).toContain("Unhealthy");
  });
});

describe("admin detailed confirmation email status visibility", () => {
  it.each([
    ["PENDING", "Pending", "No provider submission has been recorded yet."],
    ["PROCESSING", "Processing", "Delivery claim reserved"],
    ["SENDING", "Sending", "Provider submission is in progress"],
    ["RETRYING", "Retrying", "direct delivery does not schedule automatic retries"],
    ["SENT", "Sent (accepted by provider)", "Inbox delivery is not confirmed."],
    ["FAILED", "Failed", "Terminal delivery failure."],
    [
      "ACTION_REQUIRED",
      "Action required",
      "Manual owner review is required; automatic and ordinary retry are blocked.",
    ],
    [
      "RECONCILIATION_REQUIRED",
      "Reconciliation required",
      "Do not resend without reconciliation.",
    ],
  ] as const)(
    "renders the %s display state accurately",
    (state, label, description) => {
      const html = renderToStaticMarkup(
        createElement(WaitlistRegistrationDetailCard, {
          registration: detailForState(state),
          onRetryConfirmationEmail: () => undefined,
        }),
      );
      expect(html).toContain(label);
      expect(html).toContain(description);
      expect(html).toContain("Next retry");
      expect(html).toContain("Provider message ID");
      expect(html).toContain("Failure classification");
      expect(html).toContain("/ 5 maximum");
      expect(html).not.toContain("claimToken");

      if (state === "SENT") {
        expect(html).toContain("provider-message-safe-123");
        expect(html).not.toContain("Retry confirmation email");
      } else if (state === "RETRYING") {
        expect(html).toContain("Jan 10, 2027");
        expect(html).not.toContain("Retry confirmation email");
      } else if (state === "FAILED") {
        expect(html).toContain("Permanent");
        expect(html).toContain("Retry confirmation email");
      } else if (state === "ACTION_REQUIRED") {
        expect(html).toContain("Action required");
        expect(html).not.toContain("Retry confirmation email");
      } else if (state === "RECONCILIATION_REQUIRED") {
        expect(html).toContain("Ambiguous / reconciliation required");
        expect(html).toContain("provider-message-safe-123");
        expect(html).not.toContain("Retry confirmation email");
      } else {
        expect(html).not.toContain("Retry confirmation email");
      }
    },
  );

  it("exposes state labels, descriptions, variants, and retry gating", () => {
    const states: WaitlistConfirmationEmailDisplayState[] = [
      "PENDING",
      "PROCESSING",
      "SENDING",
      "RETRYING",
      "SENT",
      "FAILED",
      "ACTION_REQUIRED",
      "RECONCILIATION_REQUIRED",
    ];
    for (const state of states) {
      expect(confirmationEmailDisplayStateLabel(state)).toBeTruthy();
      expect(confirmationEmailDisplayStateDescription(state)).toBeTruthy();
      expect(confirmationEmailDisplayStateVariant(state)).toBeTruthy();
    }
    expect(confirmationEmailFailureClassificationLabel("RETRYABLE")).toBe("Retryable");
    expect(confirmationEmailFailureClassificationLabel("PERMANENT")).toBe("Permanent");
    expect(confirmationEmailFailureClassificationLabel("AMBIGUOUS")).toContain(
      "reconciliation required",
    );
    expect(confirmationEmailFailureClassificationLabel("ELIGIBILITY")).toBe(
      "Eligibility block",
    );
    expect(canRetryWaitlistConfirmationEmail("FAILED")).toBe(true);
    expect(canRetryWaitlistConfirmationEmail("RECONCILIATION_REQUIRED")).toBe(false);
    expect(canRetryWaitlistConfirmationEmail("SENT")).toBe(false);
    expect(canRetryWaitlistConfirmationEmail("RETRYING")).toBe(false);
  });
});
