"use client";

import { useCallback } from "react";
import type { WaitlistCampaignDetail } from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import Modal from "@/common/components/Modal";
import { WAITLIST_ADMIN_COPY } from "../../waitlistCopy";

type CampaignActionConfirmModalProps = {
  mode: "start" | "retry";
  campaign: WaitlistCampaignDetail;
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  busy: boolean;
  error: string | null;
};

export default function CampaignActionConfirmModal({
  mode,
  campaign,
  open,
  onClose,
  onConfirm,
  busy,
  error,
}: CampaignActionConfirmModalProps) {
  const isStart = mode === "start";
  const copy = WAITLIST_ADMIN_COPY;
  const handleClose = useCallback(() => {
    if (!busy) onClose();
  }, [busy, onClose]);
  const title = isStart ? "Start campaign?" : "Retry failed recipients?";
  const confirmLabel = isStart
    ? busy
      ? "Starting…"
      : "Start campaign"
    : busy
      ? "Retrying…"
      : "Retry failed recipients";

  return (
    <Modal open={open} onClose={handleClose} title={title} className="max-w-[520px]">
      <div className="space-y-4">
        <p className="text-small font-medium text-foreground">{campaign.name}</p>

        {isStart ? (
          <div className="space-y-3 text-small leading-relaxed text-muted-foreground">
            <p>
              The backend enforces a launch gate: campaigns cannot be started before{" "}
              <span className="font-semibold text-foreground">
                {copy.launchDateTimeIst}
              </span>
              . Requests made earlier are rejected without changing campaign state.
            </p>
            <p>
              Starting asks the backend to snapshot the eligible audience using these
              rules:
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                <span className="font-semibold text-foreground">status=REGISTERED</span>
              </li>
              <li>
                <span className="font-semibold text-foreground">
                  eligibilityStatus=ELIGIBLE
                </span>
              </li>
              <li>
                <span className="font-semibold text-foreground">
                  registeredAt &lt;= {copy.cutoffDateTimeIst}
                </span>{" "}
                ({copy.cutoffDateTimeIst}, inclusive cutoff)
              </li>
            </ul>
            <p>
              Waitlist policy: launch {copy.launchDate}; eligible waitlist customers
              receive a {copy.promotionFeePercent}% platform fee for{" "}
              {copy.promotionPeriodIst}. Otherwise the {copy.regularFeeDescription}{" "}
              applies. Taxes: {copy.gstDescription}.
            </p>
            <p>
              Unsubscribed and ineligible registrations are excluded. Not every
              registration is guaranteed to receive this announcement.
            </p>
            <p>
              Sending runs immediately during this admin action. Failed recipients can
              be retried later from this page. No background worker is involved. If the
              campaign was already started, this action is safe and returns the existing
              campaign state.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-small leading-relaxed text-muted-foreground">
            <p>
              Only recipients marked{" "}
              <span className="font-semibold text-foreground">FAILED</span> will be
              requeued for an immediate delivery attempt.
            </p>
            <p>
              Recipients already marked{" "}
              <span className="font-semibold text-foreground">SENT</span> will not be
              resent. Recipient identities and email snapshots are preserved.
            </p>
            <p>
              Current failed recipient count:{" "}
              <span className="font-semibold tabular-nums text-foreground">
                {campaign.failedCount.toLocaleString()}
              </span>
              .
            </p>
          </div>
        )}

        {error ? (
          <div
            role="alert"
            className="rounded-control border border-admin-danger/30 bg-red-50 px-4 py-3 text-small text-admin-danger"
          >
            {error}
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm} disabled={busy} aria-busy={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
