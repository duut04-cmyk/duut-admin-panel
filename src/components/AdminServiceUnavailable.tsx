"use client";

import Button from "@/common/components/Button";
import type {
  AdminSessionFailure,
  AdminSessionFailureKind,
} from "@/lib/auth/adminSessionState";

type AdminServiceUnavailableProps = {
  failure: AdminSessionFailure;
  onRetry: () => void;
  retrying?: boolean;
};

type UnavailableCopy = {
  heading: string;
  description: string;
};

function getCopy(kind: AdminSessionFailureKind): UnavailableCopy {
  switch (kind) {
    case "backend-unavailable":
      return {
        heading: "Admin service is temporarily unavailable",
        description:
          "We couldn't verify your admin session because the Doot backend is not responding. Your session is still preserved and you have not been signed out. No changes were made.",
      };
    case "timeout":
      return {
        heading: "Admin service is taking too long to respond",
        description:
          "The request to verify your admin session timed out. Your session is still preserved. Try again in a moment.",
      };
    case "network-error":
      return {
        heading: "Unable to reach the admin service",
        description:
          "A network connection could not be made to verify your admin session. Check your connection and try again. Your session is preserved.",
      };
    case "invalid-response":
      return {
        heading: "Unexpected response from the admin service",
        description:
          "The admin service returned a response that could not be understood, so no admin data is being shown. Your session is preserved. Try again.",
      };
    case "service-error":
      return {
        heading: "Admin service error",
        description:
          "The admin service encountered an error while verifying your session. No changes were made. Your session is preserved. Please try again.",
      };
    default:
      return {
        heading: "Admin session could not be verified right now",
        description:
          "We couldn't verify your admin session. Your session is preserved. Please try again.",
      };
  }
}

export default function AdminServiceUnavailable({
  failure,
  onRetry,
  retrying = false,
}: AdminServiceUnavailableProps) {
  const copy = getCopy(failure.kind);
  return (
    <section
      role="alert"
      aria-labelledby="admin-service-unavailable-title"
      data-session-unavailable="true"
      data-failure-kind={failure.kind}
      className="mx-auto w-full max-w-2xl px-4 py-10 lg:px-8"
    >
      <div className="rounded-card border border-admin-warning/25 bg-surface-accent/50 p-6">
        <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-admin-warning">
          Service unavailable
        </p>
        <h1
          id="admin-service-unavailable-title"
          className="mt-1 text-xl font-bold tracking-tight text-foreground"
        >
          {copy.heading}
        </h1>
        <p className="mt-2 text-small leading-relaxed text-muted-foreground">
          {copy.description}
        </p>
        <p className="mt-1 text-caption text-muted-foreground">
          Navigation remains available. Data on this page may be unavailable until the
          backend recovers.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            aria-busy={retrying}
          >
            {retrying ? "Retrying…" : "Retry"}
          </Button>
        </div>
      </div>
    </section>
  );
}
