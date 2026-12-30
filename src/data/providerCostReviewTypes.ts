export type ProviderCostReviewFilter =
  "all" | "pending_cost" | "on_hold" | "cancel_processing" | "cancelled" | "reconciled";

export type ProviderCostReviewTrackingSnapshot = {
  providerStatus: string | null;
  normalizedStatus: string | null;
  receivedAt: string | null;
  providerTimestamp: string | null;
  source: "PROVIDER_POLL" | "PROVIDER_WEBHOOK" | null;
  preConfirmationObservation: boolean;
};

export type ProviderCostReviewQueueItem = {
  bookingId: string;
  deliveryId: string;
  deliveryReference: string;
  deliveryStatus: string;
  createdAt: string;
  updatedAt: string;
  reviewAgeMinutes: number;
  customerConfirmationState: "CONFIRMED" | "CONFIRMING" | "UNDER_REVIEW";
  providerCode: string;
  providerName: string;
  bookingStatus: string;
  absorptionDecision: string | null;
  holdReason: string | null;
  customerApprovedQuoteInr: number | null;
  quotedProviderCostInr: number | null;
  actualProviderFreightInr: number | null;
  varianceInr: number | null;
  absorptionCapInr: number | null;
  shiprocketOrderId: string | null;
  shipmentId: string | null;
  awbCode: string | null;
  quotedCourierName: string | null;
  assignedCourierName: string | null;
  latestTracking: ProviderCostReviewTrackingSnapshot | null;
  cancellation: {
    id: string;
    status: string;
    reasonCode: string;
    failureCode: string | null;
    failureMessage: string | null;
    cancelledAt: string | null;
    requestedAt: string;
    updatedAt: string;
  } | null;
  cancellationProcessing: boolean;
  queueBucket: string;
};

export type ProviderCostReviewQueueResponse = {
  items: ProviderCostReviewQueueItem[];
  page: number;
  limit: number;
  total: number;
  filter: ProviderCostReviewFilter;
  absorptionCapInr: number | null;
};

export type ProviderCostAdminActionAvailability = {
  available: boolean;
  reason: string | null;
};

export type ProviderCostReviewRefundDisplayState =
  "COMPLETE" | "PENDING" | "FAILED" | "NOT_APPLICABLE" | "NO_RECORD" | "NO_PAYMENT";

export type ProviderCostReviewRefundSnapshot = {
  id: string;
  amountInr: number;
  currency: string;
  status: string;
  reasonCode: string | null;
  reason: string | null;
  gatewayRefundId: string | null;
  gatewayRefundReference: string | null;
  requestedAt: string;
  updatedAt: string;
  processedAt: string | null;
  failureDetail: string | null;
};

export type ProviderCostReviewCustomerRefund = {
  displayState: ProviderCostReviewRefundDisplayState;
  prepaid: boolean;
  paymentAmountInr: number | null;
  paymentStatus: string | null;
  paidAt: string | null;
  refunds: ProviderCostReviewRefundSnapshot[];
  latestRefund: ProviderCostReviewRefundSnapshot | null;
  summary: string;
  shiprocketFreightNote: string;
};

export type ProviderCostReviewAuditHistoryItem = {
  at: string;
  source: string;
  decision: string;
  quotedProviderCost: string;
  actualProviderCost: string | null;
  variance: string | null;
  absorptionAmount: string | null;
  holdReason: string | null;
  note: string | null;
  operatorUserId: string | null;
};

export type ProviderCostReviewDetail = ProviderCostReviewQueueItem & {
  providerCostSource: string | null;
  providerCostVerifiedAt: string | null;
  absorbedAmountInr: number | null;
  providerCostAudit: Array<Record<string, unknown>> | null;
  providerCostAuditHistory: ProviderCostReviewAuditHistoryItem[];
  customerRefund: ProviderCostReviewCustomerRefund;
  trackingHistory: Array<{
    id: string;
    providerStatus: string | null;
    normalizedStatus: string | null;
    receivedAt: string;
    providerTimestamp: string | null;
    source: string;
    preConfirmationObservation: boolean;
    trackingUrl: string | null;
  }>;
  cancellationPath: string | null;
  actions: {
    reconcileFromStatement: ProviderCostAdminActionAvailability;
    resolveHold: ProviderCostAdminActionAvailability;
    adminCancel: ProviderCostAdminActionAvailability;
  };
};
