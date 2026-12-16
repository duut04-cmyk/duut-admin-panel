import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { ACCESS_TOKEN_COOKIE } from "../src/lib/auth/constants";

export type StorageStateCookie = {
  name: string;
  value: string;
  expires?: number;
};

export type AuthStorageState = {
  cookies: StorageStateCookie[];
  origins?: unknown[];
};

export const AUTH_CACHE_DEFAULT_MIN_REMAINING_MS = 5 * 60 * 1000;

export function readAuthStorageState(
  filePath: string,
): AuthStorageState | null {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<AuthStorageState> | null;
    if (!parsed || !Array.isArray(parsed.cookies)) {
      return null;
    }
    const cookies = parsed.cookies.filter(
      (cookie): cookie is StorageStateCookie =>
        typeof cookie === "object" &&
        cookie !== null &&
        typeof cookie.name === "string" &&
        typeof cookie.value === "string",
    );
    return {
      cookies,
      origins: Array.isArray(parsed.origins) ? parsed.origins : [],
    };
  } catch {
    return null;
  }
}

export function decodeJwtExpiryMs(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  try {
    const payloadRaw = Buffer.from(parts[1]!, "base64url").toString("utf8");
    const payload = JSON.parse(payloadRaw) as { exp?: unknown };
    if (typeof payload.exp !== "number" || !Number.isFinite(payload.exp)) {
      return null;
    }
    return payload.exp * 1000;
  } catch {
    return null;
  }
}

export function authAccessTokenFromState(
  state: AuthStorageState | null,
): string | null {
  const cookie = state?.cookies.find(
    (item) => item.name === ACCESS_TOKEN_COOKIE,
  );
  return cookie?.value?.trim() || null;
}

export function authStateHasFreshAccessToken(input: {
  filePath: string;
  nowMs?: number;
  minRemainingMs?: number;
}): boolean {
  const state = readAuthStorageState(input.filePath);
  const token = authAccessTokenFromState(state);
  if (!state || !token) {
    return false;
  }
  const nowMs = input.nowMs ?? Date.now();
  const minRemainingMs =
    input.minRemainingMs ?? AUTH_CACHE_DEFAULT_MIN_REMAINING_MS;
  const cookie = state.cookies.find((item) => item.name === ACCESS_TOKEN_COOKIE);
  const cookieExpiryMs =
    typeof cookie?.expires === "number" && cookie.expires > 0
      ? cookie.expires * 1000
      : null;
  const jwtExpiryMs = decodeJwtExpiryMs(token);
  const expiries = [cookieExpiryMs, jwtExpiryMs].filter(
    (value): value is number => value !== null,
  );
  if (expiries.length === 0) {
    return false;
  }
  const earliestExpiryMs = Math.min(...expiries);
  return earliestExpiryMs - nowMs >= minRemainingMs;
}

export function writeAuthStorageStateAtomic(
  filePath: string,
  state: AuthStorageState,
): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(state, null, 2), { mode: 0o600 });
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try {
      fs.rmSync(tempPath, { force: true });
    } catch {
      // Ignore cleanup failure; rethrow original write error.
    }
    throw error;
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Serializes auth-cache refresh/login across concurrent Playwright invocations.
 * Uses an exclusive-create lock file and removes stale locks after staleMs.
 */
export async function withAuthCacheLock<T>(
  lockPath: string,
  fn: () => Promise<T>,
  options: { timeoutMs?: number; staleMs?: number; retryMs?: number } = {},
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 120_000;
  const staleMs = options.staleMs ?? 5 * 60 * 1000;
  const retryMs = options.retryMs ?? 100;
  const startedAt = Date.now();
  fs.mkdirSync(path.dirname(lockPath), { recursive: true });

  while (true) {
    try {
      const fd = fs.openSync(lockPath, "wx", 0o600);
      try {
        fs.writeSync(fd, `${process.pid}:${Date.now()}`);
      } finally {
        fs.closeSync(fd);
      }
      break;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EEXIST") {
        throw error;
      }
      try {
        const stat = fs.statSync(lockPath);
        if (Date.now() - stat.mtimeMs > staleMs) {
          fs.rmSync(lockPath, { force: true });
          continue;
        }
      } catch {
        // Lock disappeared between checks; retry immediately.
        continue;
      }
      if (Date.now() - startedAt >= timeoutMs) {
        throw new Error("Timed out waiting for E2E auth cache lock.");
      }
      await delay(retryMs);
    }
  }

  try {
    return await fn();
  } finally {
    fs.rmSync(lockPath, { force: true });
  }
}
