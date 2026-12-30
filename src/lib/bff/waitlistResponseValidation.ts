import type {
  PaginatedWaitlistCampaigns,
  PaginatedWaitlistRegistrations,
  WaitlistCampaignDetail,
  WaitlistCampaignDetailResponse,
  WaitlistCampaignRecipient,
  WaitlistCampaignRetryFailedResult,
  WaitlistCampaignStartResult,
  WaitlistCampaignStatus,
  WaitlistCampaignSummary,
  WaitlistConfirmationDeliveryStatus,
  WaitlistConfirmationEmailDisplayState,
  WaitlistConfirmationEmailFailureClassification,
  WaitlistConfirmationEmailRecoveryResult,
  WaitlistConfirmationEmailRetryResult,
  WaitlistConfirmationQueueSnapshot,
  WaitlistConfirmationReconciliationAction,
  WaitlistEligibilityStatus,
  WaitlistEmailDeliveryStatus,
  WaitlistReconciliationEvent,
  WaitlistDeliveryEvent,
  WaitlistReconciliationResolveResult,
  WaitlistPolicySnapshot,
  WaitlistQueueSnapshot,
  WaitlistReadinessSnapshot,
  WaitlistUnmatchedWebhookEvent,
  PaginatedWaitlistUnmatchedWebhookEvents,
  WaitlistWorkerReadiness,
  WaitlistWorkerReadinessReason,
  WaitlistWorkerState,
  WaitlistPromotionPolicyStatus,
  WaitlistRegistrationDeleteResult,
  WaitlistRegistrationDetail,
  WaitlistRegistrationListItem,
  WaitlistRegistrationStatus,
  WaitlistStats,
  WaitlistOperationalSettingsSnapshot,
} from "@/data/waitlistTypes";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/;

const REGISTRATION_STATUSES: readonly WaitlistRegistrationStatus[] = [
  "REGISTERED",
  "UNSUBSCRIBED",
];
const ELIGIBILITY_STATUSES: readonly WaitlistEligibilityStatus[] = [
  "ELIGIBLE",
  "INELIGIBLE",
];
const PROMOTION_POLICY_STATUSES: readonly WaitlistPromotionPolicyStatus[] = [
  "CURRENT_POLICY",
  "HISTORICAL_STORED",
];
const EMAIL_DELIVERY_STATUSES: readonly WaitlistEmailDeliveryStatus[] = [
  "PENDING",
  "SENDING",
  "SENT",
  "FAILED",
];
const EMAIL_DISPLAY_STATES: readonly WaitlistConfirmationEmailDisplayState[] = [
  "PENDING",
  "PROCESSING",
  "SENDING",
  "RETRYING",
  "SENT",
  "FAILED",
  "ACTION_REQUIRED",
  "RECONCILIATION_REQUIRED",
];
const DELIVERY_STATUSES: readonly WaitlistConfirmationDeliveryStatus[] = [
  "UNKNOWN",
  "ACCEPTED",
  "DELIVERED",
  "DELIVERY_DELAYED",
  "BOUNCED",
  "COMPLAINED",
  "SUPPRESSED",
  "FAILED",
];
const RECONCILIATION_ACTIONS: readonly WaitlistConfirmationReconciliationAction[] = [
  "CONFIRM_PROVIDER_ACCEPTED",
  "CONFIRM_NOT_ACCEPTED",
  "KEEP_BLOCKED",
];
const EMAIL_FAILURE_CLASSIFICATIONS: readonly WaitlistConfirmationEmailFailureClassification[] =
  ["RETRYABLE", "PERMANENT", "AMBIGUOUS", "ELIGIBILITY"];
