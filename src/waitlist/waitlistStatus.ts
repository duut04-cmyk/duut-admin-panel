import type {
  WaitlistCampaignStatus,
  WaitlistConfirmationDeliveryStatus,
  WaitlistConfirmationEmailDisplayState,
  WaitlistConfirmationEmailFailureClassification,
  WaitlistConfirmationEmailRecoveryResult,
  WaitlistConfirmationEmailRetryResult,
  WaitlistEligibilityStatus,
  WaitlistEmailDeliveryStatus,
  WaitlistRegistrationStatus,
} from "@/data/waitlistTypes";
import { formatWaitlistDateIst, formatWaitlistTimestampIst } from "./waitlistTime";

export const WAITLIST_EMAIL_DELIVERY_STATUSES = [
  "PENDING",
  "SENDING",
  "SENT",
  "FAILED",
] as const;

export function isWaitlistEmailDeliveryStatus(
  value: unknown,
): value is WaitlistEmailDeliveryStatus {
  return (
    typeof value === "string" &&
    (WAITLIST_EMAIL_DELIVERY_STATUSES as readonly string[]).includes(value)
  );
}

export type WaitlistStatusVariant =
  "operational" | "active" | "pending" | "success" | "failed" | "cancelled" | "warning";

export function registrationStatusLabel(status: WaitlistRegistrationStatus): string {
  return status === "REGISTERED" ? "Registered" : "Unsubscribed";
}

export function registrationStatusVariant(
  status: WaitlistRegistrationStatus,
): WaitlistStatusVariant {
  return status === "REGISTERED" ? "operational" : "cancelled";
}

export function eligibilityStatusLabel(status: WaitlistEligibilityStatus): string {
  return status === "ELIGIBLE" ? "Eligible" : "Ineligible";
}

export function eligibilityStatusVariant(
  status: WaitlistEligibilityStatus,
): WaitlistStatusVariant {
  return status === "ELIGIBLE" ? "success" : "warning";
}

export function confirmationEmailStatusLabel(
  status: WaitlistEmailDeliveryStatus,
): string {
  switch (status) {
    case "PENDING":
      return "Pending";
    case "SENDING":
      return "Sending";
    case "SENT":
      return "Sent";
    case "FAILED":
      return "Failed";
  }
}

export function confirmationEmailStatusVariant(
  status: WaitlistEmailDeliveryStatus,
): WaitlistStatusVariant {
  switch (status) {
    case "PENDING":
      return "pending";
    case "SENDING":
      return "active";
    case "SENT":
      return "success";
    case "FAILED":
      return "failed";
  }
}

export function confirmationEmailDisplayStateLabel(
  state: WaitlistConfirmationEmailDisplayState,
): string {
  switch (state) {
    case "PENDING":
      return "Pending";
    case "PROCESSING":
      return "Processing";
    case "SENDING":
      return "Sending";
    case "RETRYING":
      return "Retrying";
    case "SENT":
      return "Sent (accepted by provider)";
    case "FAILED":
      return "Failed";
    case "ACTION_REQUIRED":
      return "Action required";
    case "RECONCILIATION_REQUIRED":
      return "Reconciliation required";
  }
}

export function confirmationEmailDisplayStateDescription(
  state: WaitlistConfirmationEmailDisplayState,
): string {
  switch (state) {
    case "PENDING":
      return "No provider submission has been recorded yet.";
    case "PROCESSING":
      return "Delivery claim reserved; preparing direct provider submission.";
    case "SENDING":
      return "Provider submission is in progress or awaiting persisted outcome.";
    case "RETRYING":
      return "Previous attempt recorded; direct delivery does not schedule automatic retries.";
    case "SENT":
      return "Accepted by the email provider. Inbox delivery is not confirmed.";
    case "FAILED":
      return "Terminal delivery failure. Review the safe failure reason before an authorized manual retry.";
    case "ACTION_REQUIRED":
      return "Manual owner review is required; automatic and ordinary retry are blocked.";
    case "RECONCILIATION_REQUIRED":
      return "Delivery outcome is ambiguous or acceptance was not persisted. Do not resend without reconciliation.";
  }
}

export function confirmationEmailDisplayStateVariant(
  state: WaitlistConfirmationEmailDisplayState,
): WaitlistStatusVariant {
  switch (state) {
    case "PENDING":
      return "pending";
    case "PROCESSING":
      return "active";
    case "SENDING":
      return "active";
    case "RETRYING":
      return "warning";
    case "SENT":
      return "success";
    case "FAILED":
      return "failed";
    case "ACTION_REQUIRED":
      return "failed";
    case "RECONCILIATION_REQUIRED":
      return "failed";
  }
}

export type WaitlistDeliveryStatusVariant =
  "neutral" | "success" | "warning" | "failed";

export function confirmationEmailDeliveryStatusLabel(
  status: WaitlistConfirmationDeliveryStatus,
): string {
  switch (status) {
    case "UNKNOWN":
      return "Delivery not tracked";
    case "ACCEPTED":
      return "Accepted by provider";
    case "DELIVERED":
      return "Delivered";
    case "DELIVERY_DELAYED":
      return "Delivery delayed";
    case "BOUNCED":
      return "Bounced";
    case "COMPLAINED":
      return "Complained";
    case "SUPPRESSED":
      return "Suppressed";
    case "FAILED":
      return "Provider delivery failed";
  }
}

export function confirmationEmailDeliveryStatusVariant(
  status: WaitlistConfirmationDeliveryStatus,
): WaitlistDeliveryStatusVariant {
  switch (status) {
    case "DELIVERED":
      return "success";
    case "DELIVERY_DELAYED":
      return "warning";
    case "BOUNCED":
    case "COMPLAINED":
    case "SUPPRESSED":
    case "FAILED":
      return "failed";
    default:
      return "neutral";
  }
}

