import type { CreateWaitlistCampaignInput } from "@/data/waitlistTypes";

export const CAMPAIGN_NAME_MAX_LENGTH = 120;
export const CAMPAIGN_SUBJECT_MAX_LENGTH = 200;
export const CAMPAIGN_BODY_MAX_LENGTH = 5000;

export type CampaignFormValues = CreateWaitlistCampaignInput;

export type CampaignFormErrors = {
  name?: string;
  subject?: string;
  body?: string;
};

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function normalizeCampaignFormValues(
  input: CampaignFormValues,
): CampaignFormValues {
  return {
    name: input.name.trim(),
    subject: input.subject.trim(),
    body: input.body.trim().replaceAll("\r\n", "\n").replaceAll("\r", "\n"),
  };
}

export function validateCampaignForm(raw: CampaignFormValues): CampaignFormErrors {
  const values = normalizeCampaignFormValues(raw);
  const errors: CampaignFormErrors = {};

  if (!values.name) {
    errors.name = "Campaign name is required.";
  } else if (values.name.length < 2) {
    errors.name = "Campaign name is too short.";
  } else if (values.name.length > CAMPAIGN_NAME_MAX_LENGTH) {
    errors.name = `Campaign name must be ${CAMPAIGN_NAME_MAX_LENGTH} characters or fewer.`;
  } else if (hasControlCharacter(values.name)) {
    errors.name = "Campaign name contains invalid control characters.";
  }

  if (!values.subject) {
    errors.subject = "Campaign subject is required.";
  } else if (values.subject.length < 3) {
    errors.subject = "Campaign subject is too short.";
  } else if (values.subject.length > CAMPAIGN_SUBJECT_MAX_LENGTH) {
    errors.subject = `Campaign subject must be ${CAMPAIGN_SUBJECT_MAX_LENGTH} characters or fewer.`;
  } else if (hasControlCharacter(values.subject)) {
    errors.subject =
      "Campaign subject must be a single line without control characters.";
  }

  if (!values.body) {
    errors.body = "Campaign body is required.";
  } else if (values.body.length > CAMPAIGN_BODY_MAX_LENGTH) {
    errors.body = `Campaign body must be ${CAMPAIGN_BODY_MAX_LENGTH} characters or fewer.`;
  } else if (values.body.includes("\u0000")) {
    errors.body = "Campaign body contains invalid characters.";
  }

  return errors;
}

export function buildCampaignPreview(input: CampaignFormValues): CampaignFormValues {
  return normalizeCampaignFormValues(input);
}

export function createCampaignIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === "function") {
    return `campaign-${globalThis.crypto.randomUUID()}`;
  }
  return `campaign-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Keeps the same idempotency key for retries of one logical create attempt,
 * including after an uncertain network or server outcome. A successful create
 * or a 409 key-conflict ends that attempt key.
 */
export function resolveCampaignAttemptKeyAfterResult(
  currentKey: string | null,
  result: { success: boolean; status?: number },
): string | null {
  if (result.success) return null;
  if (result.status === 409) return null;
  return currentKey;
}

export function ensureCampaignIdempotencyKey(
  currentKey: string | null,
  generator: () => string = createCampaignIdempotencyKey,
): string {
  return currentKey ?? generator();
}
