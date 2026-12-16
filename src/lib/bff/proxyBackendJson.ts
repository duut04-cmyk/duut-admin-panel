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
  method?: "GET" | "POST" | "PATCH" | "PUT";
  body?: string;
};

export type BackendJsonFetchResult<T> = {
  response: Response;
  data: BackendJsonEnvelope<T>;
  refreshed: AdminSessionTokens | null;
  refreshUnavailable: boolean;
};

function callBackendFetch(
  deps: ProxyBackendJsonDeps,
  path: string,
  init?: BackendJsonRequestInit,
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
  let response = await callBackendFetch(deps, path, init);
  let data = await deps.parse<BackendJsonEnvelope<T>>(response);
  let refreshed: AdminSessionTokens | null = null;
  let refreshUnavailable = false;

  if (
    shouldClearAdminSessionOnBackendResponse(response, data) &&
    deps.refreshSession
  ) {
    const outcome = await deps.refreshSession();
    if (outcome.status === "refreshed") {
      refreshed = outcome.tokens;
      response = await deps.fetch(path, {
        ...init,
        accessToken: outcome.tokens.accessToken,
      });
      data = await deps.parse<BackendJsonEnvelope<T>>(response);
    } else if (outcome.status === "unavailable") {
      refreshUnavailable = true;
    }
  }

  return { response, data, refreshed, refreshUnavailable };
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
): Promise<NextResponse> {
  if (!result.response.ok || !result.data.success) {
    return buildProxyErrorResponse(result, fallbackMessage);
  }
  const payload = transform ? transform(result.data.data) : result.data.data;
  return buildProxySuccessResponse(result, payload, successStatus);
}

export async function proxyBackendJsonGet<T, R = T>(
  path: string,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
  transform?: (data: T | undefined) => R,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(path, {}, deps);
  return proxyBackendJson(result, fallbackMessage, undefined, transform);
}

export async function proxyBackendJsonPatch<T>(
  path: string,
  body: unknown,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(
    path,
    { method: "PATCH", body: JSON.stringify(body) },
    deps,
  );
  return proxyBackendJson(result, fallbackMessage);
}

export async function proxyBackendJsonPostNoBody<T>(
  path: string,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const result = await fetchBackendJson<T>(path, { method: "POST" }, deps);
  return proxyBackendJson(
    result,
    fallbackMessage,
    result.response.status || 200,
  );
}

export async function proxyBackendJsonPost<T>(
  path: string,
  body: unknown,
  fallbackMessage: string,
  deps?: ProxyBackendJsonDeps,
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
