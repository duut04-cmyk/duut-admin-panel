export type WaitlistRegistrationStatus = "REGISTERED" | "UNSUBSCRIBED";
export type WaitlistEligibilityStatus = "ELIGIBLE" | "INELIGIBLE";
export type WaitlistEmailDeliveryStatus = "PENDING" | "SENDING" | "SENT" | "FAILED";

export type WaitlistConfirmationEmailDisplayState =
  | "PENDING"
  | "PROCESSING"
  | "SENDING"
  | "RETRYING"
  | "SENT"
  | "FAILED"
  | "ACTION_REQUIRED"
  | "RECONCILIATION_REQUIRED";

export type WaitlistConfirmationDeliveryStatus =
  | "UNKNOWN"
  | "ACCEPTED"
  | "DELIVERED"
  | "DELIVERY_DELAYED"
  | "BOUNCED"
  | "COMPLAINED"
  | "SUPPRESSED"
  | "FAILED";

export type WaitlistConfirmationReconciliationAction =
  "CONFIRM_PROVIDER_ACCEPTED" | "CONFIRM_NOT_ACCEPTED" | "KEEP_BLOCKED";

export type WaitlistConfirmationEmailFailureClassification =
  "RETRYABLE" | "PERMANENT" | "AMBIGUOUS" | "ELIGIBILITY";

export type WaitlistWorkerState = "ready" | "disabled" | "unhealthy";
export type WaitlistWorkerReadinessReason =
  | "disabled"
  | "missing_configuration"
  | "not_started"
  | "running"
  | "stopped"
  | "failed";

export type WaitlistWorkerReadiness = {
  requestedEnabled: boolean;
  configured: boolean;
  enabled: boolean;
  started: boolean;
  ready: boolean;
  healthy: boolean;
  state: WaitlistWorkerState;
  reason: WaitlistWorkerReadinessReason;
  lastCycleAt: string | null;
  lastSuccessfulCycleAt: string | null;
  lastFailedCycleAt: string | null;
  lastCycleStatus: "never" | "ok" | "failed";
  maxAttempts: number;
};

export type WaitlistQueueSnapshot = {
  pendingCount: number;
  oldestPendingAt: string | null;
  oldestPendingAgeSeconds: number | null;
  failedCount: number;
  staleSendingCount: number;
};

export type WaitlistConfirmationQueueSnapshot = WaitlistQueueSnapshot & {
  retryingCount: number;
  reconciliationRequiredCount: number;
  approachingIdempotencyDeadlineCount: number;
  expiredIdempotencyWindowCount: number;
  eligibleCount: number;
  ineligibleOrExpiredCount: number;
  scheduledNotDueCount: number;
  blockedByRolloutCount: number;
  blockedByWorkerCount: number;
  claimableCount: number;
  providerAcceptedCount: number;
  deliveredCount: number;
  deliveryDelayedCount: number;
  deliveryProblemCount: number;
  unmatchedDeliveryEventCount: number;
};

export type WaitlistReadinessSnapshot = {
  status: "ready" | "degraded" | "not_ready";
  checkedAt: string;
  launchMode: boolean;
  http: { live: true };
  database: {
    reachable: boolean;
    authSchemaReady: boolean;
    waitlistSchemaReady: boolean;
  };
  directEmailDelivery: {
    mode: "direct";
    provider: "resend";
  };
  workers: {
    campaign: WaitlistWorkerReadiness;
  };
  queues: {
    confirmationEmail: WaitlistConfirmationQueueSnapshot;
    campaignRecipients: WaitlistQueueSnapshot;
  };
  blockingReasons: string[];
  warnings: string[];
};

export type WaitlistCampaignStatus =
  "QUEUED" | "RUNNING" | "COMPLETED" | "COMPLETED_WITH_FAILURES" | "FAILED";

export type WaitlistStats = {
  totalRegistrations: number;
  eligibleRegistrations: number;
  ineligibleRegistrations: number;
  afterCutoffRegistrations: number;
  unsubscribedRegistrations: number;
  confirmationEmailPending: number;
  confirmationEmailSending: number;
  confirmationEmailSent: number;
  confirmationEmailFailed: number;
  snapshotAt: string;
};

