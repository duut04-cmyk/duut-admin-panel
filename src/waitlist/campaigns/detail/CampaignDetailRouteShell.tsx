"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { WaitlistCampaignDetailResponse } from "@/data/waitlistTypes";
import AdminContainer from "@/components/AdminContainer";
import AdminLoadErrorCallout from "@/components/AdminLoadErrorCallout";
import AdminShell from "@/components/AdminShell";
import AdminSkeleton from "@/ui/AdminSkeleton";
import AdminEmptyState from "@/ui/AdminEmptyState";
import { CampaignDetailLoadingHeader } from "../components/CampaignDetailPageHeader";
import { WAITLIST_CAMPAIGNS_PATH } from "../../paths";

type CampaignDetailRouteShellProps = {
  campaignId: string;
  loading: boolean;
  data: WaitlistCampaignDetailResponse | null;
  loadError: string | null;
  errorStatus: number | null;
  retryLoad: () => void;
  retrying: boolean;
  customHeader?: ReactNode;
  children: (data: WaitlistCampaignDetailResponse) => ReactNode;
};

function CampaignDetailSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <AdminSkeleton key={index} variant="card" className="h-24" />
        ))}
      </div>
      <AdminSkeleton variant="card" className="h-40" />
      <AdminSkeleton variant="card" className="h-56" />
    </div>
  );
}

export default function CampaignDetailRouteShell({
  campaignId,
  loading,
  data,
  loadError,
  errorStatus,
  retryLoad,
  retrying,
  customHeader,
  children,
}: CampaignDetailRouteShellProps) {
  if (loading && !data) {
    return (
      <AdminShell customHeader={customHeader ?? <CampaignDetailLoadingHeader />}>
        <AdminContainer flushTop className="space-y-6 pb-10">
          <CampaignDetailSkeleton />
        </AdminContainer>
      </AdminShell>
    );
  }

  if (!data) {
    const notFound = errorStatus === 404;
    return (
      <AdminShell customHeader={<CampaignDetailLoadingHeader notFound={notFound} />}>
        <AdminContainer flushTop className="space-y-6 pb-10">
          {notFound ? (
            <AdminEmptyState
              title="Campaign not found"
              description={`No launch campaign exists for ID "${campaignId}".`}
              action={
                <Link
                  href={WAITLIST_CAMPAIGNS_PATH}
                  className="text-small font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Back to campaigns
                </Link>
              }
            />
          ) : (
            <AdminLoadErrorCallout
              title="Unable to load campaign"
              onRetry={() => void retryLoad()}
              retrying={retrying}
            >
              <p>{loadError ?? "Failed to load campaign."}</p>
            </AdminLoadErrorCallout>
          )}
        </AdminContainer>
      </AdminShell>
    );
  }

  return (
    <AdminShell mainClassName="bg-background" customHeader={customHeader}>
      <AdminContainer flushTop className="space-y-6 pb-10">
        {children(data)}
      </AdminContainer>
    </AdminShell>
  );
}
