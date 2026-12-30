import type {
  CreateWaitlistCampaignInput,
  PaginatedWaitlistCampaigns,
  PaginatedWaitlistRegistrations,
  WaitlistCampaignDetail,
  WaitlistCampaignDetailResponse,
  WaitlistCampaignRetryFailedResult,
  WaitlistCampaignStartResult,
  WaitlistConfirmationEmailRecoveryResult,
  WaitlistConfirmationEmailRetryResult,
  WaitlistListQueryParams,
  WaitlistPolicySnapshot,
  WaitlistReadinessSnapshot,
  PaginatedWaitlistUnmatchedWebhookEvents,
  WaitlistRegistrationDeleteResult,
  WaitlistRegistrationDetail,
  WaitlistReconciliationResolveResult,
  WaitlistStats,
  WaitlistOperationalSettingsSnapshot,
  UpdateWaitlistOperationalSettingsInput,
} from "@/data/waitlistTypes";
import { adminApiFetch } from "@/lib/adminApiFetch";

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
  status?: number;
};

function extractErrorMessage(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "Request failed.");
  }
  return "Request failed.";
}

function safeErrorMessage(status: number, error: unknown, fallback: string): string {
  if (status >= 500) {
    return "Service is temporarily unavailable. Please try again.";
  }
  if (status === 403) {
    return "You do not have permission to perform this action.";
  }
  if (status === 401) {
    return "Authentication required.";
  }
  const extracted = extractErrorMessage(error).trim();
  return extracted.length > 0 ? extracted : fallback;
}

async function parseResponse<T>(
  response: Response,
  fallback: string,
): Promise<ApiResponse<T>> {
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    return {
      success: false,
      error: "Server returned an invalid response.",
      status: response.status,
    };
  }

  const envelope =
    data && typeof data === "object"
      ? (data as { success?: unknown; data?: T; error?: unknown })
      : null;

  if (!response.ok || envelope?.success !== true) {
    return {
      success: false,
      error: safeErrorMessage(response.status, envelope?.error, fallback),
      status: response.status,
    };
  }

  return {
    success: true,
    data: envelope.data,
    status: response.status,
  };
}

async function waitlistRequest<T>(
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  fallbackError: string,
): Promise<ApiResponse<T>> {
  try {
    const response = await adminApiFetch(input, init);
    return parseResponse<T>(response, fallbackError);
  } catch {
    return {
      success: false,
      error: "Network request failed. Check your connection and try again.",
      status: 0,
    };
  }
}

function buildWaitlistQuery(params: WaitlistListQueryParams): string {
  const searchParams = new URLSearchParams();
  searchParams.set("page", String(params.page));
  searchParams.set("limit", String(params.limit));
  if (params.search?.trim()) searchParams.set("search", params.search.trim());
  if (params.status) searchParams.set("status", params.status);
  if (params.eligibilityStatus) {
    searchParams.set("eligibilityStatus", params.eligibilityStatus);
  }
  if (params.confirmationEmailStatus) {
    searchParams.set("confirmationEmailStatus", params.confirmationEmailStatus);
  }
  if (params.from) searchParams.set("from", params.from);
  if (params.to) searchParams.set("to", params.to);
  return `?${searchParams.toString()}`;
}

export function fetchWaitlistStats(): Promise<ApiResponse<WaitlistStats>> {
  return waitlistRequest<WaitlistStats>(
    "/api/waitlist/stats",
    { cache: "no-store" },
    "Failed to load waitlist statistics.",
  );
}

export function fetchWaitlistPolicy(): Promise<ApiResponse<WaitlistPolicySnapshot>> {
  return waitlistRequest<WaitlistPolicySnapshot>(
    "/api/waitlist/policy",
    { cache: "no-store" },
    "Failed to load waitlist policy.",
  );
}

export function fetchWaitlistRegistrations(
  params: WaitlistListQueryParams,
): Promise<ApiResponse<PaginatedWaitlistRegistrations>> {
  return waitlistRequest<PaginatedWaitlistRegistrations>(
    `/api/waitlist${buildWaitlistQuery(params)}`,
    { cache: "no-store" },
    "Failed to load waitlist registrations.",
  );
}

export function fetchWaitlistWorkerReadiness(): Promise<
  ApiResponse<WaitlistReadinessSnapshot>
> {
  return waitlistRequest<WaitlistReadinessSnapshot>(
    "/api/waitlist/worker-readiness",
    { cache: "no-store" },
    "Failed to load waitlist worker readiness.",
  );
}

export function fetchUnmatchedWaitlistWebhookEvents(input: {
  page: number;
  limit: number;
}): Promise<ApiResponse<PaginatedWaitlistUnmatchedWebhookEvents>> {
  const searchParams = new URLSearchParams({
    page: String(input.page),
    limit: String(input.limit),
  });
  return waitlistRequest<PaginatedWaitlistUnmatchedWebhookEvents>(
    `/api/waitlist/webhook-events/unmatched?${searchParams.toString()}`,
    { cache: "no-store" },
    "Failed to load unmatched webhook events.",
  );
}

export function fetchWaitlistRegistration(
  registrationId: string,
): Promise<ApiResponse<WaitlistRegistrationDetail>> {
  return waitlistRequest<WaitlistRegistrationDetail>(
    `/api/waitlist/${encodeURIComponent(registrationId)}`,
    { cache: "no-store" },
    "Failed to load waitlist registration.",
  );
}

