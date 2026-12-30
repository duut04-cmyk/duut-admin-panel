import { getAccessToken } from "./backendAuth";

export type BackendFetchOptions = Omit<RequestInit, "headers"> & {
  headers?: Record<string, string>;
  /** Internal: explicit access token used after a server-side refresh retry. */
  accessToken?: string | null;
};

export function getBackendApiUrl(): string | null {
  const url = process.env.BACKEND_API_URL?.trim();
  return url || null;
}

export const DEFAULT_BACKEND_REQUEST_TIMEOUT_MS = 15_000;

export function getBackendRequestTimeoutMs(): number {
  const raw = process.env.BACKEND_REQUEST_TIMEOUT_MS?.trim();
  if (!raw) return DEFAULT_BACKEND_REQUEST_TIMEOUT_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_BACKEND_REQUEST_TIMEOUT_MS;
  }
  return Math.floor(parsed);
}

export async function backendFetch(
  path: string,
  options: BackendFetchOptions = {},
): Promise<Response> {
  const baseUrl = getBackendApiUrl();
  if (!baseUrl) {
    return new Response(
      JSON.stringify({
        success: false,
        error: { message: "BACKEND_API_URL is not configured." },
      }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  }

  const { accessToken, ...fetchOptions } = options;
  const token = accessToken !== undefined ? accessToken : await getAccessToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...fetchOptions.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const url = `${baseUrl.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`;

  const controller = new AbortController();
  const externalSignal = fetchOptions.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }
  const timeoutId = setTimeout(() => controller.abort(), getBackendRequestTimeoutMs());

  try {
    return await fetch(url, {
      ...fetchOptions,
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", onExternalAbort);
  }
}

export async function parseBackendJson<T>(response: Response): Promise<T> {
  return (await response.json()) as T;
}
