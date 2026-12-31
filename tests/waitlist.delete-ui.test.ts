import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/components/AdminUserMenu.tsx", () => ({ default: () => null }));
vi.mock("../src/components/AdminNotificationsButton.tsx", () => ({
  default: () => null,
}));
vi.mock("../src/components/AdminGlobalSearch.tsx", async () => {
  const React = await import("react");
  return { default: () => React.createElement("div", null, "Search deliveries") };
});
import type {
  WaitlistRegistrationDetail,
  WaitlistRegistrationListItem,
  WaitlistStats,
} from "../src/data/waitlistTypes.ts";
import AdminTopBar from "../src/components/AdminTopBar.tsx";
import DeleteWaitlistRegistrationModal from "../src/waitlist/components/DeleteWaitlistRegistrationModal.tsx";
import WaitlistDetailPageHeader from "../src/waitlist/components/WaitlistDetailPageHeader.tsx";
import WaitlistPageHeader from "../src/waitlist/components/WaitlistPageHeader.tsx";
import WaitlistRegistrationList from "../src/waitlist/components/WaitlistRegistrationList.tsx";
import WaitlistRegistrationRow from "../src/waitlist/components/WaitlistRegistrationRow.tsx";
import WaitlistStatsCards from "../src/waitlist/components/WaitlistStatsCards.tsx";
import { WAITLIST_PAGE_SIZE } from "../src/waitlist/waitlistFilters.ts";

const registration: WaitlistRegistrationListItem = {
  id: "00000000-0000-4000-8000-000000000001",
  name: "Jane Doe",
  email: "jane@example.com",
  registeredAt: "2026-12-25T06:10:23.249Z",
  status: "REGISTERED",
  eligibilityStatus: "ELIGIBLE",
  confirmationEmailStatus: "PENDING",
  confirmationEmailDisplayState: "PENDING",
  confirmationEmailAutoRolloutEligible: false,
  confirmationEmailDeliveryStatus: "UNKNOWN",
  confirmationEmailAttempts: 0,
  confirmationEmailSentAt: null,
};

const stats: WaitlistStats = {
  totalRegistrations: 2,
  eligibleRegistrations: 2,
  ineligibleRegistrations: 0,
  afterCutoffRegistrations: 0,
  unsubscribedRegistrations: 0,
  confirmationEmailPending: 1,
  confirmationEmailSending: 0,
  confirmationEmailSent: 1,
  confirmationEmailFailed: 0,
  snapshotAt: "2026-12-25T10:12:00.000Z",
};

