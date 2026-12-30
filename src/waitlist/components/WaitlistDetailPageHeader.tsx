"use client";

import Link from "next/link";
import type { WaitlistRegistrationDetail } from "@/data/waitlistTypes";
import { ADMIN_SHELL_CONTENT_PADDING } from "@/components/layout";
import { WAITLIST_PATH } from "../paths";
import { canDeleteWaitlistRegistration } from "../waitlistStatus";
import {
  ConfirmationEmailStatusBadge,
  EligibilityStatusBadge,
  RegistrationStatusBadge,
} from "./WaitlistStatusPills";

export default function WaitlistDetailPageHeader({
  registration,
  onDelete,
}: {
  registration: WaitlistRegistrationDetail;
  onDelete?: () => void;
}) {
  return (
    <header
      className={`bg-background pb-4 pt-4 lg:pb-5 lg:pt-5 ${ADMIN_SHELL_CONTENT_PADDING}`}
    >
      <Link
        href={WAITLIST_PATH}
        className="inline-flex items-center gap-1.5 text-small font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <svg
          className="h-4 w-4"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <path d="M10 12L6 8l4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Back to waitlist
      </Link>

      <p className="mt-3 text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
        Waitlist registration
      </p>
      <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight text-foreground md:text-heading-md">
            {registration.name}
          </h1>
          <p className="mt-1 break-all text-small text-muted-foreground">
            {registration.email}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <RegistrationStatusBadge status={registration.status} />
          <EligibilityStatusBadge status={registration.eligibilityStatus} />
          <ConfirmationEmailStatusBadge
            state={registration.confirmationEmailDisplayState}
          />
          {onDelete && canDeleteWaitlistRegistration(registration) ? (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-red-200 bg-white px-3 text-caption font-semibold text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              aria-label={`Delete waitlist registration for ${registration.name}`}
            >
              Delete
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

export function WaitlistDetailLoadingHeader({
  notFound = false,
}: {
  notFound?: boolean;
}) {
  return (
    <header
      className={`bg-background pb-4 pt-4 lg:pb-5 lg:pt-5 ${ADMIN_SHELL_CONTENT_PADDING}`}
    >
      <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
        Waitlist registration
      </p>
      <p className="mt-1 text-small text-muted-foreground">
        {notFound ? "Registration not found" : "Loading registration…"}
      </p>
      <h1 className="mt-1 text-[1.75rem] font-bold leading-tight tracking-tight text-foreground md:text-heading-md">
        Waitlist
      </h1>
    </header>
  );
}
