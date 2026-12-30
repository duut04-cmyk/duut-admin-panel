import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  WaitlistConfirmationEmailRecoveryResult,
  WaitlistRegistrationDetail,
} from "../src/data/waitlistTypes.ts";
import WaitlistRegistrationDetailCard from "../src/waitlist/components/WaitlistRegistrationDetailCard.tsx";
import RecoverConfirmationEmailModal from "../src/waitlist/components/RecoverConfirmationEmailModal.tsx";
import { runWaitlistConfirmationEmailRecoveryAction } from "../src/waitlist/waitlistLoad.ts";
import {
  buildWaitlistConfirmationEmailRecoveryNotice,
  buildWaitlistConfirmationEmailRetryNotice,
} from "../src/waitlist/waitlistStatus.ts";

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
    confirmationEmailStatus: "PENDING",
    confirmationEmailDisplayState: "PENDING",
    confirmationEmailAutoRolloutEligible: false,
    confirmationEmailFailureClassification: null,
    confirmationEmailAttempts: 0,
    confirmationEmailMaxAttempts: 5,
    confirmationEmailLastAttemptAt: null,
    confirmationEmailSentAt: null,
    confirmationEmailNextAttemptAt: null,
    confirmationEmailProviderMessageId: null,
    confirmationEmailErrorCode: null,
    confirmationEmailErrorMessage: null,
    confirmationEmailFirstSubmittedAt: null,
    confirmationEmailPayloadFingerprint: null,
    confirmationEmailDeliveryStatus: "UNKNOWN",
    confirmationEmailLastDeliveryEventAt: null,
    confirmationEmailDeliveredAt: null,
    confirmationEmailCanRetry: false,
    confirmationEmailRetryBlockedReason: null,
    confirmationEmailCanRecover: true,
    confirmationEmailRecoveryBlockedReason: null,
    reconciliationEvents: [],
    confirmationDeliveryEvents: [],
    ...overrides,
  };
}

function result(
  overrides: Partial<WaitlistConfirmationEmailRecoveryResult> = {},
): WaitlistConfirmationEmailRecoveryResult {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    confirmationEmailStatus: "SENT",
    confirmationEmailAttempts: 1,
    confirmationEmailNextAttemptAt: null,
    confirmationEmailErrorCode: null,
    recoveryOutcome: "DELIVERY_ATTEMPTED",
    requeuedCount: 1,
    ...overrides,
  };
}

describe("admin-panel confirmation email recovery", () => {
  it("renders recovery action only when backend marks the stale row recoverable", () => {
    const withHandler = renderToStaticMarkup(
      createElement(WaitlistRegistrationDetailCard, {
        registration: detail(),
        onRecoverConfirmationEmail: () => undefined,
      }),
    );
    expect(withHandler).toContain("Recover confirmation email");

    const blocked = renderToStaticMarkup(
      createElement(WaitlistRegistrationDetailCard, {
        registration: detail({
          confirmationEmailCanRecover: false,
          confirmationEmailRecoveryBlockedReason: "in_progress",
        }),
        onRecoverConfirmationEmail: () => undefined,
      }),
    );
    expect(blocked).not.toContain("Recover confirmation email");
    expect(blocked).not.toContain("Retry confirmation email");
    expect(blocked).not.toContain("claimToken");
  });

  it("renders recovery modal without secrets and keeps retry copy distinct", () => {
    const modal = renderToStaticMarkup(
      createElement(RecoverConfirmationEmailModal, {
        open: true,
        registration: detail(),
        onClose: () => undefined,
        onConfirm: () => undefined,
        busy: false,
        error: null,
      }),
    );
    expect(modal).toContain("Recover stale confirmation email?");
    expect(modal).toContain("never automatically resent");
    expect(modal).not.toContain("providerMessageId");
    expect(modal).not.toContain("claimToken");

    const retryNotice = buildWaitlistConfirmationEmailRetryNotice({
      id: result().id,
      confirmationEmailStatus: "SENT",
      confirmationEmailAttempts: 1,
      confirmationEmailNextAttemptAt: null,
      requeuedCount: 1,
    });
    expect(retryNotice.title).toBe("Confirmation email updated");
  });

  it("builds truthful notices for attempted, ambiguous, and owner-review recovery outcomes", () => {
    expect(buildWaitlistConfirmationEmailRecoveryNotice(result())).toMatchObject({
      variant: "success",
      title: "Confirmation email recovered",
    });
    expect(
      buildWaitlistConfirmationEmailRecoveryNotice(
        result({
          confirmationEmailStatus: "FAILED",
          confirmationEmailErrorCode: "EMAIL_DELIVERY_INTERRUPTED_AMBIGUOUS",
          recoveryOutcome: "AMBIGUOUS_MARKED",
          requeuedCount: 0,
        }),
      ),
    ).toMatchObject({
      variant: "warning",
      title: "Manual reconciliation required",
    });
    expect(
      buildWaitlistConfirmationEmailRecoveryNotice(
        result({
          confirmationEmailStatus: "FAILED",
          confirmationEmailErrorCode: "EMAIL_DELIVERY_LEGACY_REVIEW_REQUIRED",
          recoveryOutcome: "ACTION_REQUIRED_MARKED",
          requeuedCount: 0,
        }),
      ),
    ).toMatchObject({
      variant: "warning",
      title: "Owner review required",
    });
    expect(
      buildWaitlistConfirmationEmailRecoveryNotice(
        result({
          confirmationEmailStatus: "FAILED",
          confirmationEmailErrorCode: "EMAIL_DELIVERY_AMBIGUOUS",
        }),
      ),
    ).toMatchObject({
      variant: "warning",
      title: "Recovery delivery attempt did not succeed",
    });
  });

  it("accepts valid recovery responses and rejects malformed ones", async () => {
    const valid = result();
    await expect(
      runWaitlistConfirmationEmailRecoveryAction({
        registrationId: valid.id,
        recoverConfirmationEmail: async () => ({
          success: true,
          data: valid,
          status: 200,
        }),
      }),
    ).resolves.toEqual({ data: valid, error: null, status: 200 });

    await expect(
      runWaitlistConfirmationEmailRecoveryAction({
        registrationId: valid.id,
        recoverConfirmationEmail: async () =>
          ({
            success: true,
            data: { ...valid, recoveryOutcome: "NOT_A_REAL_OUTCOME" },
            status: 200,
          }) as never,
      }),
    ).resolves.toEqual({
      data: null,
      error: "Server returned an unexpected confirmation email recovery response.",
      status: 200,
    });
  });
});