export function confirmationEmailFailureClassificationLabel(
  classification: WaitlistConfirmationEmailFailureClassification,
): string {
  switch (classification) {
    case "RETRYABLE":
      return "Retryable";
    case "PERMANENT":
      return "Permanent";
    case "AMBIGUOUS":
      return "Ambiguous / reconciliation required";
    case "ELIGIBILITY":
      return "Eligibility block";
  }
}

export function campaignStatusLabel(status: WaitlistCampaignStatus): string {
  switch (status) {
    case "QUEUED":
      return "Queued";
    case "RUNNING":
      return "Running";
    case "COMPLETED":
      return "Completed";
    case "COMPLETED_WITH_FAILURES":
      return "Completed with failures";
    case "FAILED":
      return "Failed";
  }
}

export function campaignStatusVariant(
  status: WaitlistCampaignStatus,
): WaitlistStatusVariant {
  switch (status) {
    case "QUEUED":
      return "pending";
    case "RUNNING":
      return "active";
    case "COMPLETED":
      return "success";
    case "COMPLETED_WITH_FAILURES":
      return "warning";
    case "FAILED":
      return "failed";
  }
}

export function recipientStatusLabel(status: WaitlistEmailDeliveryStatus): string {
  return confirmationEmailStatusLabel(status);
}

export function recipientStatusVariant(
  status: WaitlistEmailDeliveryStatus,
): WaitlistStatusVariant {
  return confirmationEmailStatusVariant(status);
}

export function formatWaitlistTimestamp(iso: string | null | undefined): string {
  return formatWaitlistTimestampIst(iso);
}

/** Formats the inclusive IST end instant represented by an exclusive end boundary. */
export function formatWaitlistInclusiveEndTimestamp(
  iso: string | null | undefined,
): string {
  if (!iso) return "—";
  const end = new Date(iso);
  if (Number.isNaN(end.getTime())) return "—";
  return formatWaitlistTimestampIst(new Date(end.getTime() - 1).toISOString());
}

export function formatWaitlistDate(iso: string | null | undefined): string {
  return formatWaitlistDateIst(iso);
}

export function canRetryWaitlistConfirmationEmail(
  state: WaitlistEmailDeliveryStatus | WaitlistConfirmationEmailDisplayState,
): boolean {
  return state === "FAILED";
}

export function canDeleteWaitlistRegistration(input: {
  confirmationEmailStatus: WaitlistEmailDeliveryStatus;
  confirmationEmailDisplayState: WaitlistConfirmationEmailDisplayState;
}): boolean {
  return (
    input.confirmationEmailStatus !== "SENDING" &&
    input.confirmationEmailDisplayState !== "RECONCILIATION_REQUIRED" &&
    input.confirmationEmailDisplayState !== "ACTION_REQUIRED"
  );
}

export type WaitlistConfirmationEmailRetryNotice = {
  variant: "success" | "warning";
  title: string;
  message: string;
};

export function buildWaitlistConfirmationEmailRetryNotice(
  result: WaitlistConfirmationEmailRetryResult,
): WaitlistConfirmationEmailRetryNotice {
  switch (result.confirmationEmailStatus) {
    case "PENDING": {
      const nextAttempt = formatWaitlistTimestamp(
        result.confirmationEmailNextAttemptAt,
      );
      const schedule = nextAttempt === "—" ? "" : ` Next attempt: ${nextAttempt}.`;
      return {
        variant: "success",
        title: "Confirmation email requeued",
        message:
          "The failed confirmation email was reset for a direct delivery attempt. No background worker is running." +
          schedule,
      };
    }
    case "SENDING":
      return {
        variant: "success",
        title: "Confirmation email in progress",
        message:
          "The failed confirmation job was reset and is now being processed by the direct sender. The latest state will be refreshed.",
      };
    case "SENT":
      return {
        variant: "success",
        title: "Confirmation email updated",
        message:
          "The failed confirmation job was reset and the confirmation email is now marked as sent.",
      };
    case "FAILED":
      return {
        variant: "warning",
        title: "Confirmation email still failed",
        message:
          "The retry request was processed, but the confirmation email is currently FAILED again. The latest attempt and error details have been refreshed.",
      };
  }
}

export type WaitlistConfirmationEmailRecoveryNotice = {
  variant: "success" | "warning";
  title: string;
  message: string;
};

export function buildWaitlistConfirmationEmailRecoveryNotice(
  result: WaitlistConfirmationEmailRecoveryResult,
): WaitlistConfirmationEmailRecoveryNotice {
  if (result.recoveryOutcome === "AMBIGUOUS_MARKED") {
    return {
      variant: "warning",
      title: "Manual reconciliation required",
      message:
        "The interrupted attempt may have reached the email provider. It was marked FAILED for manual reconciliation; no resend was sent.",
    };
  }
  if (result.recoveryOutcome === "ACTION_REQUIRED_MARKED") {
    return {
      variant: "warning",
      title: "Owner review required",
      message:
        "The stale confirmation row could not be safely retried because submission identity or the provider retry window was unsafe. It was marked FAILED for manual review without sending an email.",
    };
  }
  if (result.confirmationEmailStatus === "SENT") {
    return {
      variant: "success",
      title: "Confirmation email recovered",
      message:
        "The stale state was safely reset and one direct delivery attempt was accepted by the provider. No background worker was involved.",
    };
  }
  return {
    variant: "warning",
    title: "Recovery delivery attempt did not succeed",
    message:
      "The stale state was safely reset and one direct delivery attempt was made, but it did not succeed. Review the refreshed error details before any further retry; ambiguous outcomes require reconciliation.",
  };
}