const WORKER_STATES: readonly WaitlistWorkerState[] = [
  "ready",
  "disabled",
  "unhealthy",
];
const WORKER_READINESS_REASONS: readonly WaitlistWorkerReadinessReason[] = [
  "disabled",
  "missing_configuration",
  "not_started",
  "running",
  "stopped",
  "failed",
];
const WORKER_LAST_CYCLE_STATUSES = ["never", "ok", "failed"] as const;
const READINESS_STATUSES: readonly WaitlistReadinessSnapshot["status"][] = [
  "ready",
  "degraded",
  "not_ready",
];
const DIRECT_EMAIL_DELIVERY_MODES = ["direct"] as const;
const DIRECT_EMAIL_DELIVERY_PROVIDERS = ["resend"] as const;
const CAMPAIGN_STATUSES: readonly WaitlistCampaignStatus[] = [
  "QUEUED",
  "RUNNING",
  "COMPLETED",
  "COMPLETED_WITH_FAILURES",
  "FAILED",
];

function invalidWaitlistPayload(): never {
  throw new Error("Invalid waitlist backend payload.");
}

function expectRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    invalidWaitlistPayload();
  }
  return value as Record<string, unknown>;
}

function expectString(value: unknown): string {
  if (typeof value !== "string") invalidWaitlistPayload();
  return value;
}

function expectNullableString(value: unknown): string | null {
  if (value === null || typeof value === "string") return value;
  invalidWaitlistPayload();
}

function expectUuid(value: unknown): string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    invalidWaitlistPayload();
  }
  return value;
}

function expectIsoTimestamp(value: unknown): string {
  if (
    typeof value !== "string" ||
    !ISO_TIMESTAMP_PATTERN.test(value) ||
    Number.isNaN(Date.parse(value))
  ) {
    invalidWaitlistPayload();
  }
  return value;
}

function expectNullableIsoTimestamp(value: unknown): string | null {
  if (value === null) return null;
  return expectIsoTimestamp(value);
}

function expectBoolean(value: unknown): boolean {
  if (typeof value !== "boolean") invalidWaitlistPayload();
  return value;
}

function expectNonNegativeInteger(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    invalidWaitlistPayload();
  }
  return value;
}

function expectPositiveInteger(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    invalidWaitlistPayload();
  }
  return value;
}

function expectFiniteNumber(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    invalidWaitlistPayload();
  }
  return value;
}

function expectEnumValue<T extends string>(
  value: unknown,
  allowedValues: readonly T[],
): T {
  if (typeof value !== "string" || !allowedValues.includes(value as T)) {
    invalidWaitlistPayload();
  }
  return value as T;
}

function expectPagination(record: Record<string, unknown>) {
  return {
    page: expectPositiveInteger(record.page),
    limit: expectPositiveInteger(record.limit),
    total: expectNonNegativeInteger(record.total),
    totalPages: expectPositiveInteger(record.totalPages),
  };
}

function validateRegistrationListItem(value: unknown): WaitlistRegistrationListItem {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    name: expectString(record.name),
    email: expectString(record.email),
    registeredAt: expectIsoTimestamp(record.registeredAt),
    status: expectEnumValue(record.status, REGISTRATION_STATUSES),
    eligibilityStatus: expectEnumValue(record.eligibilityStatus, ELIGIBILITY_STATUSES),
    confirmationEmailStatus: expectEnumValue(
      record.confirmationEmailStatus,
      EMAIL_DELIVERY_STATUSES,
    ),
    confirmationEmailDisplayState: expectEnumValue(
      record.confirmationEmailDisplayState,
      EMAIL_DISPLAY_STATES,
    ),
    confirmationEmailAutoRolloutEligible:
      record.confirmationEmailAutoRolloutEligible === undefined
        ? false
        : expectBoolean(record.confirmationEmailAutoRolloutEligible),
    confirmationEmailDeliveryStatus:
      record.confirmationEmailDeliveryStatus === undefined
        ? "UNKNOWN"
        : expectEnumValue(record.confirmationEmailDeliveryStatus, DELIVERY_STATUSES),
    confirmationEmailAttempts: expectNonNegativeInteger(
      record.confirmationEmailAttempts,
    ),
    confirmationEmailSentAt: expectNullableIsoTimestamp(record.confirmationEmailSentAt),
  };
}

