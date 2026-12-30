import { NextResponse } from "next/server";
import {
  WAITLIST_IDEMPOTENCY_HEADER,
  WAITLIST_MAX_IDEMPOTENCY_KEY_LENGTH,
  buildUnmatchedWaitlistWebhookEventsBackendPath,
  buildWaitlistCampaignDetailBackendPath,
  buildWaitlistCampaignListBackendPath,
  buildWaitlistRegistrationsListBackendPath,
  buildWaitlistStatsBackendPath,
  buildWaitlistPolicyBackendPath,
  isValidWaitlistCampaignId,
  isValidWaitlistRegistrationId,
  waitlistCampaignRetryFailedBackendPath,
  waitlistCampaignStartBackendPath,
  waitlistCampaignsCreateBackendPath,
  waitlistRegistrationDetailBackendPath,
  waitlistRegistrationRecoverConfirmationEmailBackendPath,
  waitlistRegistrationRetryConfirmationEmailBackendPath,
  waitlistRegistrationReconciliationBackendPath,
  waitlistOperationalSettingsBackendPath,
} from "./waitlist";
import {
  proxyBackendJsonDelete,
  proxyBackendJsonGet,
  proxyBackendJsonPost,
  proxyBackendJsonPostNoBody,
  proxyBackendJsonPostWithHeaders,
  proxyBackendJsonPatch,
  type ProxyBackendJsonDeps,
} from "./proxyBackendJson";
import {
  validateWaitlistCampaignDetailPayload,
  validateWaitlistCampaignDetailResponsePayload,
  validateWaitlistCampaignListPayload,
  validateWaitlistCampaignRetryFailedPayload,
  validateWaitlistCampaignStartPayload,
  validateWaitlistConfirmationEmailRecoveryPayload,
  validateWaitlistConfirmationEmailRetryPayload,
  validateWaitlistRegistrationDeletePayload,
  validateWaitlistRegistrationDetailPayload,
  validateWaitlistRegistrationListPayload,
  validateWaitlistReconciliationResolvePayload,
  validateWaitlistStatsPayload,
  validateWaitlistPolicyPayload,
  validateWaitlistWorkerReadinessPayload,
  validateWaitlistUnmatchedWebhookEventsPayload,
  validateWaitlistOperationalSettingsPayload,
} from "./waitlistResponseValidation";
import type {
  CreateWaitlistCampaignInput,
  PaginatedWaitlistCampaigns,
  WaitlistCampaignDetail,
  WaitlistCampaignDetailResponse,
  WaitlistCampaignRetryFailedResult,
  WaitlistCampaignStartResult,
  WaitlistConfirmationEmailRecoveryResult,
  WaitlistConfirmationEmailRetryResult,
  WaitlistConfirmationReconciliationAction,
  WaitlistReconciliationResolveResult,
  WaitlistRegistrationDeleteResult,
  WaitlistRegistrationDetail,
  PaginatedWaitlistRegistrations,
  WaitlistStats,
  WaitlistPolicySnapshot,
  WaitlistReadinessSnapshot,
  PaginatedWaitlistUnmatchedWebhookEvents,
  WaitlistOperationalSettingsSnapshot,
  UpdateWaitlistOperationalSettingsInput,
} from "@/data/waitlistTypes";

const INVALID_REGISTRATION_ID_MESSAGE = "Invalid waitlist registration id.";
const INVALID_CAMPAIGN_ID_MESSAGE = "Invalid campaign id.";
const MAX_CAMPAIGN_NAME_LENGTH = 120;
const MAX_CAMPAIGN_SUBJECT_LENGTH = 200;
const MAX_CAMPAIGN_BODY_LENGTH = 5000;
const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]+$/;

