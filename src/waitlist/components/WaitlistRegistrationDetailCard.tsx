import type { ReactNode } from "react";
import type { WaitlistRegistrationDetail } from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import { WAITLIST_ADMIN_COPY } from "../waitlistCopy";
import {
  confirmationEmailDeliveryStatusLabel,
  confirmationEmailDisplayStateDescription,
  confirmationEmailFailureClassificationLabel,
  formatWaitlistInclusiveEndTimestamp,
  formatWaitlistTimestamp,
} from "../waitlistStatus";
import {
  ConfirmationEmailStatusBadge,
  EligibilityStatusBadge,
  RegistrationStatusBadge,
} from "./WaitlistStatusPills";

function DetailCard({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  return (
    <article className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_-16px_rgba(23,23,23,0.14)]">
      <div className="border-b border-border px-4 py-4 sm:px-5 lg:px-6">
        <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
          {eyebrow}
        </p>
        <h2 className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground">
          {title}
        </h2>
      </div>
      <div className="p-4 sm:p-5 lg:p-6">{children}</div>
    </article>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-border/60 py-3 last:border-b-0 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <dt className="text-caption text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-small font-medium text-foreground sm:max-w-[65%] sm:text-right">
        {children}
      </dd>
    </div>
  );
}

export default function WaitlistRegistrationDetailCard({
  registration,
  onRetryConfirmationEmail,
  onRecoverConfirmationEmail,
}: {
  registration: WaitlistRegistrationDetail;
  onRetryConfirmationEmail?: () => void;
  onRecoverConfirmationEmail?: () => void;
}) {
  const isCurrentPolicy = registration.promotionPolicyStatus === "CURRENT_POLICY";
  const policyTitle = isCurrentPolicy
    ? "Current policy window"
    : "Historical stored window";

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="space-y-6">
        <DetailCard eyebrow="Profile" title="Registration details">
          <dl>
            <DetailRow label="Full name">{registration.name}</DetailRow>
            <DetailRow label="Email">
              <span className="break-all">{registration.email}</span>
            </DetailRow>
            <DetailRow label="Source">{registration.source}</DetailRow>
            <DetailRow label="Registered">
              {formatWaitlistTimestamp(registration.registeredAt)}
            </DetailRow>
            <DetailRow label="Registration status">
              <RegistrationStatusBadge status={registration.status} />
            </DetailRow>
            <DetailRow label="Promotion eligibility">
              <EligibilityStatusBadge status={registration.eligibilityStatus} />
            </DetailRow>
            <DetailRow label="Legacy auto-rollout eligible">
              {registration.confirmationEmailAutoRolloutEligible ? "Yes" : "No"}
            </DetailRow>
          </dl>
        </DetailCard>

        <DetailCard eyebrow="Policy" title={policyTitle}>
          <p className="mb-3 text-caption leading-relaxed text-muted-foreground">
            {isCurrentPolicy
              ? `This registration was created under the current policy window: ${WAITLIST_ADMIN_COPY.promotionPeriodIst}.`
              : `Historical registration: these stored promotional terms are preserved from registration and are not the current policy window. Current policy for new registrations: ${WAITLIST_ADMIN_COPY.promotionPeriodIst}.`}
          </p>
          <dl>
            <DetailRow label="Promotion starts">
              {formatWaitlistTimestamp(registration.promotionStartsAt)}
            </DetailRow>
            <DetailRow label="Promotion expires (inclusive)">
              {formatWaitlistInclusiveEndTimestamp(registration.promotionEndsAt)}
            </DetailRow>
          </dl>
          {registration.eligibilityStatus !== "ELIGIBLE" ? (
            <p className="mt-3 text-small text-muted-foreground">
              This registration is not marked eligible for the waitlist promotion.
            </p>
          ) : null}
        </DetailCard>
      </div>

      <DetailCard eyebrow="Delivery" title="Confirmation email">
        <dl>
          <DetailRow label="Status">
            <div className="flex flex-col gap-1 sm:items-end">
              <ConfirmationEmailStatusBadge
                state={registration.confirmationEmailDisplayState}
              />
              <span className="text-caption font-normal text-muted-foreground">
                {confirmationEmailDisplayStateDescription(
                  registration.confirmationEmailDisplayState,
                )}
              </span>
            </div>
          </DetailRow>
          {registration.confirmationEmailDeliveryStatus !== "UNKNOWN" ? (
            <DetailRow label="Delivery status">
              {confirmationEmailDeliveryStatusLabel(
                registration.confirmationEmailDeliveryStatus,
              )}
            </DetailRow>
          ) : null}
          <DetailRow label="Attempts">
            <span className="tabular-nums">
              {registration.confirmationEmailAttempts} /{" "}
              {registration.confirmationEmailMaxAttempts} maximum
            </span>
          </DetailRow>
          <DetailRow label="First provider submission">
            {formatWaitlistTimestamp(registration.confirmationEmailFirstSubmittedAt)}
          </DetailRow>
          <DetailRow label="Delivered">
            {formatWaitlistTimestamp(registration.confirmationEmailDeliveredAt)}
          </DetailRow>
          <DetailRow label="Last attempt">
            {formatWaitlistTimestamp(registration.confirmationEmailLastAttemptAt)}
          </DetailRow>
          <DetailRow label="Next retry">
            {formatWaitlistTimestamp(registration.confirmationEmailNextAttemptAt)}
          </DetailRow>
          <DetailRow label="Provider accepted">
            {formatWaitlistTimestamp(registration.confirmationEmailSentAt)}
          </DetailRow>
          <DetailRow label="Provider message ID">
            <span className="break-all font-mono text-caption">
              {registration.confirmationEmailProviderMessageId ?? "—"}
            </span>
          </DetailRow>
          <DetailRow label="Failure classification">
            {registration.confirmationEmailFailureClassification
              ? confirmationEmailFailureClassificationLabel(
                  registration.confirmationEmailFailureClassification,
                )
              : "—"}
          </DetailRow>
          <DetailRow label="Error code">
            {registration.confirmationEmailErrorCode ?? "—"}
          </DetailRow>
          <DetailRow label="Error message">
            {registration.confirmationEmailErrorMessage ?? "—"}
          </DetailRow>
        </dl>
        {registration.confirmationEmailCanRetry && onRetryConfirmationEmail ? (
          <div className="mt-4 space-y-2 border-t border-border/60 pt-4">
            <p className="text-caption text-muted-foreground">
              This confirmation email is eligible for a bounded manual retry; SENT jobs,
              reconciliation-required, window-expired, legacy-review, and
              payload-mismatch outcomes are never resent automatically.
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={onRetryConfirmationEmail}
            >
              Retry confirmation email
            </Button>
          </div>
        ) : null}
        {registration.confirmationEmailCanRecover && onRecoverConfirmationEmail ? (
          <div className="mt-4 space-y-2 border-t border-border/60 pt-4">
            <p className="text-caption text-muted-foreground">
              This PENDING or SENDING confirmation has been inactive for at least five
              minutes. Safe recovery either retries a definitely pre-submission attempt
              once or marks an interrupted submission ambiguous for manual
              reconciliation without resending.
            </p>
            <Button
              type="button"
              variant="secondary"
              onClick={onRecoverConfirmationEmail}
            >
              Recover confirmation email
            </Button>
          </div>
        ) : null}
      </DetailCard>
    </div>
  );
}
