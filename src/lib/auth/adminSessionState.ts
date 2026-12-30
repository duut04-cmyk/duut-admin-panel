import type { AdminAccount } from "@/data/settingsTypes";

export type AdminSessionFailureKind =
  | "unauthenticated"
  | "session-expired"
  | "forbidden"
  | "backend-unavailable"
  | "timeout"
  | "network-error"
  | "invalid-response"
  | "service-error";

export type AdminSessionFailure = {
  kind: AdminSessionFailureKind;
  status: number;
  message: string;
  retryable: boolean;
};

export type AdminSessionFetchOutcome =
  | { status: "authenticated"; account: AdminAccount }
  | { status: "failed"; failure: AdminSessionFailure };

export type ClassifyAdminSessionFailureInput = {
  status?: number | null;
  errorCode?: string | null;
  message?: string | null;
  errorName?: string | null;
};

const SESSION_EXPIRED_CODES = new Set([
  "TOKEN_EXPIRED",
  "INVALID_ACCESS_TOKEN",
  "SESSION_EXPIRED",
]);

function failure(
  kind: AdminSessionFailureKind,
  status: number,
  message: string,
  retryable: boolean,
): AdminSessionFailure {
  return { kind, status, message, retryable };
}

/**
 * Classifies an Admin session verification failure without treating every
 * failure as an outage or as a signed-out session. Only explicit 401
 * responses mean the session is no longer valid; 403 means the authenticated
 * principal lacks admin authorization; transport/gateway failures preserve the
 * session cookies and are surfaced as retryable service states.
 */
export function classifyAdminSessionFailure(
  input: ClassifyAdminSessionFailureInput,
): AdminSessionFailure {
  const status = typeof input.status === "number" ? input.status : null;
  const code = input.errorCode?.trim().toUpperCase() ?? "";
  const message = input.message?.trim() ?? "";
  const errorName = input.errorName?.trim() ?? "";

  if (status === null) {
    if (errorName === "AbortError" || errorName === "TimeoutError") {
      return failure(
        "timeout",
        0,
        "The admin service took too long to respond. Your session is preserved. Please try again.",
        true,
      );
    }
    return failure(
      "network-error",
      0,
      "Unable to reach the admin service. Check your connection. Your session is preserved.",
      true,
    );
  }

  if (status === 401) {
    if (
      SESSION_EXPIRED_CODES.has(code) ||
      /expired|invalid or expired access token/i.test(message)
    ) {
      return failure(
        "session-expired",
        401,
        "Your admin session has expired. Sign in again to continue.",
        false,
      );
    }
    return failure(
      "unauthenticated",
      401,
      "Authentication is required. Sign in to continue.",
      false,
    );
  }

  if (status === 403) {
    return failure(
      "forbidden",
      403,
      "Your account does not have permission to access the admin panel.",
      false,
    );
  }

  if (status === 502) {
    return failure(
      "invalid-response",
      502,
      "The admin service returned an invalid response. Your session is preserved. Please try again.",
      true,
    );
  }

  if (status === 503) {
    return failure(
      "backend-unavailable",
      503,
      "The admin service is temporarily unavailable. Your session is preserved. Please try again.",
      true,
    );
  }

  if (status === 504) {
    return failure(
      "timeout",
      504,
      "The admin service took too long to respond. Your session is preserved. Please try again.",
      true,
    );
  }

  if (status >= 500) {
    return failure(
      "service-error",
      status,
      "The admin service encountered an error. Your session is preserved. Please try again.",
      true,
    );
  }

  return failure(
    "service-error",
    status,
    message || "The admin session could not be verified. Please try again.",
    true,
  );
}

export function isSessionRejectedFailure(failure: AdminSessionFailure): boolean {
  return failure.kind === "unauthenticated" || failure.kind === "session-expired";
}

export function isForbiddenFailure(failure: AdminSessionFailure): boolean {
  return failure.kind === "forbidden";
}

export function isServiceUnavailableFailure(failure: AdminSessionFailure): boolean {
  return (
    failure.kind === "backend-unavailable" ||
    failure.kind === "timeout" ||
    failure.kind === "network-error" ||
    failure.kind === "invalid-response" ||
    failure.kind === "service-error"
  );
}
