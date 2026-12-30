"use client";

import Link from "next/link";
import type { WaitlistCampaignDetail } from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import { ADMIN_SHELL_CONTENT_PADDING } from "@/components/layout";
import { WAITLIST_CAMPAIGNS_PATH } from "../../paths";
import { CampaignStatusBadge } from "../../components/WaitlistStatusPills";

type CampaignDetailPageHeaderProps = {
  campaign: WaitlistCampaignDetail;
  onRefresh: () => void;
  refreshing: boolean;
};

export default function CampaignDetailPageHeader({
  campaign,
  onRefresh,
  refreshing,
}: CampaignDetailPageHeaderProps) {
  return (
    <header
      className={`bg-background pb-4 pt-4 lg:pb-5 lg:pt-5 ${ADMIN_SHELL_CONTENT_PADDING}`}
    >
      <Link
        href={WAITLIST_CAMPAIGNS_PATH}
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
        Back to campaigns
      </Link>
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
            Launch campaign
          </p>
          <h1 className="mt-1 break-words text-[1.75rem] font-bold leading-tight tracking-tight text-foreground md:text-heading-md">
            {campaign.name}
          </h1>
          <p className="mt-1 break-words text-small text-muted-foreground">
            {campaign.subject}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <CampaignStatusBadge status={campaign.status} />
          <Button
            type="button"
            variant="secondary"
            onClick={onRefresh}
            disabled={refreshing}
            aria-busy={refreshing}
          >
            {refreshing ? "Refreshing…" : "Refresh"}
          </Button>
        </div>
      </div>
    </header>
  );
}

export function CampaignDetailLoadingHeader({
  notFound = false,
}: {
  notFound?: boolean;
}) {
  return (
    <header
      className={`bg-background pb-4 pt-4 lg:pb-5 lg:pt-5 ${ADMIN_SHELL_CONTENT_PADDING}`}
    >
      <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
        Launch campaign
      </p>
      <p className="mt-1 text-small text-muted-foreground">
        {notFound ? "Campaign not found" : "Loading campaign…"}
      </p>
      <h1 className="mt-1 text-[1.75rem] font-bold leading-tight tracking-tight text-foreground md:text-heading-md">
        Campaigns
      </h1>
    </header>
  );
}