export function validateWaitlistRegistrationListPayload(
  value: unknown,
): PaginatedWaitlistRegistrations {
  const record = expectRecord(value);
  if (!Array.isArray(record.items)) invalidWaitlistPayload();
  return {
    items: record.items.map(validateRegistrationListItem),
    ...expectPagination(record),
  };
}

export function validateWaitlistStatsPayload(value: unknown): WaitlistStats {
  const record = expectRecord(value);
  return {
    totalRegistrations: expectNonNegativeInteger(record.totalRegistrations),
    eligibleRegistrations: expectNonNegativeInteger(record.eligibleRegistrations),
    ineligibleRegistrations: expectNonNegativeInteger(record.ineligibleRegistrations),
    afterCutoffRegistrations: expectNonNegativeInteger(record.afterCutoffRegistrations),
    unsubscribedRegistrations: expectNonNegativeInteger(
      record.unsubscribedRegistrations,
    ),
    confirmationEmailPending: expectNonNegativeInteger(record.confirmationEmailPending),
    confirmationEmailSending: expectNonNegativeInteger(record.confirmationEmailSending),
    confirmationEmailSent: expectNonNegativeInteger(record.confirmationEmailSent),
    confirmationEmailFailed: expectNonNegativeInteger(record.confirmationEmailFailed),
    snapshotAt: expectIsoTimestamp(record.snapshotAt),
  };
}

export function validateWaitlistRegistrationDetailPayload(
  value: unknown,
): WaitlistRegistrationDetail {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    name: expectString(record.name),
    email: expectString(record.email),
    source: expectString(record.source),
    registeredAt: expectIsoTimestamp(record.registeredAt),
    status: expectEnumValue(record.status, REGISTRATION_STATUSES),
    eligibilityStatus: expectEnumValue(record.eligibilityStatus, ELIGIBILITY_STATUSES),
    promotionStartsAt: expectIsoTimestamp(record.promotionStartsAt),
    promotionEndsAt: expectIsoTimestamp(record.promotionEndsAt),
    promotionPolicyStatus: expectEnumValue(
      record.promotionPolicyStatus,
      PROMOTION_POLICY_STATUSES,
    ),
    confirmationEmailStatus: expectEnumValue(
      record.confirmationEmailStatus,
      EMAIL_DELIVERY_STATUSES,
    ),
    confirmationEmailDisplayState: expectEnumValue(
      record.confirmationEmailDisplayState,
      EMAIL_DISPLAY_STATES,
    ),
    confirmationEmailAutoRolloutEligible:
      record.confirmationEmailAutoRolloutEligible === undefined
        ? false
        : expectBoolean(record.confirmationEmailAutoRolloutEligible),
    confirmationEmailFailureClassification:
      record.confirmationEmailFailureClassification === null
        ? null
        : expectEnumValue(
            record.confirmationEmailFailureClassification,
            EMAIL_FAILURE_CLASSIFICATIONS,
          ),
    confirmationEmailAttempts: expectNonNegativeInteger(
      record.confirmationEmailAttempts,
    ),
    confirmationEmailMaxAttempts: expectPositiveInteger(
      record.confirmationEmailMaxAttempts,
    ),
    confirmationEmailLastAttemptAt: expectNullableIsoTimestamp(
      record.confirmationEmailLastAttemptAt,
    ),
    confirmationEmailSentAt: expectNullableIsoTimestamp(record.confirmationEmailSentAt),
    confirmationEmailNextAttemptAt: expectNullableIsoTimestamp(
      record.confirmationEmailNextAttemptAt,
    ),
    confirmationEmailProviderMessageId: expectNullableString(
      record.confirmationEmailProviderMessageId,
    ),
    confirmationEmailErrorCode: expectNullableString(record.confirmationEmailErrorCode),
    confirmationEmailErrorMessage: expectNullableString(
      record.confirmationEmailErrorMessage,
    ),
    confirmationEmailFirstSubmittedAt:
      record.confirmationEmailFirstSubmittedAt === undefined
        ? null
        : expectNullableIsoTimestamp(record.confirmationEmailFirstSubmittedAt),
    confirmationEmailPayloadFingerprint:
      record.confirmationEmailPayloadFingerprint === undefined
        ? null
        : expectNullableString(record.confirmationEmailPayloadFingerprint),
    confirmationEmailDeliveryStatus:
      record.confirmationEmailDeliveryStatus === undefined
        ? "UNKNOWN"
        : expectEnumValue(record.confirmationEmailDeliveryStatus, DELIVERY_STATUSES),
    confirmationEmailLastDeliveryEventAt:
      record.confirmationEmailLastDeliveryEventAt === undefined
        ? null
        : expectNullableIsoTimestamp(record.confirmationEmailLastDeliveryEventAt),
    confirmationEmailDeliveredAt:
      record.confirmationEmailDeliveredAt === undefined
        ? null
        : expectNullableIsoTimestamp(record.confirmationEmailDeliveredAt),
    confirmationEmailCanRetry:
      record.confirmationEmailCanRetry === undefined
        ? false
        : expectBoolean(record.confirmationEmailCanRetry),
    confirmationEmailRetryBlockedReason:
      record.confirmationEmailRetryBlockedReason === undefined
        ? null
        : expectNullableString(record.confirmationEmailRetryBlockedReason),
    confirmationEmailCanRecover:
      record.confirmationEmailCanRecover === undefined
        ? false
        : expectBoolean(record.confirmationEmailCanRecover),
    confirmationEmailRecoveryBlockedReason:
      record.confirmationEmailRecoveryBlockedReason === undefined
        ? null
        : expectNullableString(record.confirmationEmailRecoveryBlockedReason),
    reconciliationEvents:
      record.reconciliationEvents === undefined
        ? []
        : (() => {
            if (!Array.isArray(record.reconciliationEvents)) invalidWaitlistPayload();
            return record.reconciliationEvents.map(validateReconciliationEvent);
          })(),
    confirmationDeliveryEvents:
      record.confirmationDeliveryEvents === undefined
        ? []
        : (() => {
            if (!Array.isArray(record.confirmationDeliveryEvents))
              invalidWaitlistPayload();
            return record.confirmationDeliveryEvents.map(validateDeliveryEvent);
          })(),
  };
}

