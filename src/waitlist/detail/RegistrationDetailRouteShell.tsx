"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { WaitlistRegistrationDetail } from "@/data/waitlistTypes";
import AdminContainer from "@/components/AdminContainer";
import AdminLoadErrorCallout from "@/components/AdminLoadErrorCallout";
import AdminShell from "@/components/AdminShell";
import AdminSkeleton from "@/ui/AdminSkeleton";
import AdminEmptyState from "@/ui/AdminEmptyState";
import { WaitlistDetailLoadingHeader } from "../components/WaitlistDetailPageHeader";
import { WAITLIST_PATH } from "../paths";

type RegistrationDetailRouteShellProps = {
  registrationId: string;
  loading: boolean;
  registration: WaitlistRegistrationDetail | null;
  loadError: string | null;
  errorStatus: number | null;
  retryLoad: () => void;
  retrying: boolean;
  customHeader?: ReactNode;
  children: (registration: WaitlistRegistrationDetail) => ReactNode;
};

function DetailSkeleton() {
  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-2" aria-busy="true">
      <div className="space-y-6">
        <AdminSkeleton variant="card" className="h-64" />
        <AdminSkeleton variant="card" className="h-36" />
      </div>
      <AdminSkeleton variant="card" className="h-72" />
    </div>
  );
}

export default function RegistrationDetailRouteShell({
  registrationId,
  loading,
  registration,
  loadError,
  errorStatus,
  retryLoad,
  retrying,
  customHeader,
  children,
}: RegistrationDetailRouteShellProps) {
  if (loading) {
    return (
      <AdminShell
        hideGlobalSearch
        customHeader={customHeader ?? <WaitlistDetailLoadingHeader />}
      >
        <AdminContainer flushTop className="space-y-6 pb-10">
          <DetailSkeleton />
        </AdminContainer>
      </AdminShell>
    );
  }

  if (!registration) {
    const notFound = errorStatus === 404;
    return (
      <AdminShell
        hideGlobalSearch
        customHeader={<WaitlistDetailLoadingHeader notFound={notFound} />}
      >
        <AdminContainer flushTop className="space-y-6 pb-10">
          {notFound ? (
            <AdminEmptyState
              title="Registration not found"
              description={`No waitlist registration exists for ID "${registrationId}".`}
              action={
                <Link
                  href={WAITLIST_PATH}
                  className="text-small font-medium text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  Back to waitlist
                </Link>
              }
            />
          ) : (
            <AdminLoadErrorCallout
              title="Unable to load waitlist registration"
              onRetry={() => void retryLoad()}
              retrying={retrying}
            >
              <p>{loadError ?? "Failed to load waitlist registration."}</p>
            </AdminLoadErrorCallout>
          )}
        </AdminContainer>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      mainClassName="bg-background"
      hideGlobalSearch
      customHeader={customHeader}
    >
      <AdminContainer flushTop className="space-y-6 pb-10">
        {children(registration)}
      </AdminContainer>
    </AdminShell>
  );
}
