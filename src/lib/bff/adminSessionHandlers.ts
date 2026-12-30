import { NextResponse } from "next/server";
import type { AdminAccount } from "@/data/settingsTypes";
import {
  applyAdminSessionCookies,
  applyClearAdminSessionCookie,
} from "../auth/sessionFromBackend";
import {
  buildProxyErrorResponse,
  buildProxySuccessResponse,
  fetchBackendJson,
  type ProxyBackendJsonDeps,
} from "./proxyBackendJson";

type BackendMeEnvelope = {
  user: AdminAccount;
};

function withNoStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export async function handleAdminMeGet(deps?: ProxyBackendJsonDeps) {
  const result = await fetchBackendJson<BackendMeEnvelope>("/api/v1/auth/me", {}, deps);
  if (!result.response.ok || !result.data.success || !result.data.data?.user) {
    return withNoStore(buildProxyErrorResponse(result, "Failed to load account."));
  }
  if (result.data.data.user.role !== "ADMIN") {
    const res = NextResponse.json(
      { success: false, error: "Admin access required." },
      { status: 403 },
    );
    if (result.refreshed) {
      applyAdminSessionCookies(res, result.refreshed);
    } else {
      applyClearAdminSessionCookie(res);
    }
    return withNoStore(res);
  }
  return withNoStore(buildProxySuccessResponse(result, result.data.data.user));
}
