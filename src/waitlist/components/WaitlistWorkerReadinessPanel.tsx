import type {
  PaginatedWaitlistUnmatchedWebhookEvents,
  WaitlistQueueSnapshot,
  WaitlistReadinessSnapshot,
  WaitlistWorkerReadiness,
  WaitlistWorkerState,
} from "@/data/waitlistTypes";
import { formatWaitlistTimestamp } from "../waitlistStatus";

function workerStateLabel(state: WaitlistWorkerState): string {
  switch (state) {
    case "ready":
      return "Ready";
    case "disabled":
      return "Disabled";
    case "unhealthy":
      return "Unhealthy";
  }
}

function workerStateClass(state: WaitlistWorkerState): string {
  switch (state) {
    case "ready":
      return "text-admin-success";
    case "disabled":
      return "text-muted-foreground";
    case "unhealthy":
      return "text-admin-danger";
  }
}

function overallStatusLabel(status: WaitlistReadinessSnapshot["status"]): string {
  switch (status) {
    case "ready":
      return "Ready";
    case "degraded":
      return "Degraded";
    case "not_ready":
      return "Not ready";
  }
}

function overallStatusClass(status: WaitlistReadinessSnapshot["status"]): string {
  switch (status) {
    case "ready":
      return "text-admin-success";
    case "degraded":
      return "text-admin-warning";
    case "not_ready":
      return "text-admin-danger";
  }
}