function validateReconciliationEvent(value: unknown): WaitlistReconciliationEvent {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    action: expectEnumValue(record.action, RECONCILIATION_ACTIONS),
    actorUserId: expectUuid(record.actorUserId),
    reason: expectString(record.reason),
    previousStatus: expectEnumValue(record.previousStatus, EMAIL_DELIVERY_STATUSES),
    previousErrorCode: expectNullableString(record.previousErrorCode),
    providerMessageId: expectNullableString(record.providerMessageId),
    resultingStatus: expectEnumValue(record.resultingStatus, EMAIL_DELIVERY_STATUSES),
    resultingErrorCode: expectNullableString(record.resultingErrorCode),
    createdAt: expectIsoTimestamp(record.createdAt),
  };
}

function validateDeliveryEvent(value: unknown): WaitlistDeliveryEvent {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    svixId: expectString(record.svixId),
    eventType: expectString(record.eventType),
    providerEmailId: expectNullableString(record.providerEmailId),
    occurredAt: expectIsoTimestamp(record.occurredAt),
    receivedAt: expectIsoTimestamp(record.receivedAt),
    applied: expectBoolean(record.applied),
    resultingDeliveryStatus:
      record.resultingDeliveryStatus === null
        ? null
        : expectEnumValue(record.resultingDeliveryStatus, DELIVERY_STATUSES),
  };
}

export function validateWaitlistReconciliationResolvePayload(
  value: unknown,
): WaitlistReconciliationResolveResult {
  const record = expectRecord(value);
  const registration = expectRecord(record.registration);
  return {
    event: validateReconciliationEvent(record.event),
    registration: {
      id: expectUuid(registration.id),
      confirmationEmailStatus: expectEnumValue(
        registration.confirmationEmailStatus,
        EMAIL_DELIVERY_STATUSES,
      ),
      confirmationEmailErrorCode: expectNullableString(
        registration.confirmationEmailErrorCode,
      ),
      confirmationEmailProviderMessageId: expectNullableString(
        registration.confirmationEmailProviderMessageId,
      ),
    },
  };
}

