import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  WaitlistEmailDeliveryStatus,
  WaitlistRegistrationDetail,
} from "../src/data/waitlistTypes.ts";
import WaitlistRegistrationDetailCard from "../src/waitlist/components/WaitlistRegistrationDetailCard.tsx";

function makeRegistration(
  status: WaitlistEmailDeliveryStatus,
  overrides: Partial<WaitlistRegistrationDetail> = {},
): WaitlistRegistrationDetail {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    name: "Waitlist User",
    email: "waitlist-user@example.com",
    source: "WAITLIST_PAGE",
    registeredAt: "2026-12-15T10:00:00.000Z",
    status: "REGISTERED",
    eligibilityStatus: "ELIGIBLE",
    promotionStartsAt: "2027-01-12T18:30:00.000Z",
    promotionEndsAt: "2027-04-12T18:30:00.000Z",
    promotionPolicyStatus: "CURRENT_POLICY",
    confirmationEmailStatus: status,
    confirmationEmailDisplayState:
      status === "PENDING"
        ? "PENDING"
        : status === "SENDING"
          ? "SENDING"
          : status === "SENT"
            ? "SENT"
            : "FAILED",
    confirmationEmailAutoRolloutEligible: false,
    confirmationEmailFailureClassification: status === "FAILED" ? "RETRYABLE" : null,
    confirmationEmailAttempts: status === "PENDING" ? 0 : 1,
    confirmationEmailMaxAttempts: 5,
    confirmationEmailLastAttemptAt:
      status === "SENDING" || status === "FAILED" ? "2026-12-15T10:01:00.000Z" : null,
    confirmationEmailSentAt: status === "SENT" ? "2026-12-15T10:02:00.000Z" : null,
    confirmationEmailNextAttemptAt: null,
    confirmationEmailProviderMessageId: status === "SENT" ? "provider-msg-123" : null,
    confirmationEmailErrorCode: status === "FAILED" ? "EMAIL_DELIVERY_FAILED" : null,
    confirmationEmailErrorMessage: status === "FAILED" ? "Safe delivery failure" : null,
    confirmationEmailFirstSubmittedAt: null,
    confirmationEmailPayloadFingerprint: null,
    confirmationEmailDeliveryStatus: "UNKNOWN",
    confirmationEmailLastDeliveryEventAt: null,
    confirmationEmailDeliveredAt: null,
    confirmationEmailCanRetry: status === "FAILED",
    confirmationEmailRetryBlockedReason: null,
    confirmationEmailCanRecover: false,
    confirmationEmailRecoveryBlockedReason: null,
    reconciliationEvents: [],
    confirmationDeliveryEvents: [],
    ...overrides,
  };
}

describe("admin-panel waitlist registration detail rendering", () => {
  it.each([
    ["PENDING", "Pending"],
    ["SENDING", "Sending"],
    ["SENT", "Sent"],
    ["FAILED", "Failed"],
  ] as const)(
    "renders the %s confirmation email status and gates retry visibility correctly",
    (status, label) => {
      const html = renderToStaticMarkup(
        createElement(WaitlistRegistrationDetailCard, {
          registration: makeRegistration(status),
          onRetryConfirmationEmail: () => undefined,
        }),
      );

      expect(html).toContain(label);
      expect(html).toContain("Confirmation email");
      expect(html).toContain("Attempts");
      expect(html).not.toContain("Delivery not tracked");
      expect(html).not.toContain("claimToken");
      expect(html).toContain("/ 5 maximum");
      if (status === "SENT") {
        expect(html).toContain("provider-msg-123");
        expect(html).toContain("Accepted by the email provider");
      }
      if (status === "FAILED") {
        expect(html).toContain("Retry confirmation email");
        expect(html).toContain("eligible for a bounded manual retry");
      } else {
        expect(html).not.toContain("Retry confirmation email");
      }
      if (status === "SENDING") {
        expect(html).not.toMatch(/already sent|marked as sent/i);
      }
    },
  );

  it("renders the inclusive April 12 IST promotion end rather than the exclusive April 13 boundary", () => {
    const html = renderToStaticMarkup(
      createElement(WaitlistRegistrationDetailCard, {
        registration: makeRegistration("SENT"),
      }),
    );
    expect(html).toContain("Current policy window");
    expect(html).toContain("January 13, 2027 through April 12, 2027 inclusive IST");
    expect(html).toContain("Promotion starts");
    expect(html).toContain("Jan 13, 2027, 12:00 AM IST");
    expect(html).toContain("Promotion expires (inclusive)");
    expect(html).toContain("Apr 12, 2027, 11:59 PM IST");
    expect(html).not.toContain("Apr 13, 2027, 12:00 AM IST");
    expect(html).not.toContain("Historical stored window");
  });

  it("renders a historical stored promotion window without presenting it as current policy", () => {
    const html = renderToStaticMarkup(
      createElement(WaitlistRegistrationDetailCard, {
        registration: makeRegistration("SENT", {
          promotionStartsAt: "2026-12-31T18:30:00.000Z",
          promotionEndsAt: "2027-03-31T18:30:00.000Z",
          promotionPolicyStatus: "HISTORICAL_STORED",
        }),
      }),
    );
    expect(html).toContain("Historical stored window");
    expect(html).toContain("not the current policy window");
    expect(html).toContain(
      "Current policy for new registrations: January 13, 2027 through April 12, 2027 inclusive IST.",
    );
    expect(html).toContain("Jan 1, 2027, 12:00 AM IST");
    expect(html).toContain("Mar 31, 2027, 11:59 PM IST");
    expect(html).not.toContain(
      "This registration was created under the current policy window",
    );
  });

  it("does not render a retry button when no retry handler is supplied", () => {
    const html = renderToStaticMarkup(
      createElement(WaitlistRegistrationDetailCard, {
        registration: makeRegistration("FAILED"),
      }),
    );
    expect(html).toContain("Failed");
    expect(html).not.toContain("Retry confirmation email");
  });

  it("displays automatic rollout eligibility explicitly", () => {
    const eligible = renderToStaticMarkup(
      createElement(WaitlistRegistrationDetailCard, {
        registration: makeRegistration("PENDING", {
          confirmationEmailAutoRolloutEligible: true,
        }),
      }),
    );
    expect(eligible).toContain("Legacy auto-rollout eligible");
    expect(eligible).toContain("Yes");

    const notEligible = renderToStaticMarkup(
      createElement(WaitlistRegistrationDetailCard, {
        registration: makeRegistration("PENDING", {
          confirmationEmailAutoRolloutEligible: false,
        }),
      }),
    );
    expect(notEligible).toContain("Legacy auto-rollout eligible");
    expect(notEligible).toContain("No");
  });
});
