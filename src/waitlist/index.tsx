"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  PaginatedWaitlistRegistrations,
  WaitlistRegistrationListItem,
  WaitlistStats,
} from "@/data/waitlistTypes";
import { useExclusiveAsync } from "@/lib/useExclusiveAsync";
import { useLoadedAsync } from "@/lib/useLoadedAsync";
import AdminContainer from "@/components/AdminContainer";
import AdminLoadErrorCallout from "@/components/AdminLoadErrorCallout";
import AdminShell from "@/components/AdminShell";
import { ADMIN_LIST_PAGE_FILTERS_SECTION } from "@/components/layout";
import { ListRowsSkeleton } from "@/components/loading/skeletonSections";
import AdminCallout from "@/ui/AdminCallout";
import {
  deleteWaitlistRegistration,
  fetchWaitlistRegistrations,
  fetchWaitlistStats,
} from "./api";
import DeleteWaitlistRegistrationModal from "./components/DeleteWaitlistRegistrationModal";
import WaitlistFilters from "./components/WaitlistFilters";
import WaitlistPageHeader from "./components/WaitlistPageHeader";
import WaitlistRegistrationList from "./components/WaitlistRegistrationList";
import WaitlistOperationalControls from "./components/WaitlistOperationalControls";
import WaitlistStatsCards, {
  WaitlistStatsSkeleton,
} from "./components/WaitlistStatsCards";
import {
  DEFAULT_WAITLIST_FILTERS,
  WAITLIST_PAGE_SIZE,
  validateWaitlistDateRange,
  type WaitlistFilterState,
} from "./waitlistFilters";
import {
  loadWaitlistRegistrations,
  loadWaitlistStats,
  runWaitlistRegistrationDeleteAction,
} from "./waitlistLoad";