function validateUnmatchedWebhookEvent(value: unknown): WaitlistUnmatchedWebhookEvent {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    eventType: expectString(record.eventType),
    providerEmailId: expectNullableString(record.providerEmailId),
    occurredAt: expectIsoTimestamp(record.occurredAt),
    receivedAt: expectIsoTimestamp(record.receivedAt),
  };
}

export function validateWaitlistUnmatchedWebhookEventsPayload(
  value: unknown,
): PaginatedWaitlistUnmatchedWebhookEvents {
  const record = expectRecord(value);
  if (!Array.isArray(record.items)) invalidWaitlistPayload();
  return {
    items: record.items.map(validateUnmatchedWebhookEvent),
    ...expectPagination(record),
  };
}

export function validateWaitlistConfirmationEmailRetryPayload(
  value: unknown,
): WaitlistConfirmationEmailRetryResult {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    confirmationEmailStatus: expectEnumValue(
      record.confirmationEmailStatus,
      EMAIL_DELIVERY_STATUSES,
    ),
    confirmationEmailAttempts: expectNonNegativeInteger(
      record.confirmationEmailAttempts,
    ),
    confirmationEmailNextAttemptAt: expectNullableIsoTimestamp(
      record.confirmationEmailNextAttemptAt,
    ),
    requeuedCount: expectNonNegativeInteger(record.requeuedCount),
  };
}

const RECOVERY_OUTCOMES = [
  "DELIVERY_ATTEMPTED",
  "AMBIGUOUS_MARKED",
  "ACTION_REQUIRED_MARKED",
] as const;

export function validateWaitlistConfirmationEmailRecoveryPayload(
  value: unknown,
): WaitlistConfirmationEmailRecoveryResult {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    confirmationEmailStatus: expectEnumValue(
      record.confirmationEmailStatus,
      EMAIL_DELIVERY_STATUSES,
    ),
    confirmationEmailAttempts: expectNonNegativeInteger(
      record.confirmationEmailAttempts,
    ),
    confirmationEmailNextAttemptAt: expectNullableIsoTimestamp(
      record.confirmationEmailNextAttemptAt,
    ),
    confirmationEmailErrorCode: expectNullableString(record.confirmationEmailErrorCode),
    recoveryOutcome: expectEnumValue(record.recoveryOutcome, RECOVERY_OUTCOMES),
    requeuedCount: expectNonNegativeInteger(record.requeuedCount),
  };
}

export function validateWaitlistRegistrationDeletePayload(
  value: unknown,
): WaitlistRegistrationDeleteResult {
  const record = expectRecord(value);
  const id = expectUuid(record.id);
  if (expectBoolean(record.deleted) !== true) {
    invalidWaitlistPayload();
  }
  return { id, deleted: true };
}

function validateCampaignSummary(value: unknown): WaitlistCampaignSummary {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    name: expectString(record.name),
    subject: expectString(record.subject),
    status: expectEnumValue(record.status, CAMPAIGN_STATUSES),
    createdAt: expectIsoTimestamp(record.createdAt),
    startedAt: expectNullableIsoTimestamp(record.startedAt),
    completedAt: expectNullableIsoTimestamp(record.completedAt),
    recipientCount: expectNonNegativeInteger(record.recipientCount),
    pendingCount: expectNonNegativeInteger(record.pendingCount),
    sendingCount: expectNonNegativeInteger(record.sendingCount),
    sentCount: expectNonNegativeInteger(record.sentCount),
    failedCount: expectNonNegativeInteger(record.failedCount),
  };
}

export function validateWaitlistCampaignDetailPayload(
  value: unknown,
): WaitlistCampaignDetail {
  const record = expectRecord(value);
  return {
    ...validateCampaignSummary(record),
    body: expectString(record.body),
  };
}