function rejectBadRequest(message: string): NextResponse {
  return NextResponse.json({ success: false, error: message }, { status: 400 });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

function parseCreateCampaignBody(raw: unknown): CreateWaitlistCampaignInput | string {
  if (!isRecord(raw)) {
    return "Invalid request body.";
  }
  for (const key of Object.keys(raw)) {
    if (key !== "name" && key !== "subject" && key !== "body") {
      return `Unknown campaign field: ${key}`;
    }
  }

  const nameRaw = raw.name;
  const subjectRaw = raw.subject;
  const bodyRaw = raw.body;

  if (
    typeof nameRaw !== "string" ||
    typeof subjectRaw !== "string" ||
    typeof bodyRaw !== "string"
  ) {
    return "name, subject, and body are required strings.";
  }

  const name = nameRaw.trim();
  const subject = subjectRaw.trim();
  const body = bodyRaw.trim().replaceAll("\r\n", "\n").replaceAll("\r", "\n");

  if (name.length < 2) return "Campaign name is too short.";
  if (name.length > MAX_CAMPAIGN_NAME_LENGTH) {
    return "Campaign name is too long.";
  }
  if (hasControlCharacter(name)) {
    return "Campaign name contains invalid control characters.";
  }
  if (subject.length < 3) return "Campaign subject is too short.";
  if (subject.length > MAX_CAMPAIGN_SUBJECT_LENGTH) {
    return "Campaign subject is too long.";
  }
  if (hasControlCharacter(subject)) {
    return "Campaign subject must be a single line without control characters.";
  }
  if (body.length < 1) return "Campaign body is required.";
  if (body.length > MAX_CAMPAIGN_BODY_LENGTH) {
    return "Campaign body is too long.";
  }
  if (body.includes("\u0000")) {
    return "Campaign body contains invalid characters.";
  }

  return { name, subject, body };
}

function parseIdempotencyKey(request: Request): { value?: string; error?: string } {
  const raw = request.headers.get(WAITLIST_IDEMPOTENCY_HEADER);
  if (raw === null) return {};
  const trimmed = raw.trim();
  if (!trimmed) return {};
  if (trimmed.length > WAITLIST_MAX_IDEMPOTENCY_KEY_LENGTH) {
    return { error: "Idempotency-Key is too long." };
  }
  if (!IDEMPOTENCY_KEY_PATTERN.test(trimmed)) {
    return { error: "Idempotency-Key contains invalid characters." };
  }
  return { value: trimmed };
}

export async function handleWaitlistRegistrationsListGet(
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const path = buildWaitlistRegistrationsListBackendPath(
    new URL(request.url).searchParams,
  );
  return proxyBackendJsonGet<PaginatedWaitlistRegistrations>(
    path,
    "Failed to load waitlist registrations.",
    deps,
    undefined,
    validateWaitlistRegistrationListPayload,
  );
}

export async function handleWaitlistStatsGet(
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonGet<WaitlistStats>(
    buildWaitlistStatsBackendPath(),
    "Failed to load waitlist statistics.",
    deps,
    undefined,
    validateWaitlistStatsPayload,
  );
}

export async function handleWaitlistPolicyGet(
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonGet<WaitlistPolicySnapshot>(
    buildWaitlistPolicyBackendPath(),
    "Failed to load waitlist policy.",
    deps,
    undefined,
    validateWaitlistPolicyPayload,
  );
}

export async function handleWaitlistRegistrationDetailGet(
  registrationId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistRegistrationId(registrationId)) {
    return rejectBadRequest(INVALID_REGISTRATION_ID_MESSAGE);
  }
  return proxyBackendJsonGet<WaitlistRegistrationDetail>(
    waitlistRegistrationDetailBackendPath(registrationId),
    "Failed to load waitlist registration.",
    deps,
    undefined,
    validateWaitlistRegistrationDetailPayload,
  );
}

export async function handleWaitlistRegistrationDelete(
  registrationId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistRegistrationId(registrationId)) {
    return rejectBadRequest(INVALID_REGISTRATION_ID_MESSAGE);
  }
  return proxyBackendJsonDelete<WaitlistRegistrationDeleteResult>(
    waitlistRegistrationDetailBackendPath(registrationId),
    "Failed to delete waitlist registration.",
    deps,
    validateWaitlistRegistrationDeletePayload,
  );
}

export async function handleWaitlistRegistrationRetryConfirmationEmailPost(
  registrationId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistRegistrationId(registrationId)) {
    return rejectBadRequest(INVALID_REGISTRATION_ID_MESSAGE);
  }
  return proxyBackendJsonPostNoBody<WaitlistConfirmationEmailRetryResult>(
    waitlistRegistrationRetryConfirmationEmailBackendPath(registrationId),
    "Failed to retry confirmation email.",
    deps,
    validateWaitlistConfirmationEmailRetryPayload,
  );
}

export async function handleWaitlistRegistrationRecoverConfirmationEmailPost(
  registrationId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistRegistrationId(registrationId)) {
    return rejectBadRequest(INVALID_REGISTRATION_ID_MESSAGE);
  }
  return proxyBackendJsonPostNoBody<WaitlistConfirmationEmailRecoveryResult>(
    waitlistRegistrationRecoverConfirmationEmailBackendPath(registrationId),
    "Failed to recover confirmation email.",
    deps,
    validateWaitlistConfirmationEmailRecoveryPayload,
  );
}

