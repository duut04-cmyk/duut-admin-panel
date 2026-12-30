"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import AdminCallout from "@/ui/AdminCallout";
import AdminLoadErrorCallout from "@/components/AdminLoadErrorCallout";
import { useExclusiveAsync } from "@/lib/useExclusiveAsync";
import { useLoadedAsync } from "@/lib/useLoadedAsync";
import {
  deleteWaitlistRegistration,
  fetchUnmatchedWaitlistWebhookEvents,
  fetchWaitlistWorkerReadiness,
  recoverWaitlistConfirmationEmail,
  retryFailedWaitlistConfirmationEmail,
} from "../api";
import DeleteWaitlistRegistrationModal from "../components/DeleteWaitlistRegistrationModal";
import WaitlistDetailPageHeader from "../components/WaitlistDetailPageHeader";
import WaitlistRegistrationDetailCard from "../components/WaitlistRegistrationDetailCard";
import WaitlistReconciliationPanel from "../components/WaitlistReconciliationPanel";
import RecoverConfirmationEmailModal from "../components/RecoverConfirmationEmailModal";
import RetryConfirmationEmailModal from "../components/RetryConfirmationEmailModal";
import WaitlistWorkerReadinessPanel from "../components/WaitlistWorkerReadinessPanel";
import type {
  PaginatedWaitlistUnmatchedWebhookEvents,
  WaitlistReadinessSnapshot,
} from "@/data/waitlistTypes";
import { WAITLIST_PATH } from "../paths";
import {
  loadUnmatchedWaitlistWebhookEvents,
  loadWaitlistWorkerReadiness,
  runWaitlistConfirmationEmailRecoveryAction,
  runWaitlistConfirmationEmailRetryAction,
  runWaitlistRegistrationDeleteAction,
} from "../waitlistLoad";
import {
  buildWaitlistConfirmationEmailRecoveryNotice,
  buildWaitlistConfirmationEmailRetryNotice,
} from "../waitlistStatus";
import RegistrationDetailRouteShell from "./RegistrationDetailRouteShell";
import { useRegistrationDetail } from "./useRegistrationDetail";

type RegistrationDetailPageProps = {
  registrationId: string;
};

