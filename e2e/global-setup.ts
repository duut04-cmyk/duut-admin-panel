import fs from "node:fs";
import path from "node:path";
import { chromium, request, type FullConfig } from "@playwright/test";
import {
  AUTH_CACHE_DEFAULT_MIN_REMAINING_MS,
  authStateHasFreshAccessToken,
  writeAuthStorageStateAtomic,
  withAuthCacheLock,
} from "./auth-cache";

const AUTH_FILE = path.join(__dirname, ".auth", "admin.json");
const AUTH_LOCK_FILE = `${AUTH_FILE}.lock`;

function loadEnvLocal(): { ADMIN_EMAIL: string; ADMIN_PASSWORD: string } {
  const envPath = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local missing for E2E.");
  }
  const raw: Record<string, string> = {};
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    raw[key] = val;
  }
  if (!raw.ADMIN_EMAIL?.trim() || !raw.ADMIN_PASSWORD) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD required in .env.local.");
  }
  return { ADMIN_EMAIL: raw.ADMIN_EMAIL.trim(), ADMIN_PASSWORD: raw.ADMIN_PASSWORD };
}

async function performLogin(
  baseURL: string,
  env: { ADMIN_EMAIL: string; ADMIN_PASSWORD: string },
) {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ baseURL });
    const page = await context.newPage();
    await page.goto("/login");
    await page.getByLabel("Email address").fill(env.ADMIN_EMAIL);
    await page.locator('input[name="password"]').fill(env.ADMIN_PASSWORD);
    const signIn = page.getByRole("button", { name: "Sign in" });

    for (let attempt = 0; attempt < 8; attempt++) {
      const loginResponse = page.waitForResponse((response) =>
        response.url().includes("/api/auth/login"),
      );
      await signIn.click();
      const response = await loginResponse;
      if (response.status() === 429) {
        await page.waitForTimeout(10_000 * (attempt + 1));
        continue;
      }
      if (response.status() !== 200) {
        throw new Error(`Login failed with status ${response.status()}.`);
      }
      await page.waitForURL(/\/overview/, { timeout: 60_000 });
      const state = await context.storageState();
      writeAuthStorageStateAtomic(AUTH_FILE, state);
      return;
    }
    throw new Error("Login rate-limited (429) after retries.");
  } finally {
    await browser.close();
  }
}

async function cachedStateIsValid(baseURL: string): Promise<boolean> {
  if (
    !authStateHasFreshAccessToken({
      filePath: AUTH_FILE,
      minRemainingMs: AUTH_CACHE_DEFAULT_MIN_REMAINING_MS,
    })
  ) {
    return false;
  }

  const api = await request.newContext({
    baseURL,
    storageState: AUTH_FILE,
  });
  try {
    const response = await api.get("/api/auth/me");
    if (!response.ok()) {
      return false;
    }
    const body = (await response.json().catch(() => null)) as {
      success?: boolean;
      data?: { role?: string };
    } | null;
    if (body?.success !== true || body?.data?.role !== "ADMIN") {
      return false;
    }
    // Persist any rotated cookies returned by the BFF refresh flow so parallel
    // test contexts never load an already-consumed refresh token.
    writeAuthStorageStateAtomic(AUTH_FILE, await api.storageState());
    return true;
  } catch {
    return false;
  } finally {
    await api.dispose();
  }
}

export default async function globalSetup(config: FullConfig) {
  const baseURL = String(
    config.projects[0]?.use?.baseURL ?? "http://localhost:3000",
  );
  const env = loadEnvLocal();

  await withAuthCacheLock(AUTH_LOCK_FILE, async () => {
    if (await cachedStateIsValid(baseURL)) {
      return;
    }
    fs.rmSync(AUTH_FILE, { force: true });
    await performLogin(baseURL, env);
  });
}

export { AUTH_FILE };