const RECONCILIATION_ACTIONS = new Set<WaitlistConfirmationReconciliationAction>([
  "CONFIRM_PROVIDER_ACCEPTED",
  "CONFIRM_NOT_ACCEPTED",
  "KEEP_BLOCKED",
]);
const PROVIDER_MESSAGE_ID_PATTERN = /^[A-Za-z0-9._:-]{1,256}$/;

function parseReconciliationBody(raw: unknown):
  | {
      action: WaitlistConfirmationReconciliationAction;
      reason: string;
      providerMessageId?: string;
    }
  | string {
  if (!isRecord(raw)) return "Invalid request body.";
  for (const key of Object.keys(raw)) {
    if (key !== "action" && key !== "reason" && key !== "providerMessageId") {
      return `Unknown reconciliation field: ${key}`;
    }
  }
  const action = raw.action;
  if (
    typeof action !== "string" ||
    !RECONCILIATION_ACTIONS.has(action as WaitlistConfirmationReconciliationAction)
  ) {
    return "Invalid reconciliation action.";
  }
  if (typeof raw.reason !== "string")
    return "A specific reconciliation reason is required.";
  const reason = raw.reason.trim();
  if (reason.length < 8 || reason.length > 500 || hasControlCharacter(reason)) {
    return "Reconciliation reason must be 8-500 printable characters.";
  }
  let providerMessageId: string | undefined;
  if (raw.providerMessageId !== undefined) {
    if (typeof raw.providerMessageId !== "string")
      return "Invalid provider message id.";
    const trimmed = raw.providerMessageId.trim();
    if (!PROVIDER_MESSAGE_ID_PATTERN.test(trimmed))
      return "Invalid provider message id.";
    providerMessageId = trimmed;
  }
  return {
    action: action as WaitlistConfirmationReconciliationAction,
    reason,
    ...(providerMessageId ? { providerMessageId } : {}),
  };
}

export async function handleWaitlistRegistrationReconciliationPost(
  registrationId: string,
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistRegistrationId(registrationId)) {
    return rejectBadRequest(INVALID_REGISTRATION_ID_MESSAGE);
  }
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return rejectBadRequest("Invalid JSON request body.");
  }
  const body = parseReconciliationBody(rawBody);
  if (typeof body === "string") return rejectBadRequest(body);
  return proxyBackendJsonPost<WaitlistReconciliationResolveResult>(
    waitlistRegistrationReconciliationBackendPath(registrationId),
    body,
    "Failed to resolve confirmation email reconciliation.",
    deps,
    validateWaitlistReconciliationResolvePayload,
  );
}

export async function handleWaitlistWorkerReadinessGet(
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonGet<WaitlistReadinessSnapshot>(
    "/api/v1/admin/waitlist/worker-readiness",
    "Failed to load waitlist worker readiness.",
    deps,
    undefined,
    validateWaitlistWorkerReadinessPayload,
  );
}

export async function handleWaitlistUnmatchedWebhookEventsGet(
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const path = buildUnmatchedWaitlistWebhookEventsBackendPath(
    new URL(request.url).searchParams,
  );
  return proxyBackendJsonGet<PaginatedWaitlistUnmatchedWebhookEvents>(
    path,
    "Failed to load unmatched webhook events.",
    deps,
    undefined,
    validateWaitlistUnmatchedWebhookEventsPayload,
  );
}

export async function handleWaitlistCampaignsListGet(
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const path = buildWaitlistCampaignListBackendPath(new URL(request.url).searchParams);
  return proxyBackendJsonGet<PaginatedWaitlistCampaigns>(
    path,
    "Failed to load campaigns.",
    deps,
    undefined,
    validateWaitlistCampaignListPayload,
  );
}

export async function handleWaitlistCampaignCreatePost(
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return rejectBadRequest("Invalid JSON request body.");
  }

  const body = parseCreateCampaignBody(rawBody);
  if (typeof body === "string") {
    return rejectBadRequest(body);
  }

  const idempotencyKey = parseIdempotencyKey(request);
  if (idempotencyKey.error) {
    return rejectBadRequest(idempotencyKey.error);
  }

  const headers: Record<string, string> = {};
  if (idempotencyKey.value) {
    headers[WAITLIST_IDEMPOTENCY_HEADER] = idempotencyKey.value;
  }

  return proxyBackendJsonPostWithHeaders<WaitlistCampaignDetail>(
    waitlistCampaignsCreateBackendPath(),
    body,
    headers,
    "Failed to create campaign.",
    deps,
    validateWaitlistCampaignDetailPayload,
  );
}

