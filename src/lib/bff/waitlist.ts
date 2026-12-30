export const WAITLIST_REGISTRATION_LIST_QUERY_KEYS = [
  "page",
  "limit",
  "search",
  "status",
  "eligibilityStatus",
  "confirmationEmailStatus",
  "from",
  "to",
] as const;

export const WAITLIST_CAMPAIGN_LIST_QUERY_KEYS = ["page", "limit"] as const;

export const WAITLIST_CAMPAIGN_DETAIL_QUERY_KEYS = ["page", "limit"] as const;

export const WAITLIST_IDEMPOTENCY_HEADER = "Idempotency-Key";
export const WAITLIST_MAX_IDEMPOTENCY_KEY_LENGTH = 128;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isValidUuid(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed !== value || trimmed.length === 0) {
    return false;
  }
  if (trimmed.includes("/") || trimmed.includes("..")) {
    return false;
  }
  return UUID_PATTERN.test(trimmed);
}

export function isValidWaitlistRegistrationId(registrationId: string): boolean {
  return isValidUuid(registrationId);
}

export function isValidWaitlistCampaignId(campaignId: string): boolean {
  return isValidUuid(campaignId);
}

function buildAllowlistedQueryPath(
  basePath: string,
  searchParams: URLSearchParams,
  allowedKeys: readonly string[],
): string {
  const allowed = new URLSearchParams();
  for (const key of allowedKeys) {
    const value = searchParams.get(key);
    if (value !== null && value.trim() !== "") {
      allowed.set(key, value.trim());
    }
  }
  const query = allowed.toString();
  return query ? `${basePath}?${query}` : basePath;
}

export function buildWaitlistRegistrationsListBackendPath(
  searchParams: URLSearchParams,
): string {
  return buildAllowlistedQueryPath(
    "/api/v1/admin/waitlist",
    searchParams,
    WAITLIST_REGISTRATION_LIST_QUERY_KEYS,
  );
}

export function buildWaitlistStatsBackendPath(): string {
  return "/api/v1/admin/waitlist/stats";
}

export function buildWaitlistPolicyBackendPath(): string {
  return "/api/v1/waitlist/policy";
}

export function buildUnmatchedWaitlistWebhookEventsBackendPath(
  searchParams: URLSearchParams,
): string {
  return buildAllowlistedQueryPath(
    "/api/v1/admin/waitlist/webhook-events/unmatched",
    searchParams,
    WAITLIST_CAMPAIGN_LIST_QUERY_KEYS,
  );
}

export function waitlistRegistrationDetailBackendPath(registrationId: string): string {
  return `/api/v1/admin/waitlist/${encodeURIComponent(registrationId)}`;
}

export function waitlistRegistrationRetryConfirmationEmailBackendPath(
  registrationId: string,
): string {
  return `/api/v1/admin/waitlist/${encodeURIComponent(registrationId)}/retry-confirmation-email`;
}

export function waitlistRegistrationRecoverConfirmationEmailBackendPath(
  registrationId: string,
): string {
  return `/api/v1/admin/waitlist/${encodeURIComponent(registrationId)}/recover-confirmation-email`;
}

export function waitlistRegistrationReconciliationBackendPath(
  registrationId: string,
): string {
  return `/api/v1/admin/waitlist/${encodeURIComponent(registrationId)}/reconciliation`;
}

export function buildWaitlistCampaignListBackendPath(
  searchParams: URLSearchParams,
): string {
  return buildAllowlistedQueryPath(
    "/api/v1/admin/waitlist/campaigns",
    searchParams,
    WAITLIST_CAMPAIGN_LIST_QUERY_KEYS,
  );
}

export function waitlistCampaignsCreateBackendPath(): string {
  return "/api/v1/admin/waitlist/campaigns";
}

export function buildWaitlistCampaignDetailBackendPath(
  campaignId: string,
  searchParams: URLSearchParams,
): string {
  return buildAllowlistedQueryPath(
    `/api/v1/admin/waitlist/campaigns/${encodeURIComponent(campaignId)}`,
    searchParams,
    WAITLIST_CAMPAIGN_DETAIL_QUERY_KEYS,
  );
}

export function waitlistCampaignStartBackendPath(campaignId: string): string {
  return `/api/v1/admin/waitlist/campaigns/${encodeURIComponent(campaignId)}/start`;
}

export function waitlistCampaignRetryFailedBackendPath(campaignId: string): string {
  return `/api/v1/admin/waitlist/campaigns/${encodeURIComponent(campaignId)}/retry-failed`;
}

export function waitlistOperationalSettingsBackendPath(): string {
  return "/api/v1/admin/waitlist/settings";
}