export type WaitlistRegistrationListItem = {
  id: string;
  name: string;
  email: string;
  registeredAt: string;
  status: WaitlistRegistrationStatus;
  eligibilityStatus: WaitlistEligibilityStatus;
  confirmationEmailStatus: WaitlistEmailDeliveryStatus;
  confirmationEmailDisplayState: WaitlistConfirmationEmailDisplayState;
  confirmationEmailAutoRolloutEligible: boolean;
  confirmationEmailDeliveryStatus: WaitlistConfirmationDeliveryStatus;
  confirmationEmailAttempts: number;
  confirmationEmailSentAt: string | null;
};

export type PaginatedWaitlistRegistrations = {
  items: WaitlistRegistrationListItem[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type WaitlistPromotionPolicyStatus = "CURRENT_POLICY" | "HISTORICAL_STORED";

export type WaitlistRegistrationDetail = {
  id: string;
  name: string;
  email: string;
  source: string;
  registeredAt: string;
  status: WaitlistRegistrationStatus;
  eligibilityStatus: WaitlistEligibilityStatus;
  promotionStartsAt: string;
  promotionEndsAt: string;
  promotionPolicyStatus: WaitlistPromotionPolicyStatus;
  confirmationEmailStatus: WaitlistEmailDeliveryStatus;
  confirmationEmailDisplayState: WaitlistConfirmationEmailDisplayState;
  confirmationEmailAutoRolloutEligible: boolean;
  confirmationEmailFailureClassification: WaitlistConfirmationEmailFailureClassification | null;
  confirmationEmailAttempts: number;
  confirmationEmailMaxAttempts: number;
  confirmationEmailLastAttemptAt: string | null;
  confirmationEmailSentAt: string | null;
  confirmationEmailNextAttemptAt: string | null;
  confirmationEmailProviderMessageId: string | null;
  confirmationEmailErrorCode: string | null;
  confirmationEmailErrorMessage: string | null;
  confirmationEmailFirstSubmittedAt: string | null;
  confirmationEmailPayloadFingerprint: string | null;
  confirmationEmailDeliveryStatus: WaitlistConfirmationDeliveryStatus;
  confirmationEmailLastDeliveryEventAt: string | null;
  confirmationEmailDeliveredAt: string | null;
  confirmationEmailCanRetry: boolean;
  confirmationEmailRetryBlockedReason: string | null;
  confirmationEmailCanRecover: boolean;
  confirmationEmailRecoveryBlockedReason: string | null;
  reconciliationEvents: WaitlistReconciliationEvent[];
  confirmationDeliveryEvents: WaitlistDeliveryEvent[];
};

export type WaitlistReconciliationEvent = {
  id: string;
  action: WaitlistConfirmationReconciliationAction;
  actorUserId: string;
  reason: string;
  previousStatus: WaitlistEmailDeliveryStatus;
  previousErrorCode: string | null;
  providerMessageId: string | null;
  resultingStatus: WaitlistEmailDeliveryStatus;
  resultingErrorCode: string | null;
  createdAt: string;
};

export type WaitlistDeliveryEvent = {
  id: string;
  svixId: string;
  eventType: string;
  providerEmailId: string | null;
  occurredAt: string;
  receivedAt: string;
  applied: boolean;
  resultingDeliveryStatus: WaitlistConfirmationDeliveryStatus | null;
};

export type WaitlistUnmatchedWebhookEvent = {
  id: string;
  eventType: string;
  providerEmailId: string | null;
  occurredAt: string;
  receivedAt: string;
};

export type PaginatedWaitlistUnmatchedWebhookEvents = {
  items: WaitlistUnmatchedWebhookEvent[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type WaitlistReconciliationResolveResult = {
  event: WaitlistReconciliationEvent;
  registration: {
    id: string;
    confirmationEmailStatus: WaitlistEmailDeliveryStatus;
    confirmationEmailErrorCode: string | null;
    confirmationEmailProviderMessageId: string | null;
  };
};

export type WaitlistPolicyDisplay = {
  launchDate: string;
  launchDateTimeIst: string;
  cutoffDateTimeIst: string;
  promotionPeriodIst: string;
};

export type WaitlistPolicySnapshot = {
  timeZone: string;
  launchAt: string;
  registrationCutoffAt: string;
  promotionStartsAt: string;
  promotionEndsAt: string;
  promotionFeePercent: number;
  regularPlatformFeeDefaultPercent: number;
  gstPercent: number;
  display: WaitlistPolicyDisplay;
};

export type WaitlistCampaignSummary = {
  id: string;
  name: string;
  subject: string;
  status: WaitlistCampaignStatus;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  recipientCount: number;
  pendingCount: number;
  sendingCount: number;
  sentCount: number;
  failedCount: number;
};

export type WaitlistCampaignDetail = WaitlistCampaignSummary & {
  body: string;
};

export type PaginatedWaitlistCampaigns = {
  items: WaitlistCampaignSummary[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type WaitlistCampaignRecipient = {
  id: string;
  waitlistRegistrationId: string;
  email: string;
  status: WaitlistEmailDeliveryStatus;
  attempts: number;
  nextAttemptAt: string | null;
  lastAttemptAt: string | null;
  sentAt: string | null;
  failureCode: string | null;
  failureMessage: string | null;
};

export type PaginatedWaitlistCampaignRecipients = {
  items: WaitlistCampaignRecipient[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type WaitlistCampaignDetailResponse = {
  campaign: WaitlistCampaignDetail;
  recipients: PaginatedWaitlistCampaignRecipients;
};

export type CreateWaitlistCampaignInput = {
  name: string;
  subject: string;
  body: string;
};

export type WaitlistCampaignStartResult = {
  id: string;
  status: WaitlistCampaignStatus;
  recipientCount: number;
  startedAt: string | null;
  alreadyStarted: boolean;
};

export type WaitlistCampaignRetryFailedResult = {
  id: string;
  status: WaitlistCampaignStatus;
  recipientCount: number;
  requeuedCount: number;
};

export type WaitlistCampaignMutationResponse =
  WaitlistCampaignStartResult | WaitlistCampaignRetryFailedResult;

export type WaitlistRegistrationDeleteResult = {
  id: string;
  deleted: true;
};

export type WaitlistConfirmationEmailRecoveryOutcome =
  "DELIVERY_ATTEMPTED" | "AMBIGUOUS_MARKED" | "ACTION_REQUIRED_MARKED";

export type WaitlistConfirmationEmailRecoveryResult = {
  id: string;
  confirmationEmailStatus: WaitlistEmailDeliveryStatus;
  confirmationEmailAttempts: number;
  confirmationEmailNextAttemptAt: string | null;
  confirmationEmailErrorCode: string | null;
  recoveryOutcome: WaitlistConfirmationEmailRecoveryOutcome;
  requeuedCount: number;
};

export type WaitlistConfirmationEmailRetryResult = {
  id: string;
  confirmationEmailStatus: WaitlistEmailDeliveryStatus;
  confirmationEmailAttempts: number;
  confirmationEmailNextAttemptAt: string | null;
  requeuedCount: number;
};

export type WaitlistListQueryParams = {
  page: number;
  limit: number;
  search?: string;
  status?: WaitlistRegistrationStatus;
  eligibilityStatus?: WaitlistEligibilityStatus;
  confirmationEmailStatus?: WaitlistEmailDeliveryStatus;
  from?: string;
  to?: string;
};

export type WaitlistOperationalSettingState = {
  value: boolean;
  source: "env" | "database";
  version: number;
  restartRequired: false;
  storageUnavailable?: true;
  invalidStoredOverride?: true;
};

export type WaitlistOperationalSettingsSnapshot = {
  registrationEnabled: boolean;
  confirmationEmailsEnabled: boolean;
  versions: {
    registrationEnabled: number;
    confirmationEmailsEnabled: number;
  };
  states: {
    registrationEnabled: WaitlistOperationalSettingState;
    confirmationEmailsEnabled: WaitlistOperationalSettingState;
  };
  audit?: {
    outcome: "updated" | "no_change";
    changes: Array<{
      key: string;
      previousValue: number;
      newValue: number;
      previousVersion: number;
      newVersion: number;
    }>;
  };
  checkedAt: string;
};

export type UpdateWaitlistOperationalSettingsInput = {
  registrationEnabled?: boolean;
  confirmationEmailsEnabled?: boolean;
  expectedVersions?: {
    registrationEnabled?: number;
    confirmationEmailsEnabled?: number;
  };
};
