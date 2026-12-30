"use client";

import type { WaitlistRegistrationListItem } from "@/data/waitlistTypes";
import ListPagination from "@/components/ListPagination";
import AdminEmptyState from "@/ui/AdminEmptyState";
import WaitlistRegistrationRow from "./WaitlistRegistrationRow";

type WaitlistRegistrationListProps = {
  registrations: WaitlistRegistrationListItem[];
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onDeleteRegistration: (registration: WaitlistRegistrationListItem) => void;
};

const thClass =
  "px-4 py-3 text-caption font-semibold uppercase tracking-wide text-muted-foreground md:px-5";

export default function WaitlistRegistrationList({
  registrations,
  page,
  pageSize,
  total,
  onPageChange,
  onDeleteRegistration,
}: WaitlistRegistrationListProps) {
  if (registrations.length === 0) {
    return (
      <AdminEmptyState
        title="No waitlist registrations found"
        description="Adjust search, filters, or the registration date range to find waitlist records."
      />
    );
  }

  return (
    <section aria-labelledby="waitlist-registration-list-heading">
      <article className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_-16px_rgba(23,23,23,0.14)]">
        <div className="border-b border-border px-4 py-3.5 sm:px-5">
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
            Registrations
          </p>
          <h2
            id="waitlist-registration-list-heading"
            className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground"
          >
            Waitlist registrations
          </h2>
          <p className="mt-0.5 text-caption text-muted-foreground">
            Newest registrations first. Select a name to view details.
          </p>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {registrations.map((registration) => (
            <WaitlistRegistrationRow
              key={registration.id}
              registration={registration}
              variant="card"
              onDelete={onDeleteRegistration}
            />
          ))}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[900px] text-left text-small">
            <caption className="sr-only">Waitlist registrations</caption>
            <thead>
              <tr className="border-b border-border bg-[#FFFBF5]/60">
                <th scope="col" className={thClass}>
                  Name
                </th>
                <th scope="col" className={thClass}>
                  Email
                </th>
                <th scope="col" className={thClass}>
                  Registered
                </th>
                <th scope="col" className={thClass}>
                  Status
                </th>
                <th scope="col" className={thClass}>
                  Eligibility
                </th>
                <th scope="col" className={thClass}>
                  Confirmation email
                </th>
                <th scope="col" className={`${thClass} text-right`}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {registrations.map((registration) => (
                <WaitlistRegistrationRow
                  key={registration.id}
                  registration={registration}
                  onDelete={onDeleteRegistration}
                />
              ))}
            </tbody>
          </table>
        </div>

        <div aria-label="Waitlist registration list pagination">
          <ListPagination
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={onPageChange}
          />
        </div>
      </article>
    </section>
  );
}