export async function handleWaitlistCampaignDetailGet(
  campaignId: string,
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistCampaignId(campaignId)) {
    return rejectBadRequest(INVALID_CAMPAIGN_ID_MESSAGE);
  }
  const path = buildWaitlistCampaignDetailBackendPath(
    campaignId,
    new URL(request.url).searchParams,
  );
  return proxyBackendJsonGet<WaitlistCampaignDetailResponse>(
    path,
    "Failed to load campaign.",
    deps,
    undefined,
    validateWaitlistCampaignDetailResponsePayload,
  );
}

export async function handleWaitlistCampaignStartPost(
  campaignId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistCampaignId(campaignId)) {
    return rejectBadRequest(INVALID_CAMPAIGN_ID_MESSAGE);
  }
  return proxyBackendJsonPostNoBody<WaitlistCampaignStartResult>(
    waitlistCampaignStartBackendPath(campaignId),
    "Failed to start campaign.",
    deps,
    validateWaitlistCampaignStartPayload,
  );
}

export async function handleWaitlistCampaignRetryFailedPost(
  campaignId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  if (!isValidWaitlistCampaignId(campaignId)) {
    return rejectBadRequest(INVALID_CAMPAIGN_ID_MESSAGE);
  }
  return proxyBackendJsonPostNoBody<WaitlistCampaignRetryFailedResult>(
    waitlistCampaignRetryFailedBackendPath(campaignId),
    "Failed to retry failed recipients.",
    deps,
    validateWaitlistCampaignRetryFailedPayload,
  );
}

export async function handleWaitlistOperationalSettingsGet(
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonGet<WaitlistOperationalSettingsSnapshot>(
    waitlistOperationalSettingsBackendPath(),
    "Failed to load waitlist operational settings.",
    deps,
    undefined,
    validateWaitlistOperationalSettingsPayload,
  );
}

function parseOperationalSettingsUpdateBody(
  raw: unknown,
): UpdateWaitlistOperationalSettingsInput | string {
  if (!isRecord(raw)) return "Invalid request body.";
  for (const key of Object.keys(raw)) {
    if (
      key !== "registrationEnabled" &&
      key !== "confirmationEmailsEnabled" &&
      key !== "expectedVersions"
    ) {
      return `Unknown waitlist setting field: ${key}`;
    }
  }
  const result: UpdateWaitlistOperationalSettingsInput = {};
  if (raw.registrationEnabled !== undefined) {
    if (typeof raw.registrationEnabled !== "boolean")
      return "registrationEnabled must be a boolean.";
    result.registrationEnabled = raw.registrationEnabled;
  }
  if (raw.confirmationEmailsEnabled !== undefined) {
    if (typeof raw.confirmationEmailsEnabled !== "boolean")
      return "confirmationEmailsEnabled must be a boolean.";
    result.confirmationEmailsEnabled = raw.confirmationEmailsEnabled;
  }
  if (raw.expectedVersions !== undefined) {
    if (!isRecord(raw.expectedVersions)) return "expectedVersions must be an object.";
    for (const key of Object.keys(raw.expectedVersions)) {
      if (key !== "registrationEnabled" && key !== "confirmationEmailsEnabled") {
        return `Unknown expectedVersions field: ${key}`;
      }
    }
    const expected: NonNullable<
      UpdateWaitlistOperationalSettingsInput["expectedVersions"]
    > = {};
    for (const key of ["registrationEnabled", "confirmationEmailsEnabled"] as const) {
      const value = raw.expectedVersions[key];
      if (value !== undefined) {
        if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
          return `expectedVersions.${key} must be a non-negative integer.`;
        }
        expected[key] = value;
      }
    }
    result.expectedVersions = expected;
  }
  if (
    result.registrationEnabled === undefined &&
    result.confirmationEmailsEnabled === undefined
  ) {
    return "At least one waitlist operational setting must be provided.";
  }
  return result;
}

export async function handleWaitlistOperationalSettingsPatch(
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return rejectBadRequest("Invalid JSON request body.");
  }
  const body = parseOperationalSettingsUpdateBody(rawBody);
  if (typeof body === "string") return rejectBadRequest(body);
  return proxyBackendJsonPatch<WaitlistOperationalSettingsSnapshot>(
    waitlistOperationalSettingsBackendPath(),
    body,
    "Failed to update waitlist operational settings.",
    deps,
    validateWaitlistOperationalSettingsPayload,
  );
}
