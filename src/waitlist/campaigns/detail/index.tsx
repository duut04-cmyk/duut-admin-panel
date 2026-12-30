"use client";

import { useState } from "react";
import type { WaitlistCampaignDetailResponse } from "@/data/waitlistTypes";
import Button from "@/common/components/Button";
import AdminCallout from "@/ui/AdminCallout";
import AdminLoadErrorCallout from "@/components/AdminLoadErrorCallout";
import { useExclusiveAsync } from "@/lib/useExclusiveAsync";
import {
  retryFailedWaitlistCampaignRecipients,
  startWaitlistCampaign,
} from "../../api";
import { CAMPAIGN_RECIPIENT_PAGE_SIZE } from "../../waitlistFilters";
import {
  runCampaignRetryFailedAction,
  runCampaignStartAction,
} from "../../waitlistLoad";
import { formatWaitlistTimestamp } from "../../waitlistStatus";
import CampaignActionConfirmModal from "../components/CampaignActionConfirmModal";
import CampaignAudienceNotice from "../components/CampaignAudienceNotice";
import CampaignDetailPageHeader from "../components/CampaignDetailPageHeader";
import CampaignProgressCards from "../components/CampaignProgressCards";
import CampaignRecipientList from "../components/CampaignRecipientList";
import CampaignDetailRouteShell from "./CampaignDetailRouteShell";
import { useCampaignDetail } from "./useCampaignDetail";

type CampaignDetailPageProps = {
  campaignId: string;
};

