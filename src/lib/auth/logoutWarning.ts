export const SERVER_LOGOUT_UNCONFIRMED_CODE = "SERVER_LOGOUT_UNCONFIRMED";
export const ADMIN_LOGOUT_WARNING_STORAGE_KEY = "doot.admin.logoutWarning";

export const ADMIN_LOGOUT_UNCONFIRMED_WARNING =
  "You have been signed out on this device, but server-side session revocation could not be confirmed. If this was a shared device, sign in again once the service is available.";

export function storeAdminLogoutWarning(
  message: string = ADMIN_LOGOUT_UNCONFIRMED_WARNING,
): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      ADMIN_LOGOUT_WARNING_STORAGE_KEY,
      message || ADMIN_LOGOUT_UNCONFIRMED_WARNING,
    );
  } catch {
    // Storage unavailable: the logout still completes and redirects.
  }
}

export function consumeAdminLogoutWarning(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const message = window.sessionStorage.getItem(
      ADMIN_LOGOUT_WARNING_STORAGE_KEY,
    );
    window.sessionStorage.removeItem(ADMIN_LOGOUT_WARNING_STORAGE_KEY);
    return message?.trim() ? message : null;
  } catch {
    return null;
  }
}