export default function RegistrationDetailPage({
  registrationId,
}: RegistrationDetailPageProps) {
  const {
    registration,
    loading,
    loadError,
    errorStatus,
    retryLoad,
    retrying,
    refresh,
    refreshing,
  } = useRegistrationDetail(registrationId);
  const router = useRouter();
  const [retryModalOpen, setRetryModalOpen] = useState(false);
  const [recoverModalOpen, setRecoverModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [readiness, setReadiness] = useState<WaitlistReadinessSnapshot | null>(null);
  const [readinessError, setReadinessError] = useState<string | null>(null);
  const [unmatchedWebhookEvents, setUnmatchedWebhookEvents] =
    useState<PaginatedWaitlistUnmatchedWebhookEvents | null>(null);
  const [unmatchedWebhookEventsError, setUnmatchedWebhookEventsError] = useState<
    string | null
  >(null);
  const [actionNotice, setActionNotice] = useState<{
    variant: "success" | "warning";
    title: string;
    message: string;
  } | null>(null);

  useLoadedAsync(async (isStale) => {
    const [readinessResult, unmatchedResult] = await Promise.all([
      loadWaitlistWorkerReadiness(fetchWaitlistWorkerReadiness),
      loadUnmatchedWaitlistWebhookEvents(() =>
        fetchUnmatchedWaitlistWebhookEvents({ page: 1, limit: 10 }),
      ),
    ]);
    if (isStale()) return;
    setReadiness(readinessResult.data);
    setReadinessError(readinessResult.error);
    setUnmatchedWebhookEvents(unmatchedResult.data);
    setUnmatchedWebhookEventsError(unmatchedResult.error);
  }, []);

  const { run: runRetryConfirmation, busy: retryingConfirmation } = useExclusiveAsync(
    async () => {
      setActionError(null);
      const result = await runWaitlistConfirmationEmailRetryAction({
        registrationId,
        retryConfirmationEmail: retryFailedWaitlistConfirmationEmail,
      });
      if (!result.data) {
        setActionError(result.error ?? "Failed to retry confirmation email.");
        if (result.status === 409 || result.status === 404) {
          await refresh();
        }
        return;
      }
      setRetryModalOpen(false);
      setActionNotice(buildWaitlistConfirmationEmailRetryNotice(result.data));
      await refresh();
    },
  );

  const { run: runRecoverConfirmation, busy: recoveringConfirmation } =
    useExclusiveAsync(async () => {
      setActionError(null);
      const result = await runWaitlistConfirmationEmailRecoveryAction({
        registrationId,
        recoverConfirmationEmail: recoverWaitlistConfirmationEmail,
      });
      if (!result.data) {
        setActionError(result.error ?? "Failed to recover confirmation email.");
        if (result.status === 409 || result.status === 404) {
          await refresh();
        }
        return;
      }
      setRecoverModalOpen(false);
      setActionNotice(buildWaitlistConfirmationEmailRecoveryNotice(result.data));
      await refresh();
    });

  const { run: runDeleteRegistration, busy: deletingRegistration } = useExclusiveAsync(
    async () => {
      if (!registration) return;
      setDeleteError(null);
      const result = await runWaitlistRegistrationDeleteAction({
        registrationId: registration.id,
        deleteRegistration: deleteWaitlistRegistration,
      });
      if (!result.data) {
        setDeleteError(result.error ?? "Failed to delete waitlist registration.");
        if (result.status === 404) {
          setDeleteModalOpen(false);
          await refresh();
        }
        return;
      }
      setDeleteModalOpen(false);
      router.push(WAITLIST_PATH);
      router.refresh();
    },
  );

  return (
    <RegistrationDetailRouteShell
      registrationId={registrationId}
      loading={loading}
      registration={registration}
      loadError={loadError}
      errorStatus={errorStatus}
      retryLoad={() => void retryLoad()}
      retrying={retrying}
      customHeader={
        registration ? (
          <WaitlistDetailPageHeader
            registration={registration}
            onDelete={() => {
              setDeleteError(null);
              setDeleteModalOpen(true);
            }}
          />
        ) : undefined
      }
    >
      {(loaded) => (
        <>
          {loadError ? (
            <div role="alert">
              <AdminLoadErrorCallout
                title="Unable to refresh waitlist registration"
                onRetry={() => void refresh()}
                retrying={refreshing}
              >
                <p>{loadError}</p>
              </AdminLoadErrorCallout>
            </div>
          ) : null}

          {actionNotice ? (
            <div role="status">
              <AdminCallout variant={actionNotice.variant} title={actionNotice.title}>
                {actionNotice.message}
              </AdminCallout>
            </div>
          ) : null}

          {readiness ? (
            <WaitlistWorkerReadinessPanel
              readiness={readiness}
              unmatchedWebhookEvents={unmatchedWebhookEvents}
              unmatchedWebhookEventsError={unmatchedWebhookEventsError}
            />
          ) : readinessError ? (
            <AdminCallout variant="warning" title="Worker readiness unavailable">
              {readinessError}
            </AdminCallout>
          ) : null}

          <WaitlistRegistrationDetailCard
            registration={loaded}
            onRetryConfirmationEmail={() => {
              setActionError(null);
              setActionNotice(null);
              setRetryModalOpen(true);
            }}
            onRecoverConfirmationEmail={() => {
              setActionError(null);
              setActionNotice(null);
              setRecoverModalOpen(true);
            }}
          />

          <WaitlistReconciliationPanel registration={loaded} onResolved={refresh} />

          <RetryConfirmationEmailModal
            open={retryModalOpen}
            registration={loaded}
            onClose={() => {
              if (retryingConfirmation) return;
              setActionError(null);
              setRetryModalOpen(false);
            }}
            onConfirm={() => void runRetryConfirmation()}
            busy={retryingConfirmation}
            error={retryModalOpen ? actionError : null}
          />

          <RecoverConfirmationEmailModal
            open={recoverModalOpen}
            registration={loaded}
            onClose={() => {
              if (recoveringConfirmation) return;
              setActionError(null);
              setRecoverModalOpen(false);
            }}
            onConfirm={() => void runRecoverConfirmation()}
            busy={recoveringConfirmation}
            error={recoverModalOpen ? actionError : null}
          />

          <DeleteWaitlistRegistrationModal
            open={deleteModalOpen}
            registration={loaded}
            onClose={() => {
              if (deletingRegistration) return;
              setDeleteError(null);
              setDeleteModalOpen(false);
            }}
            onConfirm={() => void runDeleteRegistration()}
            busy={deletingRegistration}
            error={deleteModalOpen ? deleteError : null}
          />
        </>
      )}
    </RegistrationDetailRouteShell>
  );
}