export function validateWaitlistCampaignListPayload(
  value: unknown,
): PaginatedWaitlistCampaigns {
  const record = expectRecord(value);
  if (!Array.isArray(record.items)) invalidWaitlistPayload();
  return {
    items: record.items.map(validateCampaignSummary),
    ...expectPagination(record),
  };
}

function validateCampaignRecipient(value: unknown): WaitlistCampaignRecipient {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    waitlistRegistrationId: expectUuid(record.waitlistRegistrationId),
    email: expectString(record.email),
    status: expectEnumValue(record.status, EMAIL_DELIVERY_STATUSES),
    attempts: expectNonNegativeInteger(record.attempts),
    nextAttemptAt: expectNullableIsoTimestamp(record.nextAttemptAt),
    lastAttemptAt: expectNullableIsoTimestamp(record.lastAttemptAt),
    sentAt: expectNullableIsoTimestamp(record.sentAt),
    failureCode: expectNullableString(record.failureCode),
    failureMessage: expectNullableString(record.failureMessage),
  };
}

export function validateWaitlistCampaignDetailResponsePayload(
  value: unknown,
): WaitlistCampaignDetailResponse {
  const record = expectRecord(value);
  const recipients = expectRecord(record.recipients);
  if (!Array.isArray(recipients.items)) invalidWaitlistPayload();
  return {
    campaign: validateWaitlistCampaignDetailPayload(record.campaign),
    recipients: {
      items: recipients.items.map(validateCampaignRecipient),
      ...expectPagination(recipients),
    },
  };
}

export function validateWaitlistCampaignStartPayload(
  value: unknown,
): WaitlistCampaignStartResult {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    status: expectEnumValue(record.status, CAMPAIGN_STATUSES),
    recipientCount: expectNonNegativeInteger(record.recipientCount),
    startedAt: expectNullableIsoTimestamp(record.startedAt),
    alreadyStarted: expectBoolean(record.alreadyStarted),
  };
}

export function validateWaitlistCampaignRetryFailedPayload(
  value: unknown,
): WaitlistCampaignRetryFailedResult {
  const record = expectRecord(value);
  return {
    id: expectUuid(record.id),
    status: expectEnumValue(record.status, CAMPAIGN_STATUSES),
    recipientCount: expectNonNegativeInteger(record.recipientCount),
    requeuedCount: expectNonNegativeInteger(record.requeuedCount),
  };
}

export function validateWaitlistPolicyPayload(value: unknown): WaitlistPolicySnapshot {
  const record = expectRecord(value);
  const display = expectRecord(record.display);
  return {
    timeZone: expectString(record.timeZone),
    launchAt: expectIsoTimestamp(record.launchAt),
    registrationCutoffAt: expectIsoTimestamp(record.registrationCutoffAt),
    promotionStartsAt: expectIsoTimestamp(record.promotionStartsAt),
    promotionEndsAt: expectIsoTimestamp(record.promotionEndsAt),
    promotionFeePercent: expectFiniteNumber(record.promotionFeePercent),
    regularPlatformFeeDefaultPercent: expectFiniteNumber(
      record.regularPlatformFeeDefaultPercent,
    ),
    gstPercent: expectFiniteNumber(record.gstPercent),
    display: {
      launchDate: expectString(display.launchDate),
      launchDateTimeIst: expectString(display.launchDateTimeIst),
      cutoffDateTimeIst: expectString(display.cutoffDateTimeIst),
      promotionPeriodIst: expectString(display.promotionPeriodIst),
    },
  };
}

function expectStringArray(value: unknown): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    invalidWaitlistPayload();
  }
  return [...value];
}

