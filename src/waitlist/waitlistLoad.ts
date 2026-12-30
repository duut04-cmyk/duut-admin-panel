import type {
  PaginatedWaitlistRegistrations,
  WaitlistCampaignDetailResponse,
  WaitlistCampaignRetryFailedResult,
  WaitlistCampaignStartResult,
  WaitlistConfirmationEmailRecoveryResult,
  WaitlistConfirmationEmailRetryResult,
  WaitlistReadinessSnapshot,
  PaginatedWaitlistUnmatchedWebhookEvents,
  WaitlistRegistrationDeleteResult,
  WaitlistRegistrationDetail,
  WaitlistStats,
} from "@/data/waitlistTypes";
import type { ApiResponse } from "./api";
import {
  buildWaitlistRegistrationQuery,
  type WaitlistFilterState,
} from "./waitlistFilters";
import { isWaitlistEmailDeliveryStatus } from "./waitlistStatus";

export type LoadResult<T> = {
  data: T | null;
  error: string | null;
  status?: number;
};

export async function loadWaitlistWorkerReadiness(
  fetchReadiness: () => Promise<ApiResponse<WaitlistReadinessSnapshot>>,
): Promise<LoadResult<WaitlistReadinessSnapshot>> {
  const result = await fetchReadiness();
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to load waitlist worker readiness.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

export async function loadUnmatchedWaitlistWebhookEvents(
  fetchUnmatched: () => Promise<ApiResponse<PaginatedWaitlistUnmatchedWebhookEvents>>,
): Promise<LoadResult<PaginatedWaitlistUnmatchedWebhookEvents>> {
  const result = await fetchUnmatched();
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to load unmatched webhook events.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

export async function loadWaitlistStats(
  fetchStats: () => Promise<ApiResponse<WaitlistStats>>,
): Promise<LoadResult<WaitlistStats>> {
  const result = await fetchStats();
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to load waitlist statistics.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

export async function loadWaitlistRegistrations(input: {
  filters: WaitlistFilterState;
  page: number;
  limit?: number;
  fetchRegistrations: (
    params: ReturnType<typeof buildWaitlistRegistrationQuery>["params"],
  ) => Promise<ApiResponse<PaginatedWaitlistRegistrations>>;
}): Promise<LoadResult<PaginatedWaitlistRegistrations>> {
  const built = buildWaitlistRegistrationQuery({
    filters: input.filters,
    page: input.page,
    limit: input.limit,
  });
  if (built.error) {
    return { data: null, error: built.error };
  }
  const result = await input.fetchRegistrations(built.params);
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to load waitlist registrations.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

export async function loadWaitlistRegistrationDetail(input: {
  registrationId: string;
  fetchDetail: (
    registrationId: string,
  ) => Promise<ApiResponse<WaitlistRegistrationDetail>>;
}): Promise<LoadResult<WaitlistRegistrationDetail>> {
  const result = await input.fetchDetail(input.registrationId);
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to load waitlist registration.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isWaitlistConfirmationEmailRetryResult(
  value: unknown,
): value is WaitlistConfirmationEmailRetryResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    isWaitlistEmailDeliveryStatus(candidate.confirmationEmailStatus) &&
    isNonNegativeInteger(candidate.confirmationEmailAttempts) &&
    (candidate.confirmationEmailNextAttemptAt === null ||
      typeof candidate.confirmationEmailNextAttemptAt === "string") &&
    isNonNegativeInteger(candidate.requeuedCount)
  );
}

export async function runWaitlistConfirmationEmailRetryAction(input: {
  registrationId: string;
  retryConfirmationEmail: (
    registrationId: string,
  ) => Promise<ApiResponse<WaitlistConfirmationEmailRetryResult>>;
}): Promise<LoadResult<WaitlistConfirmationEmailRetryResult>> {
  const result = await input.retryConfirmationEmail(input.registrationId);
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to retry confirmation email.",
      status: result.status,
    };
  }
  if (!isWaitlistConfirmationEmailRetryResult(result.data)) {
    return {
      data: null,
      error: "Server returned an unexpected confirmation email retry response.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

const RECOVERY_OUTCOMES = new Set([
  "DELIVERY_ATTEMPTED",
  "AMBIGUOUS_MARKED",
  "ACTION_REQUIRED_MARKED",
]);

function isWaitlistConfirmationEmailRecoveryResult(
  value: unknown,
): value is WaitlistConfirmationEmailRecoveryResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    isWaitlistEmailDeliveryStatus(candidate.confirmationEmailStatus) &&
    isNonNegativeInteger(candidate.confirmationEmailAttempts) &&
    (candidate.confirmationEmailNextAttemptAt === null ||
      typeof candidate.confirmationEmailNextAttemptAt === "string") &&
    (candidate.confirmationEmailErrorCode === null ||
      typeof candidate.confirmationEmailErrorCode === "string") &&
    typeof candidate.recoveryOutcome === "string" &&
    RECOVERY_OUTCOMES.has(candidate.recoveryOutcome) &&
    isNonNegativeInteger(candidate.requeuedCount)
  );
}

export async function runWaitlistConfirmationEmailRecoveryAction(input: {
  registrationId: string;
  recoverConfirmationEmail: (
    registrationId: string,
  ) => Promise<ApiResponse<WaitlistConfirmationEmailRecoveryResult>>;
}): Promise<LoadResult<WaitlistConfirmationEmailRecoveryResult>> {
  const result = await input.recoverConfirmationEmail(input.registrationId);
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to recover confirmation email.",
      status: result.status,
    };
  }
  if (!isWaitlistConfirmationEmailRecoveryResult(result.data)) {
    return {
      data: null,
      error: "Server returned an unexpected confirmation email recovery response.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

function isWaitlistRegistrationDeleteResult(
  value: unknown,
): value is WaitlistRegistrationDeleteResult {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return typeof candidate.id === "string" && candidate.deleted === true;
}

export async function runWaitlistRegistrationDeleteAction(input: {
  registrationId: string;
  deleteRegistration: (
    registrationId: string,
  ) => Promise<ApiResponse<WaitlistRegistrationDeleteResult>>;
}): Promise<LoadResult<WaitlistRegistrationDeleteResult>> {
  const result = await input.deleteRegistration(input.registrationId);
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to delete waitlist registration.",
      status: result.status,
    };
  }
  if (!isWaitlistRegistrationDeleteResult(result.data)) {
    return {
      data: null,
      error: "Server returned an unexpected delete response.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

export async function loadWaitlistCampaignDetail(input: {
  campaignId: string;
  page: number;
  limit: number;
  fetchDetail: (
    campaignId: string,
    page: { page: number; limit: number },
  ) => Promise<ApiResponse<WaitlistCampaignDetailResponse>>;
}): Promise<LoadResult<WaitlistCampaignDetailResponse>> {
  const result = await input.fetchDetail(input.campaignId, {
    page: input.page,
    limit: input.limit,
  });
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to load campaign.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

export async function runCampaignStartAction(input: {
  campaignId: string;
  start: (campaignId: string) => Promise<ApiResponse<WaitlistCampaignStartResult>>;
}): Promise<LoadResult<WaitlistCampaignStartResult>> {
  const result = await input.start(input.campaignId);
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to start campaign.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}

export async function runCampaignRetryFailedAction(input: {
  campaignId: string;
  retryFailed: (
    campaignId: string,
  ) => Promise<ApiResponse<WaitlistCampaignRetryFailedResult>>;
}): Promise<LoadResult<WaitlistCampaignRetryFailedResult>> {
  const result = await input.retryFailed(input.campaignId);
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to retry failed recipients.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}
