"use client";

import Link from "next/link";
import type { WaitlistRegistrationListItem } from "@/data/waitlistTypes";
import { waitlistRegistrationPath } from "../paths";
import {
  canDeleteWaitlistRegistration,
  confirmationEmailDeliveryStatusLabel,
  formatWaitlistTimestamp,
} from "../waitlistStatus";
import {
  ConfirmationEmailStatusBadge,
  EligibilityStatusBadge,
  RegistrationStatusBadge,
} from "./WaitlistStatusPills";

type WaitlistRegistrationRowProps = {
  registration: WaitlistRegistrationListItem;
  variant?: "table" | "card";
  onDelete?: (registration: WaitlistRegistrationListItem) => void;
};

export default function WaitlistRegistrationRow({
  registration,
  variant = "table",
  onDelete,
}: WaitlistRegistrationRowProps) {
  const href = waitlistRegistrationPath(registration.id);
  const deleteLabel = `Delete waitlist registration for ${registration.name}`;
  const canDelete = canDeleteWaitlistRegistration(registration);
  const hasTrackedDeliveryStatus =
    registration.confirmationEmailDeliveryStatus !== "UNKNOWN";

  if (variant === "card") {
    return (
      <article className="rounded-xl border border-border bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <Link
            href={href}
            className="min-w-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            aria-label={`Open waitlist registration for ${registration.name}`}
          >
            <p className="font-semibold text-foreground">{registration.name}</p>
            <p className="mt-0.5 break-all text-small text-muted-foreground">
              {registration.email}
            </p>
          </Link>
          <RegistrationStatusBadge status={registration.status} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-small">
          <div>
            <dt className="text-caption text-muted-foreground">Registered</dt>
            <dd className="mt-0.5 tabular-nums">
              {formatWaitlistTimestamp(registration.registeredAt)}
            </dd>
          </div>
          <div className="text-right">
            <dt className="text-caption text-muted-foreground">Eligibility</dt>
            <dd className="mt-0.5 flex justify-end">
              <EligibilityStatusBadge status={registration.eligibilityStatus} />
            </dd>
          </div>
          <div>
            <dt className="text-caption text-muted-foreground">Confirmation</dt>
            <dd className="mt-0.5">
              <ConfirmationEmailStatusBadge
                state={registration.confirmationEmailDisplayState}
              />
              {hasTrackedDeliveryStatus ? (
                <span className="mt-1 block text-caption text-muted-foreground">
                  {confirmationEmailDeliveryStatusLabel(
                    registration.confirmationEmailDeliveryStatus,
                  )}
                </span>
              ) : null}
            </dd>
          </div>
        </dl>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
          <Link
            href={href}
            className="text-caption font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            View details
          </Link>
          {onDelete && canDelete ? (
            <button
              type="button"
              onClick={() => onDelete(registration)}
              className="cursor-pointer rounded-md px-2 py-1 text-caption font-semibold text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              aria-label={deleteLabel}
            >
              Delete
            </button>
          ) : null}
        </div>
      </article>
    );
  }

  return (
    <tr className="border-b border-border/60 transition-colors last:border-b-0 hover:bg-surface/30">
      <td className="px-4 py-3.5 align-middle md:px-5">
        <Link
          href={href}
          className="block min-w-0 font-semibold text-foreground hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label={`Open waitlist registration for ${registration.name}`}
        >
          {registration.name}
        </Link>
      </td>
      <td className="max-w-xs truncate px-4 py-3.5 align-middle text-small text-muted-foreground md:px-5">
        {registration.email}
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 align-middle text-small tabular-nums text-muted-foreground md:px-5">
        {formatWaitlistTimestamp(registration.registeredAt)}
      </td>
      <td className="px-4 py-3.5 align-middle md:px-5">
        <RegistrationStatusBadge status={registration.status} />
      </td>
      <td className="px-4 py-3.5 align-middle md:px-5">
        <EligibilityStatusBadge status={registration.eligibilityStatus} />
      </td>
      <td className="px-4 py-3.5 align-middle md:px-5">
        <div>
          <ConfirmationEmailStatusBadge
            state={registration.confirmationEmailDisplayState}
          />
          {hasTrackedDeliveryStatus ? (
            <span className="mt-1 block text-caption text-muted-foreground">
              {confirmationEmailDeliveryStatusLabel(
                registration.confirmationEmailDeliveryStatus,
              )}
            </span>
          ) : null}
        </div>
      </td>
      <td className="whitespace-nowrap px-4 py-3.5 text-right align-middle md:px-5">
        {onDelete && canDelete ? (
          <button
            type="button"
            onClick={() => onDelete(registration)}
            className="cursor-pointer rounded-md px-2 py-1 text-caption font-semibold text-red-600 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
            aria-label={deleteLabel}
          >
            Delete
          </button>
        ) : null}
      </td>
    </tr>
  );
}
