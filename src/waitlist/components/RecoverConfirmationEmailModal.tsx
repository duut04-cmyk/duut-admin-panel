"use client";

import { useCallback } from "react";
import type { WaitlistRegistrationDetail } from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import Modal from "@/common/components/Modal";

type RecoverConfirmationEmailModalProps = {
  open: boolean;
  registration: WaitlistRegistrationDetail;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
  error: string | null;
};

export default function RecoverConfirmationEmailModal({
  open,
  registration,
  onClose,
  onConfirm,
  busy,
  error,
}: RecoverConfirmationEmailModalProps) {
  const handleClose = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Recover stale confirmation email?"
      className="max-w-[540px]"
    >
      <div className="space-y-4">
        <p className="break-all text-small font-medium text-foreground">
          {registration.email}
        </p>
        <div className="space-y-3 text-small leading-relaxed text-muted-foreground">
          <p>
            Recovery is only for a{" "}
            <span className="font-semibold text-foreground">PENDING</span> or stale{" "}
            <span className="font-semibold text-foreground">SENDING</span> confirmation
            that has been inactive for at least five minutes. Recent or SENT jobs are
            not touched.
          </p>
          <p>
            If the provider was definitely not called, one direct attempt is made
            through the configured provider. If provider submission may have started,
            the row is marked FAILED with an ambiguous error for manual reconciliation;
            it is never automatically resent.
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
          <Button
            type="button"
            variant="secondary"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? "Recovering…" : "Recover confirmation email"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
