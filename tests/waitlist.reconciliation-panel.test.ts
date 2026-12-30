import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { WaitlistRegistrationDetail } from "../src/data/waitlistTypes.ts";
import WaitlistReconciliationPanel from "../src/waitlist/components/WaitlistReconciliationPanel.tsx";

const TIMESTAMP = "2027-01-10T12:00:00.000Z";

function detail(
  overrides: Partial<WaitlistRegistrationDetail> = {},
): WaitlistRegistrationDetail {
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
    confirmationEmailStatus: "FAILED",
    confirmationEmailDisplayState: "RECONCILIATION_REQUIRED",
    confirmationEmailAutoRolloutEligible: false,
    confirmationEmailFailureClassification: "AMBIGUOUS",
    confirmationEmailAttempts: 1,
    confirmationEmailMaxAttempts: 5,
    confirmationEmailLastAttemptAt: TIMESTAMP,
    confirmationEmailSentAt: null,
    confirmationEmailNextAttemptAt: null,
    confirmationEmailProviderMessageId: null,
    confirmationEmailErrorCode: "EMAIL_DELIVERY_TIMEOUT_AMBIGUOUS",
    confirmationEmailErrorMessage: "Timed out; manual reconciliation required.",
    confirmationEmailFirstSubmittedAt: TIMESTAMP,
    confirmationEmailPayloadFingerprint: null,
    confirmationEmailDeliveryStatus: "UNKNOWN",
    confirmationEmailLastDeliveryEventAt: null,
    confirmationEmailDeliveredAt: null,
    confirmationEmailCanRetry: false,
    confirmationEmailRetryBlockedReason: "reconciliation_required",
    confirmationEmailCanRecover: false,
    confirmationEmailRecoveryBlockedReason: "use_retry_or_reconciliation",
    reconciliationEvents: [],
    confirmationDeliveryEvents: [],
    ...overrides,
  };
}

describe("admin reconciliation audit panel", () => {
  it("renders reconciliation actions and required reason/evidence fields only for reconciliation-required state", () => {
    const html = renderToStaticMarkup(
      createElement(WaitlistReconciliationPanel, { registration: detail() }),
    );
    expect(html).toContain("Manual reconciliation and audit history");
    expect(html).toContain("KEEP_BLOCKED");
    expect(html).toContain("CONFIRM_PROVIDER_ACCEPTED");
    expect(html).toContain("CONFIRM_NOT_ACCEPTED");
    expect(html).toContain("Evidence / reason (required)");
    expect(html).toContain("Provider message ID");
    expect(html).toContain("Record reconciliation action");
    expect(html).toContain("never resent automatically");
  });

  it("does not render ordinary retry actions and displays immutable audit and delivery history", () => {
    const html = renderToStaticMarkup(
      createElement(WaitlistReconciliationPanel, {
        registration: detail({
          confirmationEmailDisplayState: "SENT",
          confirmationEmailStatus: "SENT",
          confirmationEmailProviderMessageId: "provider-msg-1",
          reconciliationEvents: [
            {
              id: "00000000-0000-4000-8000-000000000011",
              action: "CONFIRM_PROVIDER_ACCEPTED",
              actorUserId: "00000000-0000-4000-8000-0000000000aa",
              reason: "Provider dashboard confirmed acceptance.",
              previousStatus: "FAILED",
              previousErrorCode: "EMAIL_DELIVERY_TIMEOUT_AMBIGUOUS",
              providerMessageId: "provider-msg-1",
              resultingStatus: "SENT",
              resultingErrorCode: null,
              createdAt: TIMESTAMP,
            },
          ],
          confirmationDeliveryEvents: [
            {
              id: "00000000-0000-4000-8000-000000000012",
              svixId: "svix-1",
              eventType: "email.delivered",
              providerEmailId: "provider-msg-1",
              occurredAt: TIMESTAMP,
              receivedAt: TIMESTAMP,
              applied: true,
              resultingDeliveryStatus: "DELIVERED",
            },
          ],
        }),
      }),
    );
    expect(html).toContain("Immutable reconciliation history");
    expect(html).toContain("Provider dashboard confirmed acceptance.");
    expect(html).toContain("CONFIRM_PROVIDER_ACCEPTED");
    expect(html).toContain("provider-msg-1");
    expect(html).toContain("Delivery event history");
    expect(html).toContain("email.delivered");
    expect(html).not.toContain("Record reconciliation action");
  });
});
