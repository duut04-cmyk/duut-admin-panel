import { SERVER_LOGOUT_UNCONFIRMED_CODE } from "@/lib/auth/logoutWarning";

export type AdminLoginResult = { success: true } | { success: false; error: string };

export async function submitAdminLogin(
  email: string,
  password: string,
): Promise<AdminLoginResult> {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  const data = (await response.json().catch(() => ({}))) as {
    success?: boolean;
    error?: string;
  };

  if (!response.ok || !data.success) {
    return {
      success: false,
      error:
        typeof data.error === "string" && data.error.trim()
          ? data.error
          : "Invalid email or password.",
    };
  }

  return { success: true };
}

export type AdminLogoutResult =
  | { success: true }
  | { success: false; code: string; error: string };

export async function submitAdminLogout(): Promise<AdminLogoutResult> {
  try {
    const response = await fetch("/api/auth/logout", {
      method: "POST",
    });
    const data = (await response.json().catch(() => null)) as {
      success?: unknown;
      code?: unknown;
      error?: unknown;
    } | null;
    if (response.ok && data?.success === true) {
      return { success: true };
    }
    return {
      success: false,
      code:
        typeof data?.code === "string" && data.code.trim()
          ? data.code
          : SERVER_LOGOUT_UNCONFIRMED_CODE,
      error:
        typeof data?.error === "string" && data.error.trim()
          ? data.error
          : "Server-side logout could not be confirmed. Your local session has been cleared.",
    };
  } catch {
    return {
      success: false,
      code: SERVER_LOGOUT_UNCONFIRMED_CODE,
      error:
        "Server-side logout could not be confirmed. Your local session has been cleared.",
    };
  }
}
