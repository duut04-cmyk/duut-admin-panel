import { NextResponse } from "next/server";
import { backendFetch, parseBackendJson } from "../backendClient";
import {
  applyAdminSessionCookies,
  applyClearAdminSessionCookie,
  shouldClearAdminSessionOnBackendResponse,
  type AdminSessionTokens,
  type BackendErrorEnvelope,
} from "../auth/sessionFromBackend";
import {
  refreshAdminSessionFromCookies,
  type AdminRefreshOutcome,
} from "../auth/adminRefresh";

export type BackendJsonEnvelope<T = unknown> = BackendErrorEnvelope & {
  success: boolean;
  data?: T;
};

type BackendFetchFn = typeof backendFetch;

export type ProxyBackendJsonDeps = {
  fetch: BackendFetchFn;
  parse: typeof parseBackendJson;
  refreshSession?: () => Promise<AdminRefreshOutcome>;
};

const defaultDeps: ProxyBackendJsonDeps = {
  fetch: backendFetch,
  parse: parseBackendJson,
  refreshSession: refreshAdminSessionFromCookies,
};

export type BackendJsonRequestInit = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: string;
  headers?: Record<string, string>;
};

type BackendJsonAttemptInit = BackendJsonRequestInit & {
  accessToken?: string;
};

export type BackendJsonFetchResult<T> = {
  response: Response;
  data: BackendJsonEnvelope<T>;
  refreshed: AdminSessionTokens | null;
  refreshUnavailable: boolean;
};

export type BackendJsonResponseValidator<T> = (data: unknown) => T;

type BackendRequestAttempt<T> =
  | { ok: true; response: Response; data: BackendJsonEnvelope<T> }
  | { ok: false; response: Response; data: BackendJsonEnvelope<T> };

function isBackendJsonEnvelope<T>(value: unknown): value is BackendJsonEnvelope<T> {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { success?: unknown }).success === "boolean"
  );
}

function failedAttempt<T>(
  status: 502 | 503 | 504,
  message: string,
): BackendRequestAttempt<T> {
  const response = new Response(
    JSON.stringify({ success: false, error: { message } }),
    {
      status,
      headers: { "Content-Type": "application/json" },
    },
  );
  return {
    ok: false,
    response,
    data: { success: false, error: { message } },
  };
}

async function fetchAndParseBackendJson<T>(
  deps: ProxyBackendJsonDeps,
  path: string,
  init?: BackendJsonAttemptInit,
): Promise<BackendRequestAttempt<T>> {
  let response: Response;
  try {
    response = await callBackendFetch(deps, path, init);
  } catch (error) {
    const name =
      error && typeof error === "object" && "name" in error
        ? String((error as { name?: unknown }).name ?? "")
        : "";
    if (name === "AbortError" || name === "TimeoutError") {
      return failedAttempt<T>(504, "Backend service timed out. Please try again.");
    }
    return failedAttempt<T>(
      503,
      "Backend service is temporarily unavailable. Please try again.",
    );
  }

  let parsed: unknown;
  try {
    parsed = await deps.parse<BackendJsonEnvelope<T>>(response);
  } catch {
    return failedAttempt<T>(
      502,
      "Backend returned an invalid response. Please try again.",
    );
  }

  if (!isBackendJsonEnvelope<T>(parsed)) {
    return failedAttempt<T>(
      502,
      "Backend returned an invalid response. Please try again.",
    );
  }

  return { ok: true, response, data: parsed };
}

function callBackendFetch(
  deps: ProxyBackendJsonDeps,
  path: string,
  init?: BackendJsonAttemptInit,
): Promise<Response> {
  if (!init || Object.keys(init).length === 0) {
    return deps.fetch(path);
  }
  return deps.fetch(path, init);
}

/**
 * Executes a backend JSON request with at-most-one admin session refresh retry.
 * Refresh only triggers on explicit invalid/expired access-token responses, and
 * the retried operation uses the refreshed access token without mutating the
 * original request body.
 */
export async function fetchBackendJson<T>(
  path: string,
  init: BackendJsonRequestInit = {},
  deps: ProxyBackendJsonDeps = defaultDeps,
): Promise<BackendJsonFetchResult<T>> {
  let attempt = await fetchAndParseBackendJson<T>(deps, path, init);
  let refreshed: AdminSessionTokens | null = null;
  let refreshUnavailable = false;

  if (
    attempt.ok &&
    shouldClearAdminSessionOnBackendResponse(attempt.response, attempt.data) &&
    deps.refreshSession
  ) {
    const outcome = await deps.refreshSession();
    if (outcome.status === "refreshed") {
      refreshed = outcome.tokens;
      attempt = await fetchAndParseBackendJson<T>(deps, path, {
        ...init,
        accessToken: outcome.tokens.accessToken,
      });
    } else if (outcome.status === "unavailable") {
      refreshUnavailable = true;
    }
  }

  return {
    response: attempt.response,
    data: attempt.data,
    refreshed,
    refreshUnavailable,
  };
}

