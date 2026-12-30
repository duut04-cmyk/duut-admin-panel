"use client";

import type { WaitlistCampaignRecipient } from "@/data/waitlistTypes";
import ListPagination from "@/components/ListPagination";
import AdminEmptyState from "@/ui/AdminEmptyState";
import { formatWaitlistTimestamp } from "../../waitlistStatus";
import { RecipientStatusBadge } from "../../components/WaitlistStatusPills";

type CampaignRecipientListProps = {
  recipients: WaitlistCampaignRecipient[];
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
};

const thClass =
  "px-4 py-3 text-caption font-semibold uppercase tracking-wide text-muted-foreground md:px-5";

export default function CampaignRecipientList({
  recipients,
  page,
  pageSize,
  total,
  onPageChange,
}: CampaignRecipientListProps) {
  if (recipients.length === 0) {
    return (
      <AdminEmptyState
        title="No campaign recipients"
        description="Recipients are snapshotted from eligible registrations when the campaign starts. The backend only processes them asynchronously."
      />
    );
  }

  return (
    <section aria-labelledby="campaign-recipients-heading">
      <article className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_-16px_rgba(23,23,23,0.14)]">
        <div className="border-b border-border px-4 py-4 sm:px-5 lg:px-6">
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
            Delivery
          </p>
          <h2
            id="campaign-recipients-heading"
            className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground"
          >
            Campaign recipients
          </h2>
          <p className="mt-0.5 text-small text-muted-foreground">
            Snapshot email addresses and backend delivery statuses.
          </p>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {recipients.map((recipient) => (
            <article
              key={recipient.id}
              className="rounded-[10px] border border-border bg-white p-4 text-small"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 break-all font-semibold text-foreground">
                  {recipient.email}
                </p>
                <RecipientStatusBadge status={recipient.status} />
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-caption">
                <div>
                  <dt className="text-muted-foreground">Attempts</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">
                    {recipient.attempts}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-muted-foreground">Last attempt</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">
                    {formatWaitlistTimestamp(recipient.lastAttemptAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Next attempt</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">
                    {formatWaitlistTimestamp(recipient.nextAttemptAt)}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-muted-foreground">Sent</dt>
                  <dd className="mt-0.5 tabular-nums text-foreground">
                    {formatWaitlistTimestamp(recipient.sentAt)}
                  </dd>
                </div>
              </dl>
              {recipient.failureCode || recipient.failureMessage ? (
                <div className="mt-3 rounded-control border border-border bg-surface/50 px-3 py-2 text-caption text-muted-foreground">
                  {recipient.failureCode ? (
                    <p>
                      <span className="font-semibold text-foreground">
                        Failure code:
                      </span>{" "}
                      {recipient.failureCode}
                    </p>
                  ) : null}
                  {recipient.failureMessage ? (
                    <p className="mt-1">
                      <span className="font-semibold text-foreground">Message:</span>{" "}
                      {recipient.failureMessage}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </article>
          ))}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1040px] text-left text-small">
            <caption className="sr-only">Campaign recipients</caption>
            <thead>
              <tr className="border-b border-border bg-[#FFFBF5]/60">
                <th scope="col" className={thClass}>
                  Email
                </th>
                <th scope="col" className={thClass}>
                  Status
                </th>
                <th scope="col" className={thClass}>
                  Attempts
                </th>
                <th scope="col" className={thClass}>
                  Last attempt
                </th>
                <th scope="col" className={thClass}>
                  Next attempt
                </th>
                <th scope="col" className={thClass}>
                  Sent
                </th>
                <th scope="col" className={thClass}>
                  Failure
                </th>
              </tr>
            </thead>
            <tbody>
              {recipients.map((recipient) => (
                <tr
                  key={recipient.id}
                  className="border-b border-border/60 transition-colors last:border-b-0 hover:bg-surface/30"
                >
                  <td className="max-w-xs break-all px-4 py-4 align-top font-medium text-foreground md:px-5">
                    {recipient.email}
                  </td>
                  <td className="px-4 py-4 align-top md:px-5">
                    <RecipientStatusBadge status={recipient.status} />
                  </td>
                  <td className="px-4 py-4 align-top tabular-nums md:px-5">
                    {recipient.attempts}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 align-top tabular-nums text-muted-foreground md:px-5">
                    {formatWaitlistTimestamp(recipient.lastAttemptAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 align-top tabular-nums text-muted-foreground md:px-5">
                    {formatWaitlistTimestamp(recipient.nextAttemptAt)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 align-top tabular-nums text-muted-foreground md:px-5">
                    {formatWaitlistTimestamp(recipient.sentAt)}
                  </td>
                  <td className="max-w-xs px-4 py-4 align-top text-caption text-muted-foreground md:px-5">
                    {recipient.failureCode ? (
                      <p className="font-semibold text-foreground">
                        {recipient.failureCode}
                      </p>
                    ) : null}
                    {recipient.failureMessage ? (
                      <p className="mt-0.5 break-words">{recipient.failureMessage}</p>
                    ) : null}
                    {!recipient.failureCode && !recipient.failureMessage ? "—" : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div aria-label="Campaign recipient list pagination">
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
