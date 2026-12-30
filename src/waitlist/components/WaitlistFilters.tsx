"use client";

import { useMemo } from "react";
import Input from "@/common/components/Input";
import AdminCustomSelect from "@/ui/AdminCustomSelect";
import AdminFilterChip from "@/ui/AdminFilterChip";
import AdminFilterToolbar from "@/ui/AdminFilterToolbar";
import {
  DEFAULT_WAITLIST_FILTERS,
  WAITLIST_CONFIRMATION_EMAIL_OPTIONS,
  WAITLIST_ELIGIBILITY_OPTIONS,
  WAITLIST_STATUS_OPTIONS,
  countActiveWaitlistFilters,
  countSheetWaitlistFilters,
  type WaitlistFilterState,
} from "../waitlistFilters";

type WaitlistFiltersProps = {
  filters: WaitlistFilterState;
  onChange: (filters: WaitlistFilterState) => void;
  resultCount: number;
  dateError?: string;
};

function optionLabel(
  options: readonly { value: string; label: string }[],
  value: string,
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}

export default function WaitlistFilters({
  filters,
  onChange,
  resultCount,
  dateError,
}: WaitlistFiltersProps) {
  const update = (partial: Partial<WaitlistFilterState>) => {
    onChange({ ...filters, ...partial });
  };

  const totalActiveCount = useMemo(
    () => countActiveWaitlistFilters(filters),
    [filters],
  );
  const sheetActiveCount = useMemo(() => countSheetWaitlistFilters(filters), [filters]);

  const activeFilterChips = (
    <>
      {filters.status !== "all" ? (
        <AdminFilterChip
          label={optionLabel(WAITLIST_STATUS_OPTIONS, filters.status)}
          onRemove={() => update({ status: "all" })}
        />
      ) : null}
      {filters.eligibilityStatus !== "all" ? (
        <AdminFilterChip
          label={optionLabel(WAITLIST_ELIGIBILITY_OPTIONS, filters.eligibilityStatus)}
          onRemove={() => update({ eligibilityStatus: "all" })}
        />
      ) : null}
      {filters.confirmationEmailStatus !== "all" ? (
        <AdminFilterChip
          label={optionLabel(
            WAITLIST_CONFIRMATION_EMAIL_OPTIONS,
            filters.confirmationEmailStatus,
          )}
          onRemove={() => update({ confirmationEmailStatus: "all" })}
        />
      ) : null}
      {filters.registeredFrom.trim() ? (
        <AdminFilterChip
          label={`From ${filters.registeredFrom} IST`}
          onRemove={() => update({ registeredFrom: "" })}
        />
      ) : null}
      {filters.registeredTo.trim() ? (
        <AdminFilterChip
          label={`To ${filters.registeredTo} IST`}
          onRemove={() => update({ registeredTo: "" })}
        />
      ) : null}
    </>
  );

  const sheetContent = (
    <div className="space-y-4">
      <AdminCustomSelect
        variant="panel"
        label="Registration status"
        value={filters.status}
        options={WAITLIST_STATUS_OPTIONS.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
        onChange={(status) =>
          update({ status: status as WaitlistFilterState["status"] })
        }
      />
      <AdminCustomSelect
        variant="panel"
        label="Promotion eligibility"
        value={filters.eligibilityStatus}
        options={WAITLIST_ELIGIBILITY_OPTIONS.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
        onChange={(eligibilityStatus) =>
          update({
            eligibilityStatus:
              eligibilityStatus as WaitlistFilterState["eligibilityStatus"],
          })
        }
      />
      <AdminCustomSelect
        variant="panel"
        label="Confirmation email status"
        value={filters.confirmationEmailStatus}
        options={WAITLIST_CONFIRMATION_EMAIL_OPTIONS.map((option) => ({
          value: option.value,
          label: option.label,
        }))}
        onChange={(confirmationEmailStatus) =>
          update({
            confirmationEmailStatus:
              confirmationEmailStatus as WaitlistFilterState["confirmationEmailStatus"],
          })
        }
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label
            htmlFor="waitlist-registered-from"
            className="mb-1.5 block text-caption font-medium text-muted-foreground"
          >
            Registered from (IST)
          </label>
          <Input
            id="waitlist-registered-from"
            type="date"
            value={filters.registeredFrom}
            onChange={(event) => update({ registeredFrom: event.target.value })}
            error={Boolean(dateError) && filters.registeredFrom.trim().length > 0}
          />
        </div>
        <div>
          <label
            htmlFor="waitlist-registered-to"
            className="mb-1.5 block text-caption font-medium text-muted-foreground"
          >
            Registered to (IST)
          </label>
          <Input
            id="waitlist-registered-to"
            type="date"
            value={filters.registeredTo}
            onChange={(event) => update({ registeredTo: event.target.value })}
            error={Boolean(dateError) && filters.registeredTo.trim().length > 0}
          />
        </div>
      </div>
      {dateError ? (
        <p role="alert" className="text-caption text-admin-danger">
          {dateError}
        </p>
      ) : null}
    </div>
  );

  return (
    <div className="space-y-2">
      <AdminFilterToolbar
        headingId="waitlist-filters-heading"
        sheetTitle="Waitlist filters"
        resultSummary={`${resultCount.toLocaleString()} registration${resultCount === 1 ? "" : "s"} matching`}
        sheetContent={sheetContent}
        sheetActiveCount={sheetActiveCount}
        totalActiveCount={totalActiveCount}
        onClearFilters={() => onChange(DEFAULT_WAITLIST_FILTERS)}
        activeFilterChips={activeFilterChips}
        search={
          <Input
            type="search"
            placeholder="Search by name or email…"
            value={filters.search}
            onChange={(event) => update({ search: event.target.value })}
            aria-label="Search waitlist registrations"
            className="border-border/60 shadow-sm"
          />
        }
        period={<span className="hidden" aria-hidden="true" />}
      />
    </div>
  );
}
