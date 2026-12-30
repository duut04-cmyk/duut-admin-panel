"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import AdminContainer from "@/components/AdminContainer";
import AdminLoadErrorCallout from "@/components/AdminLoadErrorCallout";
import AdminPage from "@/components/AdminShell";
import { ADMIN_SHELL_CONTENT_PADDING } from "@/components/layout";
import type {
  ProviderCostReviewDetail,
  ProviderCostReviewFilter,
} from "@/data/providerCostReviewTypes";
import AdminCustomSelect from "@/ui/AdminCustomSelect";
import {
  fetchProviderCostReviewDetail,
  fetchProviderCostReviewQueue,
  postAdminCancel,
  postReconcileStatement,
  postResolveHold,
} from "./api";
import {
  createRequestGate,
  initialProviderCostReviewState,
  providerCostReviewReducer,
  runLatestRequest,
} from "./providerCostReviewState";

const PAGE_SIZE = 20;

const FILTER_OPTIONS: { value: ProviderCostReviewFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pending_cost", label: "Pending cost" },
  { value: "on_hold", label: "On hold" },
  { value: "cancel_processing", label: "Cancellation in progress" },
  { value: "cancelled", label: "Cancelled" },
  { value: "reconciled", label: "Reconciled / booked" },
];

function formatInr(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return `INR ${value.toFixed(2)}`;
}

function formatTimestamp(value: string | null | undefined): string {
  if (!value) return "—";
  const parsed = Date.parse(value);
  if (Number.isNaN(parsed)) return value;
  return new Date(parsed).toLocaleString();
}

function confirmationLabel(state: string): string {
  if (state === "CONFIRMED") return "Customer confirmed";
  if (state === "UNDER_REVIEW") return "Under review";
  return "Confirming (not confirmed)";
}

function refundDisplayLabel(
  state: ProviderCostReviewDetail["customerRefund"]["displayState"],
): string {
  switch (state) {
    case "COMPLETE":
      return "Refund complete";
    case "PENDING":
      return "Refund pending";
    case "FAILED":
      return "Refund failed";
    case "NOT_APPLICABLE":
      return "Refund not applicable";
    case "NO_RECORD":
      return "No refund record";
    case "NO_PAYMENT":
      return "No payment record";
    default:
      return state;
  }
}

