"use client";

import type { ReportingDateRangeKey } from "@/lib/reportingDateRange";
import type { DateRangeKey } from "@/data/orchestrationMetrics";
import { getAdminFirstName, getTimeBasedGreeting } from "@/lib/adminDisplayName";
import { useAdminSessionContext } from "@/components/AdminSessionProvider";
import { ADMIN_SHELL_CONTENT_PADDING } from "@/components/layout";
import DashboardCardDateRange from "./DashboardCardDateRange";

export type DashboardPageHeaderProps = {
  dateRange: ReportingDateRangeKey;
  onDateRangeChange: (value: ReportingDateRangeKey) => void;
};

export default function DashboardPageHeader({
  dateRange,
  onDateRangeChange,
}: DashboardPageHeaderProps) {
  const { account } = useAdminSessionContext();
  const greeting = getTimeBasedGreeting(
    new Date(),
    account ? getAdminFirstName({ name: account.name, email: account.email }) : "there",
  );

  return (
    <header
      className={`bg-background pb-4 pt-4 lg:pb-5 lg:pt-5 ${ADMIN_SHELL_CONTENT_PADDING}`}
    >
      <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
        Overview
      </p>
      <p className="mt-1 text-small text-muted-foreground">{greeting}</p>

      <h1 className="mt-1 text-[1.75rem] font-bold leading-tight tracking-tight text-foreground md:text-heading-md">
        Here&apos;s what&apos;s happening with Doot
      </h1>

      <div className="mt-1.5 flex items-center justify-between gap-3">
        <p className="min-w-0 flex-1 max-w-2xl text-small leading-snug text-muted-foreground">
          Real-time performance, delivery trends, and platform health at a glance.
        </p>
        <div className="shrink-0 self-center md:pb-0.5">
          <DashboardCardDateRange
            value={dateRange}
            onChange={(value: DateRangeKey) => {
              if (value === "7d" || value === "30d" || value === "month") {
                onDateRangeChange(value);
              }
            }}
          />
        </div>
      </div>
    </header>
  );
}
