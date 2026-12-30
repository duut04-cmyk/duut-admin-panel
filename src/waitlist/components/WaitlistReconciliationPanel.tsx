"use client";

import { useState } from "react";
import type {
  WaitlistRegistrationDetail,
  WaitlistReconciliationResolveResult,
} from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import Input from "@/common/components/Input";
import { resolveWaitlistReconciliation } from "../api";
import { formatWaitlistTimestamp } from "../waitlistStatus";

const ACTION_LABELS: Record<string, string> = {
  CONFIRM_PROVIDER_ACCEPTED: "Confirm provider accepted",
  CONFIRM_NOT_ACCEPTED: "Confirm provider did not accept",
  KEEP_BLOCKED: "Keep blocked (inconclusive evidence)",
};

export default function WaitlistReconciliationPanel({
  registration,
  onResolved,
}: {
  registration: WaitlistRegistrationDetail;
  onResolved?: () => void | Promise<void>;
}) {
  const [action, setAction] = useState<
    "CONFIRM_PROVIDER_ACCEPTED" | "CONFIRM_NOT_ACCEPTED" | "KEEP_BLOCKED"
  >("KEEP_BLOCKED");
  const [reason, setReason] = useState("");
  const [providerMessageId, setProviderMessageId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isReconciliationRequired =
    registration.confirmationEmailDisplayState === "RECONCILIATION_REQUIRED";
  const events = registration.reconciliationEvents;
  if (!isReconciliationRequired && events.length === 0) return null;

  const handleSubmit = async () => {
    if (busy) return;
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const result = await resolveWaitlistReconciliation(registration.id, {
        action,
        reason,
        ...(providerMessageId.trim()
          ? { providerMessageId: providerMessageId.trim() }
          : {}),
      });
      if (!result.success || !result.data) {
        setError(result.error ?? "Failed to resolve reconciliation.");
        return;
      }
      const resolved: WaitlistReconciliationResolveResult = result.data;
      setNotice(
        `Recorded reconciliation action ${resolved.event.action}; resulting status ${resolved.event.resultingStatus}.`,
      );
      setReason("");
      setProviderMessageId("");
      await onResolved?.();
    } catch {
      setError("Failed to resolve reconciliation.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_-16px_rgba(23,23,23,0.14)]">
      <div className="border-b border-border px-4 py-4 sm:px-5 lg:px-6">
        <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
          Reconciliation
        </p>
        <h2 className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground">
          Manual reconciliation and audit history
        </h2>
        <p className="mt-0.5 text-caption text-muted-foreground">
          Ambiguous provider outcomes are never resent automatically. Resolutions
          require authoritative evidence, an explicit reason, and are permanently
          audited.
        </p>
      </div>
      <div className="space-y-4 p-4 sm:p-5 lg:p-6">
        {isReconciliationRequired ? (
          <div className="space-y-3 rounded-lg border border-border bg-surface/40 p-3.5">
            <label className="block text-caption font-semibold text-foreground">
              Resolution action
              <select
                className="mt-1 w-full rounded-lg border border-border bg-white px-3 py-2 text-small"
                value={action}
                onChange={(event) =>
                  setAction(
                    event.target.value as
                      | "CONFIRM_PROVIDER_ACCEPTED"
                      | "CONFIRM_NOT_ACCEPTED"
                      | "KEEP_BLOCKED",
                  )
                }
                disabled={busy}
              >
                {Object.entries(ACTION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-caption font-semibold text-foreground">
              Evidence / reason (required)
              <textarea
                className="mt-1 min-h-[76px] w-full rounded-lg border border-border bg-white px-3 py-2 text-small"
                value={reason}
                maxLength={500}
                onChange={(event) => setReason(event.target.value)}
                disabled={busy}
                placeholder="Describe the authoritative provider evidence and decision."
              />
            </label>
            <label className="block text-caption font-semibold text-foreground">
              Provider message ID (required to confirm acceptance when not already
              stored)
              <Input
                className="mt-1"
                value={providerMessageId}
                onChange={(event) => setProviderMessageId(event.target.value)}
                disabled={busy}
                placeholder="Provider email/message ID from authoritative evidence"
              />
            </label>
            <Button
              type="button"
              onClick={() => void handleSubmit()}
              disabled={busy || reason.trim().length < 8}
              aria-busy={busy}
            >
              {busy ? "Recording reconciliation…" : "Record reconciliation action"}
            </Button>
            {error ? (
              <p role="alert" className="text-small text-admin-danger">
                {error}
              </p>
            ) : null}
            {notice ? (
              <p role="status" className="text-small text-admin-success">
                {notice}
              </p>
            ) : null}
          </div>
        ) : null}

        {events.length > 0 ? (
          <div>
            <h3 className="text-small font-semibold text-foreground">
              Immutable reconciliation history
            </h3>
            <ul className="mt-2 space-y-2">
              {events.map((event) => (
                <li
                  key={event.id}
                  className="rounded-lg border border-border/70 bg-surface/30 px-3 py-2 text-caption text-muted-foreground"
                >
                  <p className="font-semibold text-foreground">
                    {formatWaitlistTimestamp(event.createdAt)} · {event.action}
                  </p>
                  <p className="break-words">Reason: {event.reason}</p>
                  <p>
                    Actor:{" "}
                    <span className="break-all font-mono">{event.actorUserId}</span>
                    {" · "}Previous: {event.previousStatus}
                    {event.previousErrorCode ? ` (${event.previousErrorCode})` : ""}
                    {" → "}Resulting: {event.resultingStatus}
                    {event.resultingErrorCode ? ` (${event.resultingErrorCode})` : ""}
                  </p>
                  {event.providerMessageId ? (
                    <p className="break-all font-mono">
                      Provider message ID: {event.providerMessageId}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {registration.confirmationDeliveryEvents.length > 0 ? (
          <div>
            <h3 className="text-small font-semibold text-foreground">
              Delivery event history
            </h3>
            <ul className="mt-2 space-y-1 text-caption text-muted-foreground">
              {registration.confirmationDeliveryEvents.map((event) => (
                <li key={event.id}>
                  {formatWaitlistTimestamp(event.occurredAt)} · {event.eventType} ·{" "}
                  {event.applied ? "applied" : "recorded (older/not applied)"}
                  {event.resultingDeliveryStatus
                    ? ` · ${event.resultingDeliveryStatus}`
                    : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </article>
  );
}