export function buildProxyErrorResponse<T>(
  result: BackendJsonFetchResult<T>,
  fallbackMessage: string,
): NextResponse {
  if (result.refreshUnavailable) {
    return NextResponse.json(
      {
        success: false,
        error: "Unable to verify admin session right now. Please try again.",
      },
      { status: 503 },
    );
  }
  const res = NextResponse.json(
    { success: false, error: result.data.error?.message ?? fallbackMessage },
    { status: result.response.status || 500 },
  );
  if (shouldClearAdminSessionOnBackendResponse(result.response, result.data)) {
    applyClearAdminSessionCookie(res);
  } else if (result.refreshed) {
    applyAdminSessionCookies(res, result.refreshed);
  }
  return res;
}

function buildInvalidBackendResponse<T>(
  result: BackendJsonFetchResult<T>,
): NextResponse {
  const res = NextResponse.json(
    {
      success: false,
      error: "Backend returned an invalid response. Please try again.",
    },
    { status: 502 },
  );
  if (result.refreshed) {
    applyAdminSessionCookies(res, result.refreshed);
  }
  return res;
}

export function buildProxySuccessResponse<T>(
  result: BackendJsonFetchResult<T>,
  payload: unknown,
  successStatus?: number,
): NextResponse {
  const res =
    successStatus !== undefined
      ? NextResponse.json({ success: true, data: payload }, { status: successStatus })
      : NextResponse.json({ success: true, data: payload });
  if (result.refreshed) {
    applyAdminSessionCookies(res, result.refreshed);
  }
  return res;
}

async function proxyBackendJson<T, R = T>(
  result: BackendJsonFetchResult<T>,
  fallbackMessage: string,
  successStatus?: number,
  transform?: (data: T | undefined) => R,
  validator?: BackendJsonResponseValidator<T>,
): Promise<NextResponse> {
  if (!result.response.ok || !result.data.success) {
    return buildProxyErrorResponse(result, fallbackMessage);
  }

  let validatedData: T | undefined;
  if (validator) {
    try {
      validatedData = validator(result.data.data);
    } catch {
      return buildInvalidBackendResponse(result);
    }
  } else {
    validatedData = result.data.data;
  }

  let payload: unknown;
  try {
    payload = transform ? transform(validatedData) : validatedData;
  } catch {
    return buildInvalidBackendResponse(result);
  }
  return buildProxySuccessResponse(result, payload, successStatus);
}

export async function proxyBackendJsonGet<T, R = T>(
  path: string,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
  transform?: (data: T | undefined) => R,
  validator?: BackendJsonResponseValidator<T>,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(path, {}, deps);
  return proxyBackendJson(result, fallbackMessage, undefined, transform, validator);
}

export async function proxyBackendJsonPatch<T>(
  path: string,
  body: unknown,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
  validator?: BackendJsonResponseValidator<T>,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(
    path,
    { method: "PATCH", body: JSON.stringify(body) },
    deps,
  );
  return proxyBackendJson(result, fallbackMessage, undefined, undefined, validator);
}

export async function proxyBackendJsonPostNoBody<T>(
  path: string,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
  validator?: BackendJsonResponseValidator<T>,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(path, { method: "POST" }, deps);
  return proxyBackendJson(
    result,
    fallbackMessage,
    result.response.status || 200,
    undefined,
    validator,
  );
}

export async function proxyBackendJsonPost<T>(
  path: string,
  body: unknown,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
  validator?: BackendJsonResponseValidator<T>,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(
    path,
    { method: "POST", body: JSON.stringify(body) },
    deps,
  );
  return proxyBackendJson(
    result,
    fallbackMessage,
    result.response.status || 201,
    undefined,
    validator,
  );
}

/**
 * POST with an explicit, already-validated allowlist of extra request headers.
 * Existing callers of proxyBackendJsonPost remain unchanged.
 */
export async function proxyBackendJsonPostWithHeaders<T>(
  path: string,
  body: unknown,
  headers: Record<string, string>,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
  validator?: BackendJsonResponseValidator<T>,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(
    path,
    { method: "POST", body: JSON.stringify(body), headers },
    deps,
  );
  return proxyBackendJson(
    result,
    fallbackMessage,
    result.response.status || 201,
    undefined,
    validator,
  );
}

export async function proxyBackendJsonPut<T>(
  path: string,
  body: unknown,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(
    path,
    { method: "PUT", body: JSON.stringify(body) },
    deps,
  );
  return proxyBackendJson(result, fallbackMessage);
}

export async function proxyBackendJsonDelete<T>(
  path: string,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
  validator?: BackendJsonResponseValidator<T>,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(path, { method: "DELETE" }, deps);
  return proxyBackendJson(
    result,
    fallbackMessage,
    result.response.status || 200,
    undefined,
    validator,
  );
}
