"use client";

import { useCallback, useState } from "react";
import type {
  CreateWaitlistCampaignInput,
  PaginatedWaitlistCampaigns,
} from "@/data/waitlistTypes";
import { useExclusiveAsync } from "@/lib/useExclusiveAsync";
import { useLoadedAsync } from "@/lib/useLoadedAsync";
import AdminContainer from "@/components/AdminContainer";
import AdminLoadErrorCallout from "@/components/AdminLoadErrorCallout";
import AdminShell from "@/components/AdminShell";
import { ListRowsSkeleton } from "@/components/loading/skeletonSections";
import { createWaitlistCampaign, fetchWaitlistCampaigns } from "../api";
import { loadWaitlistCampaignsPage } from "../campaignLoad";
import { CAMPAIGN_PAGE_SIZE } from "../waitlistFilters";
import CampaignList from "./components/CampaignList";
import CampaignPageHeader from "./components/CampaignPageHeader";
import CreateCampaignModal, {
  type CreateCampaignSubmitResult,
} from "./components/CreateCampaignModal";

export default function CampaignsPage() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedWaitlistCampaigns | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createdMessage, setCreatedMessage] = useState<string | null>(null);

  const loadCampaigns = useCallback(
    async (targetPage: number, isStale: () => boolean = () => false) => {
      setLoading(true);
      setLoadError(null);
      const result = await loadWaitlistCampaignsPage({
        page: targetPage,
        limit: CAMPAIGN_PAGE_SIZE,
        fetchCampaigns: fetchWaitlistCampaigns,
      });
      if (isStale()) return;
      setLoading(false);
      if (!result.data) {
        setData(null);
        setLoadError(result.error);
        return;
      }
      setData(result.data);
    },
    [],
  );

  useLoadedAsync(
    async (isStale) => {
      await loadCampaigns(page, isStale);
    },
    [loadCampaigns, page],
  );

  const { run: refresh, busy: refreshing } = useExclusiveAsync(async () => {
    await loadCampaigns(page);
  });

  const { run: retryLoad, busy: retrying } = useExclusiveAsync(async () => {
    await loadCampaigns(page);
  });

  const handleCreate = async (
    input: CreateWaitlistCampaignInput,
    idempotencyKey: string,
  ): Promise<CreateCampaignSubmitResult> => {
    const result = await createWaitlistCampaign(input, idempotencyKey);
    if (!result.success || !result.data) {
      return {
        success: false,
        error: result.error ?? "Failed to create campaign.",
        status: result.status,
      };
    }
    setCreatedMessage(
      `Campaign draft "${result.data.name}" was created. Open it to review and start when ready.`,
    );
    if (page === 1) {
      await loadCampaigns(1);
    } else {
      setPage(1);
    }
    return { success: true };
  };

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
  };

  return (
    <AdminShell
      mainClassName="bg-background"
      customHeader={
        <CampaignPageHeader
          onCreate={() => setCreateOpen(true)}
          onRefresh={() => void refresh()}
          refreshing={refreshing}
        />
      }
    >
      <AdminContainer flushTop className="space-y-6 pb-10">
        {createdMessage ? (
          <div
            role="status"
            className="rounded-lg border border-admin-success/25 bg-surface px-4 py-3 text-small text-foreground"
          >
            {createdMessage}
          </div>
        ) : null}

        {loadError ? (
          <AdminLoadErrorCallout
            title="Unable to load campaigns"
            onRetry={() => void retryLoad()}
            retrying={retrying}
          >
            <p>{loadError}</p>
          </AdminLoadErrorCallout>
        ) : null}

        {loading ? (
          <ListRowsSkeleton rows={6} />
        ) : data ? (
          <CampaignList
            campaigns={data.items}
            page={page}
            pageSize={CAMPAIGN_PAGE_SIZE}
            total={data.total}
            onPageChange={handlePageChange}
          />
        ) : null}

        <CreateCampaignModal
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onSubmit={handleCreate}
        />
      </AdminContainer>
    </AdminShell>
  );
}