function validateWorkerReadiness(value: unknown): WaitlistWorkerReadiness {
  const record = expectRecord(value);
  return {
    requestedEnabled: expectBoolean(record.requestedEnabled),
    configured: expectBoolean(record.configured),
    enabled: expectBoolean(record.enabled),
    started: expectBoolean(record.started),
    ready: expectBoolean(record.ready),
    healthy: expectBoolean(record.healthy),
    state: expectEnumValue(record.state, WORKER_STATES),
    reason: expectEnumValue(record.reason, WORKER_READINESS_REASONS),
    lastCycleAt: expectNullableIsoTimestamp(record.lastCycleAt),
    lastSuccessfulCycleAt:
      record.lastSuccessfulCycleAt === undefined
        ? null
        : expectNullableIsoTimestamp(record.lastSuccessfulCycleAt),
    lastFailedCycleAt:
      record.lastFailedCycleAt === undefined
        ? null
        : expectNullableIsoTimestamp(record.lastFailedCycleAt),
    lastCycleStatus: expectEnumValue(
      record.lastCycleStatus,
      WORKER_LAST_CYCLE_STATUSES,
    ),
    maxAttempts: expectPositiveInteger(record.maxAttempts),
  };
}

function validateQueueSnapshot(value: unknown): WaitlistQueueSnapshot {
  const record = expectRecord(value);
  return {
    pendingCount: expectNonNegativeInteger(record.pendingCount),
    oldestPendingAt: expectNullableIsoTimestamp(record.oldestPendingAt),
    oldestPendingAgeSeconds:
      record.oldestPendingAgeSeconds === null
        ? null
        : expectNonNegativeInteger(record.oldestPendingAgeSeconds),
    failedCount: expectNonNegativeInteger(record.failedCount),
    staleSendingCount: expectNonNegativeInteger(record.staleSendingCount),
  };
}

function expectOptionalNonNegativeInteger(value: unknown): number {
  return value === undefined ? 0 : expectNonNegativeInteger(value);
}

function validateConfirmationQueueSnapshot(
  value: unknown,
): WaitlistConfirmationQueueSnapshot {
  const record = expectRecord(value);
  return {
    ...validateQueueSnapshot(record),
    retryingCount: expectOptionalNonNegativeInteger(record.retryingCount),
    reconciliationRequiredCount: expectOptionalNonNegativeInteger(
      record.reconciliationRequiredCount,
    ),
    approachingIdempotencyDeadlineCount: expectOptionalNonNegativeInteger(
      record.approachingIdempotencyDeadlineCount,
    ),
    expiredIdempotencyWindowCount: expectOptionalNonNegativeInteger(
      record.expiredIdempotencyWindowCount,
    ),
    eligibleCount: expectOptionalNonNegativeInteger(record.eligibleCount),
    ineligibleOrExpiredCount: expectOptionalNonNegativeInteger(
      record.ineligibleOrExpiredCount,
    ),
    scheduledNotDueCount: expectOptionalNonNegativeInteger(record.scheduledNotDueCount),
    blockedByRolloutCount: expectOptionalNonNegativeInteger(
      record.blockedByRolloutCount,
    ),
    blockedByWorkerCount: expectOptionalNonNegativeInteger(record.blockedByWorkerCount),
    claimableCount: expectOptionalNonNegativeInteger(record.claimableCount),
    providerAcceptedCount: expectOptionalNonNegativeInteger(
      record.providerAcceptedCount,
    ),
    deliveredCount: expectOptionalNonNegativeInteger(record.deliveredCount),
    deliveryDelayedCount: expectOptionalNonNegativeInteger(record.deliveryDelayedCount),
    deliveryProblemCount: expectOptionalNonNegativeInteger(record.deliveryProblemCount),
    unmatchedDeliveryEventCount: expectOptionalNonNegativeInteger(
      record.unmatchedDeliveryEventCount,
    ),
  };
}