function WorkerCard({
  title,
  note,
  worker,
  queue,
}: {
  title: string;
  note: string;
  worker: WaitlistWorkerReadiness;
  queue: WaitlistQueueSnapshot;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-small font-semibold text-foreground">{title}</h3>
          <p className="mt-0.5 text-caption text-muted-foreground">{note}</p>
        </div>
        <span
          className={`text-caption font-bold uppercase tracking-wide ${workerStateClass(worker.state)}`}
        >
          {workerStateLabel(worker.state)}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-small">
        <div>
          <dt className="text-caption text-muted-foreground">Requested enabled</dt>
          <dd className="mt-0.5 font-medium">
            {worker.requestedEnabled ? "Yes" : "No"}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Configured</dt>
          <dd className="mt-0.5 font-medium">{worker.configured ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Started</dt>
          <dd className="mt-0.5 font-medium">{worker.started ? "Yes" : "No"}</dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Reason</dt>
          <dd className="mt-0.5 break-words font-medium">{worker.reason}</dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Last cycle</dt>
          <dd className="mt-0.5 font-medium">
            {formatWaitlistTimestamp(worker.lastCycleAt)} · {worker.lastCycleStatus}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Last success / failure</dt>
          <dd className="mt-0.5 font-medium">
            {formatWaitlistTimestamp(worker.lastSuccessfulCycleAt)} /{" "}
            {formatWaitlistTimestamp(worker.lastFailedCycleAt)}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Max attempts</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{worker.maxAttempts}</dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Queue pending</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{queue.pendingCount}</dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Failed / stale</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {queue.failedCount} / {queue.staleSendingCount}
          </dd>
        </div>
      </dl>
    </article>
  );
}

function DirectConfirmationDeliveryCard({
  readiness,
}: {
  readiness: WaitlistReadinessSnapshot;
}) {
  return (
    <article className="min-w-0 rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="text-small font-semibold text-foreground">
            Direct confirmation delivery
          </h3>
          <p className="mt-0.5 text-caption text-muted-foreground">
            Confirmation email is sent directly from the registration API request path;
            no background confirmation worker is required.
          </p>
        </div>
        <span className="text-caption font-bold uppercase tracking-wide text-admin-success">
          Direct
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-small">
        <div>
          <dt className="text-caption text-muted-foreground">Mode</dt>
          <dd className="mt-0.5 font-medium">Synchronous API delivery</dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Provider</dt>
          <dd className="mt-0.5 font-medium">
            {readiness.directEmailDelivery.provider === "resend" ? "Resend" : "Unknown"}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">
            Confirmation worker required
          </dt>
          <dd className="mt-0.5 font-medium">No</dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Pending outcomes</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {readiness.queues.confirmationEmail.pendingCount}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Provider accepted</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {readiness.queues.confirmationEmail.providerAcceptedCount}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted-foreground">Failed</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {readiness.queues.confirmationEmail.failedCount}
          </dd>
        </div>
      </dl>
    </article>
  );
}

export default function WaitlistWorkerReadinessPanel({
  readiness,
  unmatchedWebhookEvents,
  unmatchedWebhookEventsError,
}: {
  readiness: WaitlistReadinessSnapshot;
  unmatchedWebhookEvents?: PaginatedWaitlistUnmatchedWebhookEvents | null;
  unmatchedWebhookEventsError?: string | null;
}) {
  return (
    <section aria-labelledby="waitlist-worker-readiness-heading" className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
            Delivery operations
          </p>
          <h2
            id="waitlist-worker-readiness-heading"
            className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground"
          >
            Email delivery readiness
          </h2>
          <p className="mt-0.5 text-caption text-muted-foreground">
            Direct confirmation delivery is synchronous; campaign sends run immediately
            from authenticated admin actions. Background workers are retired.
          </p>
        </div>
        <div className="text-right">
          <p className="text-caption text-muted-foreground">Overall readiness</p>
          <p
            className={`text-small font-bold uppercase tracking-wide ${overallStatusClass(readiness.status)}`}
          >
            {overallStatusLabel(readiness.status)}
          </p>
          <p className="mt-0.5 text-caption text-muted-foreground">
            Checked {formatWaitlistTimestamp(readiness.checkedAt)}
          </p>
        </div>
      </div>
      {readiness.blockingReasons.length > 0 || readiness.warnings.length > 0 ? (
        <div className="space-y-1 rounded-lg border border-border bg-surface/40 px-3.5 py-2.5 text-caption text-muted-foreground">
          {readiness.blockingReasons.length > 0 ? (
            <p>
              <span className="font-semibold text-foreground">Blocking: </span>
              {readiness.blockingReasons.join(", ")}
            </p>
          ) : null}
          {readiness.warnings.length > 0 ? (
            <p>
              <span className="font-semibold text-foreground">Warnings: </span>
              {readiness.warnings.join(", ")}
            </p>
          ) : null}
        </div>
      ) : null}
      <div className="grid min-w-0 gap-3 lg:grid-cols-2">
        <DirectConfirmationDeliveryCard readiness={readiness} />
        <WorkerCard
          title="Campaign worker (retired)"
          note="No background worker runs. Campaign recipients are delivered immediately by admin start/retry actions."
          worker={readiness.workers.campaign}
          queue={readiness.queues.campaignRecipients}
        />
      </div>
      <div className="rounded-lg border border-border bg-white px-3.5 py-3">
        <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
          Confirmation email audit counters
        </p>
        <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-caption sm:grid-cols-4">
          {[
            ["Retrying", readiness.queues.confirmationEmail.retryingCount],
            [
              "Reconciliation required",
              readiness.queues.confirmationEmail.reconciliationRequiredCount,
            ],
            [
              "Approaching deadline",
              readiness.queues.confirmationEmail.approachingIdempotencyDeadlineCount,
            ],
            [
              "Idempotency window expired",
              readiness.queues.confirmationEmail.expiredIdempotencyWindowCount,
            ],
            ["Eligible pending", readiness.queues.confirmationEmail.eligibleCount],
            [
              "Ineligible / expired",
              readiness.queues.confirmationEmail.ineligibleOrExpiredCount,
            ],
            [
              "Scheduled not due",
              readiness.queues.confirmationEmail.scheduledNotDueCount,
            ],
            [
              "Blocked by legacy rollout",
              readiness.queues.confirmationEmail.blockedByRolloutCount,
            ],
            [
              "Blocked by legacy worker",
              readiness.queues.confirmationEmail.blockedByWorkerCount,
            ],
            ["Legacy claimable now", readiness.queues.confirmationEmail.claimableCount],
            [
              "Provider accepted",
              readiness.queues.confirmationEmail.providerAcceptedCount,
            ],
            ["Delivered", readiness.queues.confirmationEmail.deliveredCount],
            [
              "Delivery issues",
              readiness.queues.confirmationEmail.deliveryProblemCount,
            ],
            [
              "Unmatched webhook events",
              readiness.queues.confirmationEmail.unmatchedDeliveryEventCount ?? 0,
            ],
          ].map(([label, value]) => (
            <div key={String(label)}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-medium tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {unmatchedWebhookEventsError ? (
        <p role="alert" className="text-caption text-admin-warning">
          {unmatchedWebhookEventsError}
        </p>
      ) : unmatchedWebhookEvents && unmatchedWebhookEvents.items.length > 0 ? (
        <div className="rounded-lg border border-border bg-white px-3.5 py-3">
          <p className="text-caption font-semibold uppercase tracking-wide text-muted-foreground">
            Unmatched webhook events requiring reconciliation
          </p>
          <ul className="mt-2 space-y-1 text-caption text-muted-foreground">
            {unmatchedWebhookEvents.items.map((event) => (
              <li key={event.id} className="break-words">
                {formatWaitlistTimestamp(event.occurredAt)} · {event.eventType} ·
                provider email ID{" "}
                <span className="font-mono">{event.providerEmailId ?? "—"}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