describe("waitlist admin simplified page UI", () => {
  it("renders only four compact primary stats cards and no snapshot meta line", () => {
    const html = renderToStaticMarkup(createElement(WaitlistStatsCards, { stats }));
    expect(html).toContain("Total registrations");
    expect(html).toContain("Confirmation pending");
    expect(html).toContain("Confirmation sent");
    expect(html).toContain("Confirmation failed");
    expect(html).not.toContain("Eligible for promotion");
    expect(html).not.toContain("Ineligible");
    expect(html).not.toContain("Confirmation sending");
    expect(html).not.toContain("Snapshot:");
    expect(html).not.toContain("Unsubscribed:");
    expect(html).not.toContain("After cutoff records");
    expect(html.match(/rounded-xl border/g)?.length).toBe(4);
  });

  it("renders a delete action for each registration in the list and row", () => {
    const html = renderToStaticMarkup(
      createElement(WaitlistRegistrationList, {
        registrations: [registration],
        page: 1,
        pageSize: WAITLIST_PAGE_SIZE,
        total: 1,
        onPageChange: () => undefined,
        onDeleteRegistration: () => undefined,
      }),
    );
    expect(html).toContain("Delete");
    expect(html).toContain("Delete waitlist registration for Jane Doe");
    expect(html).not.toContain("Sent");
    expect(WAITLIST_PAGE_SIZE).toBe(10);
  });

  it("renders pagination after the first 10 registrations", () => {
    const registrations = Array.from({ length: 10 }, (_, index) => ({
      ...registration,
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      name: `Registrant ${index + 1}`,
    }));
    const html = renderToStaticMarkup(
      createElement(WaitlistRegistrationList, {
        registrations,
        page: 1,
        pageSize: WAITLIST_PAGE_SIZE,
        total: 11,
        onPageChange: () => undefined,
        onDeleteRegistration: () => undefined,
      }),
    );
    expect(html).toContain("1–10");
    expect(html).toContain("1 / 2");
    expect(html).toContain("Prev");
    expect(html).toContain("Next");
  });

  it("omits the untracked delivery status label while showing tracked statuses", () => {
    const untracked = renderToStaticMarkup(
      createElement(WaitlistRegistrationRow, { registration }),
    );
    expect(untracked).not.toContain("Delivery not tracked");

    const tracked = renderToStaticMarkup(
      createElement(WaitlistRegistrationRow, {
        registration: {
          ...registration,
          confirmationEmailDeliveryStatus: "DELIVERED",
        },
      }),
    );
    expect(tracked).toContain("Delivered");
    expect(tracked).not.toContain("Delivery not tracked");
  });

  it("does not render delete when no handler is supplied and renders delete in detail header", () => {
    const withoutHandler = renderToStaticMarkup(
      createElement(WaitlistRegistrationRow, { registration }),
    );
    expect(withoutHandler).not.toContain("Delete");

    const detailHeader = renderToStaticMarkup(
      createElement(WaitlistDetailPageHeader, {
        registration: {
          ...registration,
          source: "WAITLIST_PAGE",
          promotionStartsAt: "2027-01-12T18:30:00.000Z",
          promotionEndsAt: "2027-04-12T18:30:00.000Z",
          promotionPolicyStatus: "CURRENT_POLICY",
          confirmationEmailDisplayState: "PENDING",
          confirmationEmailAutoRolloutEligible: false,
          confirmationEmailFailureClassification: null,
          confirmationEmailMaxAttempts: 5,
          confirmationEmailLastAttemptAt: null,
          confirmationEmailNextAttemptAt: null,
          confirmationEmailProviderMessageId: null,
          confirmationEmailErrorCode: null,
          confirmationEmailErrorMessage: null,
          confirmationEmailFirstSubmittedAt: null,
          confirmationEmailPayloadFingerprint: null,
          confirmationEmailDeliveryStatus: "UNKNOWN",
          confirmationEmailLastDeliveryEventAt: null,
          confirmationEmailDeliveredAt: null,
          confirmationEmailCanRetry: false,
          confirmationEmailRetryBlockedReason: null,
          confirmationEmailCanRecover: false,
          confirmationEmailRecoveryBlockedReason: null,
          reconciliationEvents: [],
          confirmationDeliveryEvents: [],
        },
        onDelete: () => undefined,
      }),
    );
    expect(detailHeader).toContain("Delete");
    expect(detailHeader).toContain("Delete waitlist registration for Jane Doe");
  });

  it("hides deletion for in-flight, reconciliation-required, and action-required rows", () => {
    for (const displayState of [
      "SENDING",
      "RECONCILIATION_REQUIRED",
      "ACTION_REQUIRED",
    ] as const) {
      const row = {
        ...registration,
        confirmationEmailStatus:
          displayState === "SENDING" ? ("SENDING" as const) : ("FAILED" as const),
        confirmationEmailDisplayState: displayState,
        confirmationEmailCanRetry: false,
        confirmationEmailFirstSubmittedAt: null,
        confirmationEmailPayloadFingerprint: null,
        confirmationEmailDeliveryStatus: "UNKNOWN" as const,
        confirmationEmailLastDeliveryEventAt: null,
        confirmationEmailDeliveredAt: null,
        confirmationEmailRetryBlockedReason: "reconciliation_required",
        confirmationEmailCanRecover: false,
        confirmationEmailRecoveryBlockedReason: "use_retry_or_reconciliation",
        reconciliationEvents: [],
        confirmationDeliveryEvents: [],
        confirmationEmailFailureClassification: "AMBIGUOUS" as const,
        confirmationEmailMaxAttempts: 5,
        confirmationEmailLastAttemptAt: null,
        confirmationEmailNextAttemptAt: null,
        confirmationEmailProviderMessageId: null,
        confirmationEmailErrorCode: "EMAIL_DELIVERY_TIMEOUT_AMBIGUOUS",
        confirmationEmailErrorMessage: "Timeout",
        source: "WAITLIST_PAGE",
        promotionStartsAt: "2027-01-12T18:30:00.000Z",
        promotionEndsAt: "2027-07-12T18:30:00.000Z",
        promotionPolicyStatus: "CURRENT_POLICY" as const,
      };
      const listHtml = renderToStaticMarkup(
        createElement(WaitlistRegistrationList, {
          registrations: [row],
          page: 1,
          pageSize: WAITLIST_PAGE_SIZE,
          total: 1,
          onPageChange: () => undefined,
          onDeleteRegistration: () => undefined,
        }),
      );
      expect(listHtml).not.toContain("Delete waitlist registration for Jane Doe");
      const headerHtml = renderToStaticMarkup(
        createElement(WaitlistDetailPageHeader, {
          registration: row as unknown as WaitlistRegistrationDetail,
          onDelete: () => undefined,
        }),
      );
      expect(headerHtml).not.toContain("Delete waitlist registration for Jane Doe");
    }
  });

  it("hides only the top bar global search when hideGlobalSearch is enabled", () => {
    const hidden = renderToStaticMarkup(
      createElement(AdminTopBar, { hideGlobalSearch: true }),
    );
    const visible = renderToStaticMarkup(createElement(AdminTopBar, {}));
    expect(hidden).not.toContain("Search deliveries");
    expect(visible).toContain("Search deliveries");
  });

  it("removes the list-page Refresh action while keeping Campaigns navigation", () => {
    const html = renderToStaticMarkup(createElement(WaitlistPageHeader));
    expect(html).not.toContain("Refresh");
    expect(html).toContain("Campaigns");
  });

  it("renders a destructive delete confirmation modal with identity, warning, and error state", () => {
    const open = renderToStaticMarkup(
      createElement(DeleteWaitlistRegistrationModal, {
        open: true,
        registration: { name: "Jane Doe", email: "jane@example.com" },
        onClose: () => undefined,
        onConfirm: () => undefined,
        busy: false,
        error: "This waitlist registration is linked to a launch campaign.",
      }),
    );
    expect(open).toContain("Delete waitlist registration?");
    expect(open).toContain("Jane Doe");
    expect(open).toContain("jane@example.com");
    expect(open).toContain("cannot be undone");
    expect(open).toContain("launch campaign");
    expect(open).toContain("Cancel");
    expect(open).toContain("Delete registration");
    expect(open).toContain('role="alert"');

    const closing = renderToStaticMarkup(
      createElement(DeleteWaitlistRegistrationModal, {
        open: false,
        registration: { name: "Jane Doe", email: "jane@example.com" },
        onClose: () => undefined,
        onConfirm: () => undefined,
        busy: false,
        error: null,
      }),
    );
    expect(closing).toBe("");
  });
});
