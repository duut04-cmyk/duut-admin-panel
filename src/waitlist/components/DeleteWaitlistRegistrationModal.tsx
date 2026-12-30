"use client";

import { useCallback } from "react";
import Button from "@/common/components/Button";
import Modal from "@/common/components/Modal";

type DeleteWaitlistRegistrationModalProps = {
  open: boolean;
  registration: { name: string; email: string } | null;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
  error: string | null;
};

export default function DeleteWaitlistRegistrationModal({
  open,
  registration,
  onClose,
  onConfirm,
  busy,
  error,
}: DeleteWaitlistRegistrationModalProps) {
  const handleClose = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);

  if (!registration) return null;

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Delete waitlist registration?"
      className="max-w-[520px]"
    >
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-surface/60 px-4 py-3">
          <p className="break-words text-small font-semibold text-foreground">
            {registration.name}
          </p>
          <p className="mt-0.5 break-all text-caption text-muted-foreground">
            {registration.email}
          </p>
        </div>
        <div className="space-y-3 text-small leading-relaxed text-muted-foreground">
          <p>
            This permanently deletes the waitlist registration and any pending
            confirmation email job. This action cannot be undone.
          </p>
          <p>Registrations already linked to a launch campaign cannot be deleted.</p>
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
            variant="danger"
            onClick={onConfirm}
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? "Deleting…" : "Delete registration"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