export function retryFailedWaitlistConfirmationEmail(
  registrationId: string,
): Promise<ApiResponse<WaitlistConfirmationEmailRetryResult>> {
  return waitlistRequest<WaitlistConfirmationEmailRetryResult>(
    `/api/waitlist/${encodeURIComponent(registrationId)}/retry-confirmation-email`,
    {
      method: "POST",
      cache: "no-store",
    },
    "Failed to retry confirmation email.",
  );
}

export function recoverWaitlistConfirmationEmail(
  registrationId: string,
): Promise<ApiResponse<WaitlistConfirmationEmailRecoveryResult>> {
  return waitlistRequest<WaitlistConfirmationEmailRecoveryResult>(
    `/api/waitlist/${encodeURIComponent(registrationId)}/recover-confirmation-email`,
    {
      method: "POST",
      cache: "no-store",
    },
    "Failed to recover confirmation email.",
  );
}

export function deleteWaitlistRegistration(
  registrationId: string,
): Promise<ApiResponse<WaitlistRegistrationDeleteResult>> {
  return waitlistRequest<WaitlistRegistrationDeleteResult>(
    `/api/waitlist/${encodeURIComponent(registrationId)}`,
    {
      method: "DELETE",
      cache: "no-store",
    },
    "Failed to delete waitlist registration.",
  );
}

export function resolveWaitlistReconciliation(
  registrationId: string,
  body: {
    action: "CONFIRM_PROVIDER_ACCEPTED" | "CONFIRM_NOT_ACCEPTED" | "KEEP_BLOCKED";
    reason: string;
    providerMessageId?: string;
  },
): Promise<ApiResponse<WaitlistReconciliationResolveResult>> {
  return waitlistRequest<WaitlistReconciliationResolveResult>(
    `/api/waitlist/${encodeURIComponent(registrationId)}/reconciliation`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    },
    "Failed to resolve confirmation email reconciliation.",
  );
}

export function fetchWaitlistCampaigns(input: {
  page: number;
  limit: number;
}): Promise<ApiResponse<PaginatedWaitlistCampaigns>> {
  const searchParams = new URLSearchParams({
    page: String(input.page),
    limit: String(input.limit),
  });
  return waitlistRequest<PaginatedWaitlistCampaigns>(
    `/api/waitlist/campaigns?${searchParams.toString()}`,
    { cache: "no-store" },
    "Failed to load campaigns.",
  );
}

export function createWaitlistCampaign(
  body: CreateWaitlistCampaignInput,
  idempotencyKey?: string,
): Promise<ApiResponse<WaitlistCampaignDetail>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (idempotencyKey) {
    headers["Idempotency-Key"] = idempotencyKey;
  }
  return waitlistRequest<WaitlistCampaignDetail>(
    "/api/waitlist/campaigns",
    {
      method: "POST",
      headers,
      body: JSON.stringify({
        name: body.name,
        subject: body.subject,
        body: body.body,
      }),
      cache: "no-store",
    },
    "Failed to create campaign.",
  );
}

export function fetchWaitlistCampaignDetail(
  campaignId: string,
  input: { page: number; limit: number },
): Promise<ApiResponse<WaitlistCampaignDetailResponse>> {
  const searchParams = new URLSearchParams({
    page: String(input.page),
    limit: String(input.limit),
  });
  return waitlistRequest<WaitlistCampaignDetailResponse>(
    `/api/waitlist/campaigns/${encodeURIComponent(campaignId)}?${searchParams.toString()}`,
    { cache: "no-store" },
    "Failed to load campaign.",
  );
}

export function startWaitlistCampaign(
  campaignId: string,
): Promise<ApiResponse<WaitlistCampaignStartResult>> {
  return waitlistRequest<WaitlistCampaignStartResult>(
    `/api/waitlist/campaigns/${encodeURIComponent(campaignId)}/start`,
    {
      method: "POST",
      cache: "no-store",
    },
    "Failed to start campaign.",
  );
}

export function retryFailedWaitlistCampaignRecipients(
  campaignId: string,
): Promise<ApiResponse<WaitlistCampaignRetryFailedResult>> {
  return waitlistRequest<WaitlistCampaignRetryFailedResult>(
    `/api/waitlist/campaigns/${encodeURIComponent(campaignId)}/retry-failed`,
    {
      method: "POST",
      cache: "no-store",
    },
    "Failed to retry failed recipients.",
  );
}

export function fetchWaitlistOperationalSettings(): Promise<
  ApiResponse<WaitlistOperationalSettingsSnapshot>
> {
  return waitlistRequest<WaitlistOperationalSettingsSnapshot>(
    "/api/waitlist/settings",
    { cache: "no-store" },
    "Failed to load waitlist operational settings.",
  );
}

export function updateWaitlistOperationalSettings(
  body: UpdateWaitlistOperationalSettingsInput,
): Promise<ApiResponse<WaitlistOperationalSettingsSnapshot>> {
  return waitlistRequest<WaitlistOperationalSettingsSnapshot>(
    "/api/waitlist/settings",
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    },
    "Failed to update waitlist operational settings.",
  );
}
