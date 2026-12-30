"use client";

import { useCallback } from "react";
import type { WaitlistRegistrationDetail } from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import Modal from "@/common/components/Modal";

type RetryConfirmationEmailModalProps = {
  open: boolean;
  registration: WaitlistRegistrationDetail;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
  error: string | null;
};

export default function RetryConfirmationEmailModal({
  open,
  registration,
  onClose,
  onConfirm,
  busy,
  error,
}: RetryConfirmationEmailModalProps) {
  const handleClose = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Retry confirmation email?"
      className="max-w-[520px]"
    >
      <div className="space-y-4">
        <p className="break-all text-small font-medium text-foreground">
          {registration.email}
        </p>
        <div className="space-y-3 text-small leading-relaxed text-muted-foreground">
          <p>
            Only a <span className="font-semibold text-foreground">FAILED</span>{" "}
            confirmation email can be retried through this action. Recipients and emails
            already marked <span className="font-semibold text-foreground">SENT</span>{" "}
            will never be resent.
          </p>
          <p>
            Existing PENDING and SENDING jobs are not duplicated or disrupted. Retrying
            resets attempts to 0, sets the job back to PENDING, and immediately performs
            one direct delivery attempt through the configured provider without a
            background confirmation worker. Provider idempotency and safe retry-window
            checks remain enforced.
          </p>
          <p>
            Current confirmation status:{" "}
            <span className="font-semibold text-foreground">
              {registration.confirmationEmailStatus}
            </span>
            . Attempts:{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {registration.confirmationEmailAttempts}
            </span>
            .
          </p>
        </div>

        {error ? (
          <div
            role="alert"
            className="rounded-control border border-admin-danger/30 bg-red-50 px-4 py-3 text-small text-admin-danger"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm} disabled={busy} aria-busy={busy}>
            {busy ? "Retrying…" : "Retry confirmation email"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
