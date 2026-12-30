"use client";

import { useCallback, useState } from "react";
import type { WaitlistCampaignDetailResponse } from "@/data/waitlistTypes";
import { useExclusiveAsync } from "@/lib/useExclusiveAsync";
import { useLoadedAsync } from "@/lib/useLoadedAsync";
import { fetchWaitlistCampaignDetail } from "../../api";
import { CAMPAIGN_RECIPIENT_PAGE_SIZE } from "../../waitlistFilters";
import { loadWaitlistCampaignDetail } from "../../waitlistLoad";

export function useCampaignDetail(campaignId: string) {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<WaitlistCampaignDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);

  const loadCampaign = useCallback(
    async (
      targetPage: number,
      mode: "initial" | "refresh" = "initial",
      isStale: () => boolean = () => false,
    ) => {
      if (mode === "initial") {
        setLoading(true);
        setData(null);
      }
      setLoadError(null);
      setErrorStatus(null);

      const result = await loadWaitlistCampaignDetail({
        campaignId,
        page: targetPage,
        limit: CAMPAIGN_RECIPIENT_PAGE_SIZE,
        fetchDetail: fetchWaitlistCampaignDetail,
      });

      if (isStale()) return;

      if (mode === "initial") {
        setLoading(false);
      }

      if (!result.data) {
        if (mode === "initial" || result.status === 404) {
          setData(null);
        }
        setLoadError(result.error);
        setErrorStatus(result.status ?? null);
        return;
      }

      setData(result.data);
      if (result.data.recipients.page !== targetPage) {
        setPage(result.data.recipients.page);
      }
    },
    [campaignId],
  );

  useLoadedAsync(
    async (isStale) => {
      await loadCampaign(page, "initial", isStale);
    },
    [loadCampaign, page],
  );

  const { run: retryLoad, busy: retrying } = useExclusiveAsync(async () => {
    await loadCampaign(page, "initial");
  });

  const { run: refresh, busy: refreshing } = useExclusiveAsync(async () => {
    await loadCampaign(page, "refresh");
  });

  const reload = useCallback(
    async (targetPage: number = page) => {
      if (targetPage !== page) {
        setPage(targetPage);
        return;
      }
      await loadCampaign(targetPage, "refresh");
    },
    [loadCampaign, page],
  );

  return {
    data,
    loading,
    loadError,
    errorStatus,
    page,
    setPage,
    retryLoad,
    retrying,
    refresh,
    refreshing,
    reload,
  };
}