export default function WaitlistDashboardPage() {
  const [stats, setStats] = useState<WaitlistStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [filters, setFilters] = useState<WaitlistFilterState>(DEFAULT_WAITLIST_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [registrations, setRegistrations] =
    useState<PaginatedWaitlistRegistrations | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WaitlistRegistrationListItem | null>(
    null,
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search);
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  const loadStats = useCallback(async (isStale: () => boolean = () => false) => {
    setStatsLoading(true);
    setStatsError(null);
    const result = await loadWaitlistStats(fetchWaitlistStats);
    if (isStale()) return;
    setStatsLoading(false);
    setStats(result.data);
    setStatsError(result.error);
  }, []);

  const {
    status: statusFilter,
    eligibilityStatus: eligibilityFilter,
    confirmationEmailStatus: confirmationFilter,
    registeredFrom,
    registeredTo,
  } = filters;

  const loadRegistrations = useCallback(
    async (isStale: () => boolean = () => false) => {
      setLoading(true);
      setLoadError(null);
      const currentDateError = validateWaitlistDateRange({
        registeredFrom,
        registeredTo,
      });
      if (currentDateError) {
        setLoading(false);
        setRegistrations(null);
        return;
      }
      const result = await loadWaitlistRegistrations({
        filters: {
          search: debouncedSearch,
          status: statusFilter,
          eligibilityStatus: eligibilityFilter,
          confirmationEmailStatus: confirmationFilter,
          registeredFrom,
          registeredTo,
        },
        page,
        limit: WAITLIST_PAGE_SIZE,
        fetchRegistrations: fetchWaitlistRegistrations,
      });
      if (isStale()) return;
      setLoading(false);
      setRegistrations(result.data);
      setLoadError(result.error);
    },
    [
      debouncedSearch,
      statusFilter,
      eligibilityFilter,
      confirmationFilter,
      registeredFrom,
      registeredTo,
      page,
    ],
  );

  useLoadedAsync(
    async (isStale) => {
      await loadStats(isStale);
    },
    [loadStats],
  );

  useLoadedAsync(
    async (isStale) => {
      await loadRegistrations(isStale);
    },
    [loadRegistrations],
  );

  const { run: retryStats, busy: retryingStats } = useExclusiveAsync(async () => {
    await loadStats();
  });

  const { run: retryList, busy: retryingList } = useExclusiveAsync(async () => {
    await loadRegistrations();
  });

  const { run: runDeleteRegistration, busy: deletingRegistration } = useExclusiveAsync(
    async () => {
      if (!deleteTarget) return;
      setDeleteError(null);
      setDeleteNotice(null);
      const result = await runWaitlistRegistrationDeleteAction({
        registrationId: deleteTarget.id,
        deleteRegistration: deleteWaitlistRegistration,
      });
      if (!result.data) {
        setDeleteError(result.error ?? "Failed to delete waitlist registration.");
        if (result.status === 404) {
          setDeleteTarget(null);
          await Promise.all([loadStats(), loadRegistrations()]);
        }
        return;
      }

      const deletedName = deleteTarget.name;
      setDeleteTarget(null);
      setDeleteNotice(`Deleted waitlist registration for ${deletedName}.`);
      if (page > 1 && (registrations?.items.length ?? 0) <= 1) {
        setPage(page - 1);
        await loadStats();
      } else {
        await Promise.all([loadStats(), loadRegistrations()]);
      }
    },
  );

  const handleFiltersChange = (next: WaitlistFilterState) => {
    setPage(1);
    setDeleteNotice(null);
    setFilters(next);
  };

  const handlePageChange = (nextPage: number) => {
    setDeleteNotice(null);
    setPage(nextPage);
  };

  const handleDeleteRequest = (registration: WaitlistRegistrationListItem) => {
    setDeleteError(null);
    setDeleteNotice(null);
    setDeleteTarget(registration);
  };

  const dateError = validateWaitlistDateRange({
    registeredFrom,
    registeredTo,
  });

  return (
    <AdminShell
      mainClassName="bg-background"
      hideGlobalSearch
      customHeader={<WaitlistPageHeader />}
    >
      <AdminContainer flushTop className="space-y-5 pb-10">
        <WaitlistOperationalControls />

        {statsError ? (
          <div role="alert">
            <AdminLoadErrorCallout
              title="Unable to load waitlist statistics"
              onRetry={() => void retryStats()}
              retrying={retryingStats}
            >
              <p>{statsError}</p>
            </AdminLoadErrorCallout>
          </div>
        ) : null}

        {statsLoading ? (
          <WaitlistStatsSkeleton />
        ) : stats ? (
          <WaitlistStatsCards stats={stats} />
        ) : null}

        {deleteNotice ? (
          <div role="status">
            <AdminCallout variant="success" title="Registration deleted">
              {deleteNotice}
            </AdminCallout>
          </div>
        ) : null}

        <div className={ADMIN_LIST_PAGE_FILTERS_SECTION}>
          <WaitlistFilters
            filters={filters}
            onChange={handleFiltersChange}
            resultCount={dateError ? 0 : (registrations?.total ?? 0)}
            dateError={dateError}
          />

          {loadError ? (
            <div role="alert">
              <AdminLoadErrorCallout
                title="Unable to load waitlist registrations"
                onRetry={() => void retryList()}
                retrying={retryingList}
              >
                <p>{loadError}</p>
              </AdminLoadErrorCallout>
            </div>
          ) : null}

          {dateError ? (
            <p className="text-small text-muted-foreground">
              Fix the registration date range to load waitlist registrations.
            </p>
          ) : loading ? (
            <ListRowsSkeleton rows={10} />
          ) : (
            <WaitlistRegistrationList
              registrations={registrations?.items ?? []}
              page={page}
              pageSize={WAITLIST_PAGE_SIZE}
              total={registrations?.total ?? 0}
              onPageChange={handlePageChange}
              onDeleteRegistration={handleDeleteRequest}
            />
          )}
        </div>
      </AdminContainer>

      <DeleteWaitlistRegistrationModal
        open={Boolean(deleteTarget)}
        registration={deleteTarget}
        onClose={() => {
          if (deletingRegistration) return;
          setDeleteError(null);
          setDeleteTarget(null);
        }}
        onConfirm={() => void runDeleteRegistration()}
        busy={deletingRegistration}
        error={deleteTarget ? deleteError : null}
      />
    </AdminShell>
  );
}
