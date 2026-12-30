"use client";

import Link from "next/link";
import type { WaitlistCampaignSummary } from "@/data/waitlistTypes";
import { waitlistCampaignPath } from "../../paths";
import { formatWaitlistTimestamp } from "../../waitlistStatus";
import { CampaignStatusBadge } from "../../components/WaitlistStatusPills";

type CampaignRowProps = {
  campaign: WaitlistCampaignSummary;
  variant?: "table" | "card";
};

function CountBadge({ label, value }: { label: string; value: number }) {
  return (
    <span className="inline-flex items-baseline gap-1 rounded-full border border-border bg-[#FFFBF5] px-2.5 py-0.5 text-caption text-muted-foreground">
      <span className="font-semibold tabular-nums text-foreground">
        {value.toLocaleString()}
      </span>
      {label}
    </span>
  );
}

export default function CampaignRow({ campaign, variant = "table" }: CampaignRowProps) {
  const href = waitlistCampaignPath(campaign.id);

  if (variant === "card") {
    return (
      <Link
        href={href}
        className="block cursor-pointer rounded-[10px] border border-border bg-white p-4 shadow-sm transition-colors hover:border-foreground/20 hover:bg-surface/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        aria-label={`Open campaign ${campaign.name}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-foreground">{campaign.name}</p>
            <p className="mt-0.5 line-clamp-2 text-small text-muted-foreground">
              {campaign.subject}
            </p>
          </div>
          <CampaignStatusBadge status={campaign.status} />
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <CountBadge label="total" value={campaign.recipientCount} />
          <CountBadge label="pending" value={campaign.pendingCount} />
          <CountBadge label="sending" value={campaign.sendingCount} />
          <CountBadge label="sent" value={campaign.sentCount} />
          <CountBadge label="failed" value={campaign.failedCount} />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-small">
          <div>
            <dt className="text-caption text-muted-foreground">Created</dt>
            <dd className="mt-0.5 tabular-nums">
              {formatWaitlistTimestamp(campaign.createdAt)}
            </dd>
          </div>
          <div className="text-right">
            <dt className="text-caption text-muted-foreground">Started</dt>
            <dd className="mt-0.5 tabular-nums">
              {formatWaitlistTimestamp(campaign.startedAt)}
            </dd>
          </div>
        </dl>
      </Link>
    );
  }

  return (
    <tr className="relative cursor-pointer border-b border-border/60 transition-colors last:border-b-0 hover:bg-surface/30">
      <td className="px-4 py-4 align-top md:px-5">
        <Link
          href={href}
          className="block min-w-0 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          aria-label={`Open campaign ${campaign.name}`}
        >
          <p className="font-semibold text-foreground">{campaign.name}</p>
          <p className="mt-0.5 line-clamp-1 text-caption text-muted-foreground">
            {campaign.subject}
          </p>
        </Link>
      </td>
      <td className="px-4 py-4 align-top md:px-5">
        <CampaignStatusBadge status={campaign.status} />
      </td>
      <td className="whitespace-nowrap px-4 py-4 align-top text-small tabular-nums text-muted-foreground md:px-5">
        {formatWaitlistTimestamp(campaign.createdAt)}
      </td>
      <td className="whitespace-nowrap px-4 py-4 align-top text-small tabular-nums text-muted-foreground md:px-5">
        {formatWaitlistTimestamp(campaign.startedAt)}
      </td>
      <td className="px-4 py-4 align-top text-small tabular-nums md:px-5">
        {campaign.recipientCount}
      </td>
      <td className="px-4 py-4 align-top text-small tabular-nums md:px-5">
        {campaign.pendingCount}
      </td>
      <td className="px-4 py-4 align-top text-small tabular-nums md:px-5">
        {campaign.sendingCount}
      </td>
      <td className="px-4 py-4 align-top text-small tabular-nums md:px-5">
        {campaign.sentCount}
      </td>
      <td className="px-4 py-4 align-top text-small tabular-nums md:px-5">
        {campaign.failedCount}
      </td>
    </tr>
  );
}