export function validateWaitlistWorkerReadinessPayload(
  value: unknown,
): WaitlistReadinessSnapshot {
  const record = expectRecord(value);
  const http = expectRecord(record.http);
  if (expectBoolean(http.live) !== true) invalidWaitlistPayload();
  const database = expectRecord(record.database);
  const directEmailDelivery = expectRecord(record.directEmailDelivery);
  const workers = expectRecord(record.workers);
  const queues = expectRecord(record.queues);
  return {
    status: expectEnumValue(record.status, READINESS_STATUSES),
    checkedAt: expectIsoTimestamp(record.checkedAt),
    launchMode: expectBoolean(record.launchMode),
    http: { live: true },
    database: {
      reachable: expectBoolean(database.reachable),
      authSchemaReady: expectBoolean(database.authSchemaReady),
      waitlistSchemaReady: expectBoolean(database.waitlistSchemaReady),
    },
    directEmailDelivery: {
      mode: expectEnumValue(directEmailDelivery.mode, DIRECT_EMAIL_DELIVERY_MODES),
      provider: expectEnumValue(
        directEmailDelivery.provider,
        DIRECT_EMAIL_DELIVERY_PROVIDERS,
      ),
    },
    workers: {
      campaign: validateWorkerReadiness(workers.campaign),
    },
    queues: {
      confirmationEmail: validateConfirmationQueueSnapshot(queues.confirmationEmail),
      campaignRecipients: validateQueueSnapshot(queues.campaignRecipients),
    },
    blockingReasons: expectStringArray(record.blockingReasons),
    warnings: expectStringArray(record.warnings),
  };
}

function validateBooleanSettingState(value: unknown) {
  const record = expectRecord(value);
  const rawSource = record.source;
  if (rawSource !== "env" && rawSource !== "database") invalidWaitlistPayload();
  const source: "env" | "database" = rawSource;
  return {
    value: expectBoolean(record.value),
    source,
    version: expectNonNegativeInteger(record.version),
    restartRequired: false as const,
    ...(record.storageUnavailable === true
      ? { storageUnavailable: true as const }
      : {}),
    ...(record.invalidStoredOverride === true
      ? { invalidStoredOverride: true as const }
      : {}),
  };
}

export function validateWaitlistOperationalSettingsPayload(
  value: unknown,
): WaitlistOperationalSettingsSnapshot {
  const record = expectRecord(value);
  const versions = expectRecord(record.versions);
  const states = expectRecord(record.states);
  const registrationState = validateBooleanSettingState(states.registrationEnabled);
  const confirmationState = validateBooleanSettingState(
    states.confirmationEmailsEnabled,
  );
  const registrationEnabled = expectBoolean(record.registrationEnabled);
  const confirmationEmailsEnabled = expectBoolean(record.confirmationEmailsEnabled);
  if (
    registrationEnabled !== registrationState.value ||
    confirmationEmailsEnabled !== confirmationState.value
  ) {
    invalidWaitlistPayload();
  }
  const rawAudit = record.audit;
  let audit: WaitlistOperationalSettingsSnapshot["audit"];
  if (rawAudit !== undefined) {
    const auditRecord = expectRecord(rawAudit);
    const outcome = auditRecord.outcome;
    if (outcome !== "updated" && outcome !== "no_change") invalidWaitlistPayload();
    if (!Array.isArray(auditRecord.changes)) invalidWaitlistPayload();
    audit = {
      outcome,
      changes: auditRecord.changes.map((change) => {
        const c = expectRecord(change);
        return {
          key: expectString(c.key),
          previousValue: expectNonNegativeInteger(c.previousValue),
          newValue: expectNonNegativeInteger(c.newValue),
          previousVersion: expectNonNegativeInteger(c.previousVersion),
          newVersion: expectNonNegativeInteger(c.newVersion),
        };
      }),
    };
  }
  return {
    registrationEnabled,
    confirmationEmailsEnabled,
    versions: {
      registrationEnabled: expectNonNegativeInteger(versions.registrationEnabled),
      confirmationEmailsEnabled: expectNonNegativeInteger(
        versions.confirmationEmailsEnabled,
      ),
    },
    states: {
      registrationEnabled: registrationState,
      confirmationEmailsEnabled: confirmationState,
    },
    ...(audit ? { audit } : {}),
    checkedAt: expectIsoTimestamp(record.checkedAt),
  };
}
