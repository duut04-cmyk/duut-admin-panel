"use client";

import type { WaitlistCampaignSummary } from "@/data/waitlistTypes";
import ListPagination from "@/components/ListPagination";
import AdminEmptyState from "@/ui/AdminEmptyState";
import CampaignRow from "./CampaignRow";

type CampaignListProps = {
  campaigns: WaitlistCampaignSummary[];
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
};

const thClass =
  "px-4 py-3 text-caption font-semibold uppercase tracking-wide text-muted-foreground md:px-5";

export default function CampaignList({
  campaigns,
  page,
  pageSize,
  total,
  onPageChange,
}: CampaignListProps) {
  if (campaigns.length === 0) {
    return (
      <AdminEmptyState
        title="No launch campaigns yet"
        description="Create a draft to prepare a waitlist launch announcement. Creating a draft does not send any email."
      />
    );
  }

  return (
    <section aria-labelledby="campaign-list-heading">
      <article className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_-16px_rgba(23,23,23,0.14)]">
        <div className="border-b border-border px-4 py-4 sm:px-5 lg:px-6">
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
            Campaigns
          </p>
          <h2
            id="campaign-list-heading"
            className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground"
          >
            Launch announcement campaigns
          </h2>
          <p className="mt-0.5 text-small text-muted-foreground">
            Backend counts and statuses are shown as returned by the server.
          </p>
        </div>

        <div className="space-y-3 p-4 md:hidden">
          {campaigns.map((campaign) => (
            <CampaignRow key={campaign.id} campaign={campaign} variant="card" />
          ))}
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[1040px] text-left text-small">
            <caption className="sr-only">Launch announcement campaigns</caption>
            <thead>
              <tr className="border-b border-border bg-[#FFFBF5]/60">
                <th scope="col" className={thClass}>
                  Campaign
                </th>
                <th scope="col" className={thClass}>
                  Status
                </th>
                <th scope="col" className={thClass}>
                  Created
                </th>
                <th scope="col" className={thClass}>
                  Started
                </th>
                <th scope="col" className={thClass}>
                  Recipients
                </th>
                <th scope="col" className={thClass}>
                  Pending
                </th>
                <th scope="col" className={thClass}>
                  Sending
                </th>
                <th scope="col" className={thClass}>
                  Sent
                </th>
                <th scope="col" className={thClass}>
                  Failed
                </th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign) => (
                <CampaignRow key={campaign.id} campaign={campaign} />
              ))}
            </tbody>
          </table>
        </div>

        <div aria-label="Campaign list pagination">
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