export default function CampaignDetailPage({ campaignId }: CampaignDetailPageProps) {
  const {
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
  } = useCampaignDetail(campaignId);

  const [startModalOpen, setStartModalOpen] = useState(false);
  const [retryModalOpen, setRetryModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const { run: runStart, busy: starting } = useExclusiveAsync(async () => {
    setActionError(null);
    const result = await runCampaignStartAction({
      campaignId,
      start: startWaitlistCampaign,
    });
    if (!result.data) {
      setActionError(result.error ?? "Failed to start campaign.");
      if (result.status === 409 || result.status === 404) {
        await reload();
      }
      return;
    }
    setStartModalOpen(false);
    setActionNotice(
      result.data.alreadyStarted
        ? "This campaign had already been started. The latest campaign state has been loaded."
        : `Campaign started. ${result.data.recipientCount.toLocaleString()} recipient${
            result.data.recipientCount === 1 ? "" : "s"
          } snapshotted and processed by this admin action.`,
    );
    await reload(1);
  });

  const { run: runRetry, busy: retryingAction } = useExclusiveAsync(async () => {
    setActionError(null);
    const result = await runCampaignRetryFailedAction({
      campaignId,
      retryFailed: retryFailedWaitlistCampaignRecipients,
    });
    if (!result.data) {
      setActionError(result.error ?? "Failed to retry failed recipients.");
      if (result.status === 409 || result.status === 404) {
        await reload();
      }
      return;
    }
    setRetryModalOpen(false);
    setActionNotice(
      result.data.requeuedCount === 0
        ? "No failed recipients were requeued. This is a safe no-op if there are no failed recipients left to retry."
        : `${result.data.requeuedCount.toLocaleString()} failed recipient${
            result.data.requeuedCount === 1 ? "" : "s"
          } requeued for another delivery attempt. Already-sent recipients were not changed.`,
    );
    await reload();
  });

  return (
    <CampaignDetailRouteShell
      campaignId={campaignId}
      loading={loading}
      data={data}
      loadError={loadError}
      errorStatus={errorStatus}
      retryLoad={() => void retryLoad()}
      retrying={retrying}
      customHeader={
        data ? (
          <CampaignDetailPageHeader
            campaign={data.campaign}
            onRefresh={() => void refresh()}
            refreshing={refreshing}
          />
        ) : undefined
      }
    >
      {(loaded: WaitlistCampaignDetailResponse) => {
        const { campaign, recipients } = loaded;
        const canStart = campaign.status === "QUEUED";
        const canRetry = campaign.failedCount > 0;

        return (
          <>
            {loadError ? (
              <div role="alert">
                <AdminLoadErrorCallout
                  title="Unable to refresh campaign"
                  onRetry={() => void refresh()}
                  retrying={refreshing}
                >
                  <p>{loadError}</p>
                </AdminLoadErrorCallout>
              </div>
            ) : null}

            {actionNotice ? (
              <div role="status">
                <AdminCallout variant="success" title="Campaign updated">
                  {actionNotice}
                </AdminCallout>
              </div>
            ) : null}

            <CampaignAudienceNotice />

            <CampaignProgressCards campaign={campaign} />

            <section
              aria-labelledby="campaign-content-heading"
              className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]"
            >
              <article className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_-16px_rgba(23,23,23,0.14)]">
                <div className="border-b border-border px-4 py-4 sm:px-5 lg:px-6">
                  <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
                    Content
                  </p>
                  <h2
                    id="campaign-content-heading"
                    className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground"
                  >
                    Campaign message
                  </h2>
                </div>
                <div className="space-y-4 p-4 sm:p-5 lg:p-6">
                  <div>
                    <p className="text-caption text-muted-foreground">Subject</p>
                    <p className="mt-1 break-words text-body font-semibold text-foreground">
                      {campaign.subject}
                    </p>
                  </div>
                  <div>
                    <p className="text-caption text-muted-foreground">Body</p>
                    <p className="mt-1 whitespace-pre-wrap break-words rounded-control border border-border bg-surface/40 p-4 text-small leading-relaxed text-foreground">
                      {campaign.body}
                    </p>
                  </div>
                </div>
              </article>

              <article className="min-w-0 overflow-hidden rounded-[10px] border border-border bg-white shadow-[0_8px_24px_-16px_rgba(23,23,23,0.14)]">
                <div className="border-b border-border px-4 py-4 sm:px-5 lg:px-6">
                  <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
                    Actions
                  </p>
                  <h2 className="mt-0.5 text-body-lg font-bold tracking-tight text-foreground">
                    Campaign controls
                  </h2>
                </div>
                <div className="space-y-4 p-4 sm:p-5 lg:p-6">
                  <dl className="text-small">
                    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-2.5">
                      <dt className="text-caption text-muted-foreground">Created</dt>
                      <dd className="text-right font-medium tabular-nums">
                        {formatWaitlistTimestamp(campaign.createdAt)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4 border-b border-border/60 py-2.5">
                      <dt className="text-caption text-muted-foreground">Started</dt>
                      <dd className="text-right font-medium tabular-nums">
                        {formatWaitlistTimestamp(campaign.startedAt)}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-4 py-2.5">
                      <dt className="text-caption text-muted-foreground">Completed</dt>
                      <dd className="text-right font-medium tabular-nums">
                        {formatWaitlistTimestamp(campaign.completedAt)}
                      </dd>
                    </div>
                  </dl>

                  <div className="flex flex-col gap-2">
                    {canStart ? (
                      <Button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setActionNotice(null);
                          setStartModalOpen(true);
                        }}
                        disabled={starting || retryingAction}
                      >
                        Start campaign
                      </Button>
                    ) : null}
                    {canRetry ? (
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => {
                          setActionError(null);
                          setActionNotice(null);
                          setRetryModalOpen(true);
                        }}
                        disabled={starting || retryingAction}
                      >
                        Retry failed recipients
                      </Button>
                    ) : null}
                    {!canStart && !canRetry ? (
                      <p className="text-small text-muted-foreground">
                        No campaign actions are available in the current backend state.
                        Use Refresh to check progress.
                      </p>
                    ) : null}
                  </div>
                </div>
              </article>
            </section>

            <CampaignRecipientList
              recipients={recipients.items}
              page={page}
              pageSize={CAMPAIGN_RECIPIENT_PAGE_SIZE}
              total={recipients.total}
              onPageChange={(nextPage) => {
                setPage(nextPage);
              }}
            />

            <CampaignActionConfirmModal
              mode="start"
              campaign={campaign}
              open={startModalOpen}
              onClose={() => {
                if (starting) return;
                setActionError(null);
                setStartModalOpen(false);
              }}
              onConfirm={() => void runStart()}
              busy={starting}
              error={startModalOpen ? actionError : null}
            />

            <CampaignActionConfirmModal
              mode="retry"
              campaign={campaign}
              open={retryModalOpen}
              onClose={() => {
                if (retryingAction) return;
                setActionError(null);
                setRetryModalOpen(false);
              }}
              onConfirm={() => void runRetry()}
              busy={retryingAction}
              error={retryModalOpen ? actionError : null}
            />
          </>
        );
      }}
    </CampaignDetailRouteShell>
  );
}
