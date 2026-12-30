"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AdminAccount } from "@/data/settingsTypes";
import { submitAdminLogout, type AdminLogoutResult } from "@/auth/adminLogin";
import { adminApiFetch } from "@/lib/adminApiFetch";
import {
  SERVER_LOGOUT_UNCONFIRMED_CODE,
  storeAdminLogoutWarning,
} from "@/lib/auth/logoutWarning";
import {
  clearAdminSessionCache,
  getInFlightAdminAccount,
  readCachedAdminAccount,
  setInFlightAdminAccount,
  writeCachedAdminAccount,
} from "@/lib/auth/adminSessionCache";
import {
  classifyAdminSessionFailure,
  isForbiddenFailure,
  isSessionRejectedFailure,
  type AdminSessionFailure,
  type AdminSessionFetchOutcome,
} from "@/lib/auth/adminSessionState";

export type AdminSessionState =
  | { status: "loading"; account: null; failure: null }
  | { status: "authenticated"; account: AdminAccount; failure: null }
  | { status: "unauthenticated"; account: null; failure: AdminSessionFailure }
  | { status: "forbidden"; account: null; failure: AdminSessionFailure }
  | { status: "unavailable"; account: null; failure: AdminSessionFailure };

/** Client-side abort guard; BFF backend timeout (default 15s) normally fires first. */
export const ADMIN_SESSION_CLIENT_TIMEOUT_MS = 20_000;
const AUTO_RETRY_INTERVAL_MS = 15_000;

export { clearAdminSessionCache };

function stateFromOutcome(outcome: AdminSessionFetchOutcome): AdminSessionState {
  if (outcome.status === "authenticated") {
    return { status: "authenticated", account: outcome.account, failure: null };
  }
  if (isSessionRejectedFailure(outcome.failure)) {
    return { status: "unauthenticated", account: null, failure: outcome.failure };
  }
  if (isForbiddenFailure(outcome.failure)) {
    return { status: "forbidden", account: null, failure: outcome.failure };
  }
  return { status: "unavailable", account: null, failure: outcome.failure };
}

function extractErrorFields(data: unknown): {
  errorCode: string | null;
  message: string | null;
} {
  if (!data || typeof data !== "object") {
    return { errorCode: null, message: null };
  }
  const envelope = data as {
    code?: unknown;
    error?: unknown;
  };
  const topCode = typeof envelope.code === "string" ? envelope.code : null;
  if (typeof envelope.error === "string") {
    return { errorCode: topCode, message: envelope.error };
  }
  if (envelope.error && typeof envelope.error === "object") {
    const error = envelope.error as { code?: unknown; message?: unknown };
    return {
      errorCode: typeof error.code === "string" ? error.code : topCode,
      message: typeof error.message === "string" ? error.message : null,
    };
  }
  return { errorCode: topCode, message: null };
}

async function fetchAdminAccount(options?: {
  bypassCache?: boolean;
}): Promise<AdminSessionFetchOutcome> {
  const bypassCache = options?.bypassCache === true;
  if (!bypassCache) {
    const cached = readCachedAdminAccount();
    if (cached) {
      return { status: "authenticated", account: cached };
    }
    const inFlight = getInFlightAdminAccount();
    if (inFlight) {
      return inFlight;
    }
  }

  const request = (async (): Promise<AdminSessionFetchOutcome> => {
    const controller = new AbortController();
    const timeoutId = setTimeout(
      () => controller.abort(),
      ADMIN_SESSION_CLIENT_TIMEOUT_MS,
    );
    try {
      const response = await adminApiFetch("/api/auth/me", {
        cache: "no-store",
        signal: controller.signal,
      });

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        clearAdminSessionCache();
        if (response.ok) {
          return {
            status: "failed",
            failure: classifyAdminSessionFailure({ status: 502 }),
          };
        }
        const fields = extractErrorFields(null);
        return {
          status: "failed",
          failure: classifyAdminSessionFailure({
            status: response.status,
            errorCode: fields.errorCode,
            message: fields.message,
          }),
        };
      }

      const envelope = data as {
        success?: unknown;
        data?: AdminAccount;
      } | null;
      const fields = extractErrorFields(data);

      if (response.ok && envelope?.success === true && envelope.data) {
        writeCachedAdminAccount(envelope.data);
        return { status: "authenticated", account: envelope.data };
      }

      clearAdminSessionCache();
      if (response.ok) {
        return {
          status: "failed",
          failure: classifyAdminSessionFailure({ status: 502 }),
        };
      }
      return {
        status: "failed",
        failure: classifyAdminSessionFailure({
          status: response.status,
          errorCode: fields.errorCode,
          message: fields.message,
        }),
      };
    } catch (error) {
      clearAdminSessionCache();
      const errorName = error instanceof Error ? error.name : "";
      return {
        status: "failed",
        failure: classifyAdminSessionFailure({
          status: null,
          errorName,
        }),
      };
    } finally {
      clearTimeout(timeoutId);
      setInFlightAdminAccount(null);
    }
  })();

  setInFlightAdminAccount(request);
  return request;
}

export function useAdminSession(options?: { redirectOnUnauthenticated?: boolean }) {
  const router = useRouter();
  const [state, setState] = useState<AdminSessionState>({
    status: "loading",
    account: null,
    failure: null,
  });
  const [retrying, setRetrying] = useState(false);
  const mountedRef = useRef(true);

  const reload = useCallback(async () => {
    setRetrying(true);
    try {
      const outcome = await fetchAdminAccount({ bypassCache: true });
      if (mountedRef.current) {
        setState(stateFromOutcome(outcome));
      }
    } finally {
      if (mountedRef.current) {
        setRetrying(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    let cancelled = false;

    void (async () => {
      const outcome = await fetchAdminAccount();
      if (cancelled) {
        return;
      }
      setState(stateFromOutcome(outcome));
    })();

    return () => {
      cancelled = true;
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (options?.redirectOnUnauthenticated && state.status === "unauthenticated") {
      router.replace("/login");
    }
  }, [options?.redirectOnUnauthenticated, router, state.status]);

  useEffect(() => {
    if (state.status !== "unavailable" || !state.failure.retryable) {
      return;
    }
    const retryIfVisible = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void reload();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") retryIfVisible();
    };
    window.addEventListener("online", retryIfVisible);
    window.addEventListener("focus", retryIfVisible);
    document.addEventListener("visibilitychange", onVisibility);
    const intervalId = window.setInterval(retryIfVisible, AUTO_RETRY_INTERVAL_MS);
    return () => {
      window.removeEventListener("online", retryIfVisible);
      window.removeEventListener("focus", retryIfVisible);
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(intervalId);
    };
  }, [reload, state]);

  const logout = useCallback(async (): Promise<AdminLogoutResult> => {
    clearAdminSessionCache();
    let result: AdminLogoutResult;
    try {
      result = await submitAdminLogout();
    } catch {
      result = {
        success: false,
        code: SERVER_LOGOUT_UNCONFIRMED_CODE,
        error:
          "Server-side logout could not be confirmed. Your local session has been cleared.",
      };
    }
    if (!result.success) {
      // Local logout and redirect still complete, but carry a clear warning to
      // the login page instead of claiming server-side revocation succeeded.
      storeAdminLogoutWarning(result.error);
    }
    setState({
      status: "unauthenticated",
      account: null,
      failure: classifyAdminSessionFailure({ status: 401 }),
    });
    router.replace("/login");
    return result;
  }, [router]);

  return { ...state, reload, retrying, logout };
}
