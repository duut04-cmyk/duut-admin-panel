import {
  ACCESS_TOKEN_COOKIE,
  ADMIN_REFRESH_COOKIE_MAX_AGE_SECONDS,
  REFRESH_TOKEN_COOKIE,
} from "./constants";

const baseCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export function accessTokenCookieOptions(maxAgeSeconds: number) {
  return {
    ...baseCookieOptions,
    maxAge: maxAgeSeconds,
  };
}

export function refreshTokenCookieOptions(
  maxAgeSeconds: number = ADMIN_REFRESH_COOKIE_MAX_AGE_SECONDS,
) {
  return {
    ...baseCookieOptions,
    maxAge: maxAgeSeconds,
  };
}

export function clearAccessTokenCookieOptions() {
  return {
    ...baseCookieOptions,
    maxAge: 0,
  };
}

export function clearRefreshTokenCookieOptions() {
  return {
    ...baseCookieOptions,
    maxAge: 0,
  };
}

export function parseCookieValue(
  cookieHeader: string | null | undefined,
  cookieName: string,
): string | null {
  if (!cookieHeader) {
    return null;
  }
  for (const part of cookieHeader.split(";")) {
    const trimmed = part.trim();
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    if (trimmed.slice(0, separator) === cookieName) {
      const value = trimmed.slice(separator + 1).trim();
      return value || null;
    }
  }
  return null;
}

export {
  ACCESS_TOKEN_COOKIE,
  ADMIN_REFRESH_COOKIE_MAX_AGE_SECONDS,
  REFRESH_TOKEN_COOKIE,
};
