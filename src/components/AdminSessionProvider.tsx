"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AdminAccount } from "@/data/settingsTypes";
import type { AdminLogoutResult } from "@/auth/adminLogin";
import type { AdminSessionFailure } from "@/lib/auth/adminSessionState";
import { useAdminSession } from "@/lib/useAdminSession";

export type AdminSessionContextValue =
  | {
      status: "authenticated";
      account: AdminAccount;
      reload: () => Promise<void>;
      logout: () => Promise<AdminLogoutResult>;
    }
  | {
      status: "unavailable";
      account: null;
      failure: AdminSessionFailure;
      retry: () => Promise<void>;
      retrying: boolean;
      logout: () => Promise<AdminLogoutResult>;
    };

const AdminSessionContext = createContext<AdminSessionContextValue | null>(null);

export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const session = useAdminSession({ redirectOnUnauthenticated: true });

  if (session.status === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <p className="text-small text-muted-foreground">Loading session…</p>
      </div>
    );
  }

  if (session.status === "unauthenticated") {
    return null;
  }

  if (session.status === "forbidden") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-6">
        <section
          role="alert"
          aria-labelledby="admin-forbidden-title"
          data-session-forbidden="true"
          className="w-full max-w-md rounded-card border border-border bg-background p-6 text-center shadow-sm"
        >
          <h1
            id="admin-forbidden-title"
            className="text-xl font-bold tracking-tight text-foreground"
          >
            Admin access required
          </h1>
          <p className="mt-2 text-small text-muted-foreground">
            Your account is signed in but does not have permission to use the Doot admin
            panel.
          </p>
          <button
            type="button"
            onClick={() => void session.logout()}
            className="mt-4 inline-flex h-11 cursor-pointer items-center justify-center rounded-control bg-accent px-5 text-small font-medium text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Sign out and sign in with an admin account
          </button>
        </section>
      </main>
    );
  }

  if (session.status === "unavailable") {
    return (
      <AdminSessionContext.Provider
        value={{
          status: "unavailable",
          account: null,
          failure: session.failure,
          retry: session.reload,
          retrying: session.retrying,
          logout: session.logout,
        }}
      >
        {children}
      </AdminSessionContext.Provider>
    );
  }

  return (
    <AdminSessionContext.Provider
      value={{
        status: "authenticated",
        account: session.account,
        reload: session.reload,
        logout: session.logout,
      }}
    >
      {children}
    </AdminSessionContext.Provider>
  );
}

export function useAdminSessionContext(): AdminSessionContextValue {
  const value = useContext(AdminSessionContext);
  if (!value) {
    throw new Error("useAdminSessionContext must be used within AdminSessionProvider");
  }
  return value;
}
