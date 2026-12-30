import { getBackendApiUrl } from "../backendClient";
import { getRefreshToken } from "../backendAuth";
import type { AdminSessionTokens } from "./sessionFromBackend";

export type AdminRefreshOutcome =
  | { status: "refreshed"; tokens: AdminSessionTokens }
  | { status: "invalid" }
  | { status: "unavailable" };

export async function refreshAdminSessionWithToken(input: {
  refreshToken: string;
  backendApiUrl?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<AdminRefreshOutcome> {
  const refreshToken = input.refreshToken.trim();
  if (!refreshToken) {
    return { status: "invalid" };
  }
  const baseUrl = (input.backendApiUrl ?? getBackendApiUrl())?.replace(/\/$/, "");
  if (!baseUrl) {
    return { status: "unavailable" };
  }
  const fetchImpl = input.fetchImpl ?? fetch;
  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), 10_000);

  let response: Response;
  try {
    response = await fetchImpl(`${baseUrl}/api/v1/auth/refresh`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
      signal: timeoutController.signal,
    });
  } catch {
    // Network/timeout outcome is uncertain. Do not blindly retry the consumed
    // token; the backend's PostgreSQL transaction is the source of truth and
    // the caller preserves cookies until a definitive outcome is known.
    return { status: "unavailable" };
  } finally {
    clearTimeout(timeoutId);
  }

  // 409 REFRESH_CONCURRENT/REFRESH_ALREADY_ROTATED means another request in
  // the shared PostgreSQL coordination path owns the rotation. It is transient
  // contention, never invalid credentials, and must not clear cookies.
  if (
    response.status === 400 ||
    response.status === 401 ||
    response.status === 403 ||
    response.status === 404 ||
    response.status === 422
  ) {
    return { status: "invalid" };
  }
  if (!response.ok) {
    return { status: "unavailable" };
  }

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { status: "unavailable" };
  }
  const parsed = body as {
    success?: boolean;
    data?: { accessToken?: string; refreshToken?: string; expiresIn?: number };
    error?: { code?: string };
  };
  if (parsed.success !== true) {
    return parsed.error?.code ? { status: "invalid" } : { status: "unavailable" };
  }
  const accessToken = parsed.data?.accessToken;
  const nextRefreshToken = parsed.data?.refreshToken;
  const expiresIn = parsed.data?.expiresIn;
  if (
    !accessToken ||
    !nextRefreshToken ||
    typeof expiresIn !== "number" ||
    !Number.isFinite(expiresIn) ||
    expiresIn <= 0
  ) {
    return { status: "unavailable" };
  }
  return {
    status: "refreshed",
    tokens: {
      accessToken,
      refreshToken: nextRefreshToken,
      expiresIn,
    },
  };
}

/**
 * Compatibility wrapper: refresh coordination is now performed atomically in
 * PostgreSQL by the backend. No process-local rotated-credential cache exists.
 */
export function refreshAdminSessionSingleFlight(
  refreshToken: string,
  fetchImpl?: typeof fetch,
): Promise<AdminRefreshOutcome> {
  const key = refreshToken.trim();
  if (!key) {
    return Promise.resolve({ status: "invalid" });
  }
  return refreshAdminSessionWithToken({ refreshToken: key, fetchImpl });
}

export async function refreshAdminSessionFromCookies(): Promise<AdminRefreshOutcome> {
  const refreshToken = await getRefreshToken();
  if (!refreshToken) {
    return { status: "invalid" };
  }
  return refreshAdminSessionSingleFlight(refreshToken);
}

/** Kept for test compatibility; there is no process-local coordination state. */
export function resetAdminRefreshStateForTests(): void {
  // No-op: PostgreSQL is the only shared coordination store.
}