export default function ProviderCostReviewPage() {
  const [state, dispatch] = useReducer(
    providerCostReviewReducer,
    initialProviderCostReviewState,
  );
  const [queueGate] = useState(createRequestGate);
  const [detailGate] = useState(createRequestGate);
  const mountedRef = useRef(true);

  const {
    filter,
    page,
    items,
    total,
    absorptionCapInr,
    loading,
    loadError,
    selectedBookingId,
    detail,
    detailLoading,
    detailError,
    queueRequestVersion,
    detailRequestVersion,
  } = state;

  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    "reconcile" | "resolve_hold" | "cancel" | null
  >(null);
  const [reasonInput, setReasonInput] = useState("");

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const requestVersion = queueRequestVersion;
    const currentFilter = filter;
    const currentPage = page;
    void runLatestRequest(
      queueGate,
      () =>
        fetchProviderCostReviewQueue({
          filter: currentFilter,
          page: currentPage,
          limit: PAGE_SIZE,
        }),
      (result) => {
        if (!result.success || !result.data) {
          dispatch({
            type: "QUEUE_LOAD_FAILURE",
            message: result.error ?? "Failed to load review queue.",
            requestVersion,
          });
          return;
        }
        dispatch({
          type: "QUEUE_LOAD_SUCCESS",
          data: result.data,
          requestVersion,
        });
      },
    );
    return () => {
      queueGate.invalidate();
    };
  }, [filter, page, queueGate, queueRequestVersion]);

  useEffect(() => {
    const bookingId = selectedBookingId;
    if (!bookingId) {
      return;
    }
    const requestVersion = detailRequestVersion;
    void runLatestRequest(
      detailGate,
      () => fetchProviderCostReviewDetail(bookingId),
      (result) => {
        if (!result.success || !result.data) {
          dispatch({
            type: "DETAIL_LOAD_FAILURE",
            message: result.error ?? "Failed to load detail.",
            requestVersion,
          });
          return;
        }
        dispatch({
          type: "DETAIL_LOAD_SUCCESS",
          data: result.data,
          requestVersion,
        });
      },
    );
    return () => {
      detailGate.invalidate();
    };
  }, [detailGate, detailRequestVersion, selectedBookingId]);

  function refreshAfterAction() {
    dispatch({ type: "ACTION_REFRESH_STARTED" });
  }

  async function confirmAction() {
    if (!detail || !pendingAction) return;
    setActionError(null);
    setActionMessage(null);
    const reason = reasonInput.trim();
    if (pendingAction === "resolve_hold" && reason.length < 8) {
      setActionError("Operator justification must be at least 8 characters.");
      return;
    }
    if (pendingAction === "reconcile" && reason.length < 3) {
      setActionError("Reconciliation reason must be at least 3 characters.");
      return;
    }
    if (pendingAction === "cancel" && reason.length < 8) {
      setActionError("Cancellation note must be at least 8 characters.");
      return;
    }

    try {
      if (pendingAction === "reconcile") {
        const result = await postReconcileStatement({
          bookingId: detail.bookingId,
          reason,
        });
        if (!mountedRef.current) return;
        if (!result.success) {
          setActionError(result.error ?? "Reconciliation failed.");
          return;
        }
        setActionMessage(
          "Statement reconciliation request completed. Review updated state.",
        );
      }
      if (pendingAction === "resolve_hold") {
        const result = await postResolveHold({
          bookingId: detail.bookingId,
          reason,
        });
        if (!mountedRef.current) return;
        if (!result.success) {
          setActionError(result.error ?? "Hold resolution failed.");
          return;
        }
        setActionMessage("Hold resolved with audited operator approval.");
      }
      if (pendingAction === "cancel") {
        const result = await postAdminCancel({
          deliveryId: detail.deliveryId,
          reasonCode: "OTHER",
          reasonMessage: reason,
        });
        if (!mountedRef.current) return;
        if (!result.success) {
          setActionError(result.error ?? "Cancellation failed.");
          return;
        }
        setActionMessage(
          "Cancellation request submitted. Verify provider outcome and customer refund status separately.",
        );
      }
      if (!mountedRef.current) return;
      setPendingAction(null);
      setReasonInput("");
      refreshAfterAction();
    } catch {
      if (mountedRef.current) {
        setActionError("Unexpected error while performing the action.");
      }
    }
  }

  return (
    <AdminPage
      title="Provider cost review"
      subtitle="Shiprocket post-AWB cost and tracking operations."
    >
      <AdminContainer className={ADMIN_SHELL_CONTENT_PADDING}>
        <section className="space-y-4">
          <header className="space-y-1">
            <h1 className="text-title font-semibold">Provider Cost Review</h1>
            <p className="text-small text-muted-foreground">
              Inspect Shiprocket bookings in PENDING_COST or HOLD. Customer booking is
              not confirmed until cost reconciliation completes. Configured absorption
              cap:{" "}
              <span className="font-medium text-foreground">
                {absorptionCapInr == null
                  ? "unavailable (fail closed)"
                  : formatInr(absorptionCapInr)}
              </span>
            </p>
          </header>

          <div className="flex flex-wrap items-center gap-3">
            <AdminCustomSelect
              label="Filter"
              value={filter}
              onChange={(value) => {
                dispatch({
                  type: "FILTER_CHANGED",
                  filter: value as ProviderCostReviewFilter,
                });
              }}
              options={FILTER_OPTIONS}
            />
          </div>

          {loadError ? (
            <AdminLoadErrorCallout
              title="Could not load review queue"
              onRetry={() => dispatch({ type: "QUEUE_RETRY" })}
            >
              {loadError}
            </AdminLoadErrorCallout>
          ) : null}

          {!loadError ? (
            <div className="overflow-x-auto rounded-lg border border-border bg-card">
              <table className="min-w-full text-left text-small">
                <thead className="border-b border-border bg-muted/40 text-caption text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Delivery</th>
                    <th className="px-3 py-2">Booking</th>
                    <th className="px-3 py-2">Customer state</th>
                    <th className="px-3 py-2">Variance</th>
                    <th className="px-3 py-2">AWB</th>
                    <th className="px-3 py-2">Latest tracking</th>
                    <th className="px-3 py-2">Cancel</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td className="px-3 py-6 text-muted-foreground" colSpan={7}>
                        Loading review queue…
                      </td>
                    </tr>
                  ) : items.length === 0 ? (
                    <tr>
                      <td className="px-3 py-6 text-muted-foreground" colSpan={7}>
                        No Shiprocket provider-cost items match this filter.
                      </td>
                    </tr>
                  ) : (
                    items.map((item) => (
                      <tr
                        key={item.bookingId}
                        className={`border-b border-border/60 hover:bg-muted/30 ${
                          selectedBookingId === item.bookingId ? "bg-muted/40" : ""
                        }`}
                      >
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            className="font-medium text-primary underline-offset-2 hover:underline"
                            onClick={() =>
                              dispatch({
                                type: "SELECT_BOOKING",
                                bookingId: item.bookingId,
                              })
                            }
                          >
                            {item.deliveryReference}
                          </button>
                          <div className="text-caption text-muted-foreground">
                            {item.deliveryStatus} · {item.reviewAgeMinutes}m pending
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          <div>{item.bookingStatus}</div>
                          <div className="text-caption text-muted-foreground">
                            {item.absorptionDecision ?? "—"}
                          </div>
                        </td>
                        <td className="px-3 py-2">
                          {confirmationLabel(item.customerConfirmationState)}
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {formatInr(item.varianceInr)}
                        </td>
                        <td className="px-3 py-2 font-mono text-caption">
                          {item.awbCode ?? "—"}
                        </td>
                        <td className="px-3 py-2">
                          {item.latestTracking ? (
                            <>
                              <div>{item.latestTracking.providerStatus ?? "—"}</div>
                              <div className="text-caption text-muted-foreground">
                                {item.latestTracking.source ?? "—"} ·{" "}
                                {formatTimestamp(item.latestTracking.receivedAt)}
                                {item.latestTracking.preConfirmationObservation
                                  ? " · pre-confirm"
                                  : ""}
                              </div>
                            </>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {item.cancellationProcessing
                            ? "PROCESSING"
                            : (item.cancellation?.status ?? "—")}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : null}

          {!loadError ? (
            <div className="flex items-center justify-between text-small">
              <span className="text-muted-foreground">
                Page {page} of {totalPages} · {total} total
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="rounded border border-border px-3 py-1 disabled:opacity-50"
                  disabled={page <= 1 || loading}
                  onClick={() =>
                    dispatch({
                      type: "PAGE_CHANGED",
                      page: Math.max(1, page - 1),
                    })
                  }
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="rounded border border-border px-3 py-1 disabled:opacity-50"
                  disabled={page >= totalPages || loading}
                  onClick={() => dispatch({ type: "PAGE_CHANGED", page: page + 1 })}
                >
                  Next
                </button>
              </div>
            </div>
          ) : null}

          {selectedBookingId ? (
            <section className="rounded-lg border border-border bg-card p-4">
              <h2 className="text-heading font-semibold">Operational detail</h2>
              {detailLoading ? (
                <p className="mt-2 text-small text-muted-foreground">Loading detail…</p>
              ) : null}
              {detailError ? (
                <AdminLoadErrorCallout
                  title="Could not load operational detail"
                  onRetry={() => dispatch({ type: "DETAIL_RETRY" })}
                >
                  {detailError}
                </AdminLoadErrorCallout>
              ) : null}
              {detail ? (
                <div className="mt-3 space-y-4">
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-small text-amber-900">
                    {detail.customerConfirmationState === "CONFIRMED"
                      ? "Customer booking is confirmed."
                      : "Provider operational status — customer booking not yet confirmed"}
                  </p>

                  <dl className="grid gap-2 text-small sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">Shiprocket order</dt>
                      <dd className="font-mono">{detail.shiprocketOrderId ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Shipment</dt>
                      <dd className="font-mono">{detail.shipmentId ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">AWB</dt>
                      <dd className="font-mono">{detail.awbCode ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Quoted courier</dt>
                      <dd>{detail.quotedCourierName ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Assigned courier</dt>
                      <dd>{detail.assignedCourierName ?? "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Customer payable</dt>
                      <dd className="tabular-nums">
                        {formatInr(detail.customerApprovedQuoteInr)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Provider freight</dt>
                      <dd className="tabular-nums">
                        {formatInr(detail.actualProviderFreightInr)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Variance / cap</dt>
                      <dd className="tabular-nums">
                        {formatInr(detail.varianceInr)} /{" "}
                        {formatInr(detail.absorptionCapInr)}
                      </dd>
                    </div>
                  </dl>

                  <section className="rounded-md border border-border/80 p-3">
                    <h3 className="text-small font-semibold">
                      Customer Cashfree refund
                    </h3>
                    <p className="mt-1 text-caption text-muted-foreground">
                      {detail.customerRefund.shiprocketFreightNote}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-border px-2 py-0.5 text-caption font-medium">
                        {refundDisplayLabel(detail.customerRefund.displayState)}
                      </span>
                      {detail.customerRefund.prepaid ? (
                        <span className="text-caption text-muted-foreground">
                          Prepaid customer payment
                        </span>
                      ) : (
                        <span className="text-caption text-muted-foreground">
                          Not prepaid
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-small">{detail.customerRefund.summary}</p>
                    <dl className="mt-3 grid gap-2 text-small sm:grid-cols-2">
                      <div>
                        <dt className="text-muted-foreground">Payment amount</dt>
                        <dd className="tabular-nums">
                          {formatInr(detail.customerRefund.paymentAmountInr)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Payment status</dt>
                        <dd>{detail.customerRefund.paymentStatus ?? "—"}</dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Paid at</dt>
                        <dd>{formatTimestamp(detail.customerRefund.paidAt)}</dd>
                      </div>
                      {detail.customerRefund.latestRefund ? (
                        <>
                          <div>
                            <dt className="text-muted-foreground">
                              Latest refund amount
                            </dt>
                            <dd className="tabular-nums">
                              {formatInr(detail.customerRefund.latestRefund.amountInr)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Refund status</dt>
                            <dd>{detail.customerRefund.latestRefund.status}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Refund requested</dt>
                            <dd>
                              {formatTimestamp(
                                detail.customerRefund.latestRefund.requestedAt,
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Refund updated</dt>
                            <dd>
                              {formatTimestamp(
                                detail.customerRefund.latestRefund.updatedAt,
                              )}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">
                              Cashfree refund id
                            </dt>
                            <dd className="font-mono text-caption">
                              {detail.customerRefund.latestRefund.gatewayRefundId ??
                                "—"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">
                              Cashfree reference
                            </dt>
                            <dd className="font-mono text-caption">
                              {detail.customerRefund.latestRefund
                                .gatewayRefundReference ?? "—"}
                            </dd>
                          </div>
                          {detail.customerRefund.latestRefund.failureDetail ? (
                            <div className="sm:col-span-2">
                              <dt className="text-muted-foreground">
                                Pending / failure detail
                              </dt>
                              <dd>
                                {detail.customerRefund.latestRefund.failureDetail}
                              </dd>
                            </div>
                          ) : null}
                        </>
                      ) : null}
                    </dl>
                    {detail.customerRefund.refunds.length > 1 ? (
                      <ul className="mt-3 space-y-2">
                        <li className="text-caption font-medium text-muted-foreground">
                          All refund rows
                        </li>
                        {detail.customerRefund.refunds.map((refund) => (
                          <li
                            key={refund.id}
                            className="rounded border border-border/60 px-2 py-1 text-caption"
                          >
                            {refund.status} · {formatInr(refund.amountInr)} · requested{" "}
                            {formatTimestamp(refund.requestedAt)}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </section>

                  {detail.providerCostAuditHistory.length > 0 ? (
                    <section>
                      <h3 className="text-small font-semibold">
                        Provider cost audit history
                      </h3>
                      <ol className="mt-2 space-y-2">
                        {detail.providerCostAuditHistory.map((entry, index) => (
                          <li
                            key={`${entry.at}-${index}`}
                            className="rounded border border-border/70 px-3 py-2 text-small"
                          >
                            <div className="font-medium">
                              {entry.decision} · {entry.source}
                            </div>
                            <div className="text-caption text-muted-foreground">
                              {formatTimestamp(entry.at)}
                              {entry.operatorUserId
                                ? ` · operator ${entry.operatorUserId}`
                                : ""}
                            </div>
                            <div className="mt-1 text-caption">
                              Quoted {entry.quotedProviderCost ?? "—"} · actual{" "}
                              {entry.actualProviderCost ?? "—"} · variance{" "}
                              {entry.variance ?? "—"} · absorbed{" "}
                              {entry.absorptionAmount ?? "—"}
                            </div>
                            {entry.holdReason ? (
                              <div className="text-caption text-amber-900">
                                Hold: {entry.holdReason}
                              </div>
                            ) : null}
                            {entry.note ? (
                              <div className="text-caption text-muted-foreground">
                                {entry.note}
                              </div>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    </section>
                  ) : null}

                  {actionMessage ? (
                    <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-small text-emerald-900">
                      {actionMessage}
                    </p>
                  ) : null}
                  {actionError ? (
                    <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-small text-red-900">
                      {actionError}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="rounded bg-primary px-3 py-1.5 text-small text-primary-foreground disabled:opacity-50"
                      disabled={!detail.actions.reconcileFromStatement.available}
                      title={detail.actions.reconcileFromStatement.reason ?? undefined}
                      onClick={() => {
                        setPendingAction("reconcile");
                        setReasonInput("");
                      }}
                    >
                      Reconcile from statement
                    </button>
                    <button
                      type="button"
                      className="rounded border border-border px-3 py-1.5 text-small disabled:opacity-50"
                      disabled={!detail.actions.resolveHold.available}
                      title={detail.actions.resolveHold.reason ?? undefined}
                      onClick={() => {
                        setPendingAction("resolve_hold");
                        setReasonInput("");
                      }}
                    >
                      Resolve hold (audited)
                    </button>
                    <button
                      type="button"
                      className="rounded border border-red-300 px-3 py-1.5 text-small text-red-800 disabled:opacity-50"
                      disabled={!detail.actions.adminCancel.available}
                      title={detail.actions.adminCancel.reason ?? undefined}
                      onClick={() => {
                        setPendingAction("cancel");
                        setReasonInput("");
                      }}
                    >
                      Admin cancel (Shiprocket)
                    </button>
                  </div>

                  {pendingAction ? (
                    <div className="space-y-2 rounded-md border border-border p-3">
                      <p className="text-small font-medium">
                        {pendingAction === "reconcile"
                          ? "Confirm statement reconciliation"
                          : pendingAction === "resolve_hold"
                            ? "Confirm audited exception resolution"
                            : "Confirm admin cancellation"}
                      </p>
                      <p className="text-caption text-muted-foreground">
                        {pendingAction === "reconcile"
                          ? "This reads Shiprocket statement data and may update local cost state. It does not capture or refund customer payments."
                          : pendingAction === "resolve_hold"
                            ? "This approves above-cap absorption using the configured backend cap. Customer payable does not change."
                            : "This contacts Shiprocket to cancel. Pickup or in-transit progression may cause rejection. Do not retry automatically on UNKNOWN."}
                      </p>
                      <label className="block text-small">
                        <span className="text-muted-foreground">Operator reason</span>
                        <textarea
                          className="mt-1 w-full rounded border border-border p-2 text-small"
                          rows={3}
                          value={reasonInput}
                          onChange={(event) => setReasonInput(event.target.value)}
                        />
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className="rounded bg-primary px-3 py-1.5 text-small text-primary-foreground"
                          onClick={() => void confirmAction()}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className="rounded border border-border px-3 py-1.5 text-small"
                          onClick={() => {
                            setPendingAction(null);
                            setReasonInput("");
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}

                  <div>
                    <h3 className="text-small font-semibold">Tracking history</h3>
                    <ul className="mt-2 space-y-2">
                      {detail.trackingHistory.length === 0 ? (
                        <li className="text-small text-muted-foreground">
                          No tracking observations yet.
                        </li>
                      ) : (
                        detail.trackingHistory.map((point) => (
                          <li
                            key={point.id}
                            className="rounded border border-border/70 px-3 py-2 text-small"
                          >
                            <div className="font-medium">
                              {point.providerStatus ??
                                point.normalizedStatus ??
                                "Status update"}
                            </div>
                            <div className="text-caption text-muted-foreground">
                              {point.source} · received{" "}
                              {formatTimestamp(point.receivedAt)}
                            </div>
                            {point.preConfirmationObservation ? (
                              <div className="text-caption text-amber-800">
                                Provider operational status — customer booking not yet
                                confirmed
                              </div>
                            ) : null}
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                </div>
              ) : null}
            </section>
          ) : null}
        </section>
      </AdminContainer>
    </AdminPage>
  );
}
