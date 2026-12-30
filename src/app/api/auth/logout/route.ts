import { NextResponse } from "next/server";
import { applyClearAdminSessionCookie } from "@/lib/auth/sessionFromBackend";
import { parseCookieValue, REFRESH_TOKEN_COOKIE } from "@/lib/auth/cookies";
import { getBackendApiUrl } from "@/lib/backendClient";
import { SERVER_LOGOUT_UNCONFIRMED_CODE } from "@/lib/auth/logoutWarning";

const ADMIN_LOGOUT_TIMEOUT_MS = 10_000;
const SERVER_LOGOUT_UNCONFIRMED_MESSAGE =
  "Server-side logout could not be confirmed. Your local session has been cleared.";

type BackendLogoutResponse = {
  success?: unknown;
};

export async function POST(request: Request) {
  const refreshToken = parseCookieValue(
    request.headers.get("cookie"),
    REFRESH_TOKEN_COOKIE,
  );
  const baseUrl = getBackendApiUrl();

  let serverLogoutConfirmed = false;
  let failureReason: string | null = null;

  if (!refreshToken) {
    // No refresh credential was presented, so there is no server-side session
    // token from this request to revoke.
    serverLogoutConfirmed = true;
  } else if (!baseUrl) {
    failureReason = "BACKEND_API_URL is not configured.";
  } else {
    const timeoutController = new AbortController();
    const timeoutId = setTimeout(
      () => timeoutController.abort(),
      ADMIN_LOGOUT_TIMEOUT_MS,
    );
    try {
      const backendResponse = await fetch(
        `${baseUrl.replace(/\/$/, "")}/api/v1/auth/logout`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ refreshToken }),
          cache: "no-store",
          signal: timeoutController.signal,
        },
      );

      if (!backendResponse.ok) {
        failureReason = `Backend logout returned status ${backendResponse.status}.`;
      } else {
        let body: unknown;
        try {
          body = await backendResponse.json();
        } catch {
          body = null;
        }
        const parsed =
          body && typeof body === "object"
            ? (body as BackendLogoutResponse)
            : null;
        if (parsed?.success === true) {
          serverLogoutConfirmed = true;
        } else {
          failureReason = "Backend logout response could not be confirmed.";
        }
      }
    } catch (error) {
      failureReason =
        error instanceof Error && error.name === "AbortError"
          ? "Backend logout timed out."
          : "Backend logout request failed.";
      console.error("[admin-logout] refresh token revocation failed", failureReason);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  if (!serverLogoutConfirmed) {
    console.error(
      "[admin-logout] server-side revocation unconfirmed",
      failureReason ?? "unknown reason",
    );
  }

  const response = serverLogoutConfirmed
    ? NextResponse.json({ success: true })
    : NextResponse.json(
        {
          success: false,
          code: SERVER_LOGOUT_UNCONFIRMED_CODE,
          error: SERVER_LOGOUT_UNCONFIRMED_MESSAGE,
        },
        { status: 503 },
      );

  // Local logout must always complete even when server-side revocation cannot
  // be confirmed.
  applyClearAdminSessionCookie(response);
  return response;
}
