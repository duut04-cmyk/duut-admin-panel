"use client";

import { useEffect } from "react";
import Button from "@/common/components/Button";

export default function AdminRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[admin-route-error] rendered error boundary", {
      name: error.name,
      digest: error.digest ?? null,
    });
  }, [error]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center bg-background px-6 py-10">
      <section
        role="alert"
        aria-labelledby="admin-route-error-title"
        className="w-full max-w-lg rounded-card border border-admin-warning/25 bg-surface-accent/50 p-6"
      >
        <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-admin-warning">
          Admin page error
        </p>
        <h1
          id="admin-route-error-title"
          className="mt-1 text-xl font-bold tracking-tight text-foreground"
        >
          This page could not be displayed
        </h1>
        <p className="mt-2 text-small text-muted-foreground">
          An unexpected error occurred while rendering this page. Navigation remains
          available. No changes were submitted.
        </p>
        <div className="mt-4 flex gap-3">
          <Button type="button" onClick={reset}>
            Try again
          </Button>
          <a
            href="/overview"
            className="inline-flex h-11 items-center justify-center rounded-control border border-border bg-background px-5 text-small font-medium text-foreground transition-colors hover:bg-surface"
          >
            Go to overview
          </a>
        </div>
      </section>
    </main>
  );
}
