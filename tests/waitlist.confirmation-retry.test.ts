import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const worktreeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readSource(relativePath: string): string {
  return readFileSync(path.join(worktreeRoot, relativePath), "utf8");
}

describe("admin-panel confirmation retry UI contract", () => {
  it("requires explicit confirmation and limits retry messaging to FAILED jobs", () => {
    const modal = readSource("src/waitlist/components/RetryConfirmationEmailModal.tsx");
    expect(modal).toContain("Retry confirmation email?");
    expect(modal).toContain("FAILED");
    expect(modal).toContain("SENT");
    expect(modal).toContain("never be");
    expect(modal).toContain("resent");
    expect(modal).toContain("PENDING");
    expect(modal).toContain("SENDING");
    expect(modal).toContain("Attempts");
    expect(modal).toContain("onConfirm");
    expect(modal).not.toContain("claimToken");
    expect(modal).not.toContain("providerMessageId");
  });

  it("shows the retry action only through the FAILED status gate and refreshes detail", () => {
    const card = readSource(
      "src/waitlist/components/WaitlistRegistrationDetailCard.tsx",
    );
    expect(card).toContain("confirmationEmailCanRetry");
    expect(card).toContain("confirmationEmailDeliveryStatus");
    expect(card).toContain("Retry confirmation email");

    const detail = readSource("src/waitlist/detail/index.tsx");
    expect(detail).toContain("retryFailedWaitlistConfirmationEmail");
    expect(detail).toContain("await refresh()");
    expect(detail).toContain("RetryConfirmationEmailModal");
    expect(detail).toContain("result.status === 409");
    const noticeBuildIndex = detail.indexOf(
      "buildWaitlistConfirmationEmailRetryNotice(result.data)",
    );
    expect(noticeBuildIndex).toBeGreaterThan(-1);
    expect(detail).toContain("actionNotice.variant");
    expect(detail.indexOf("await refresh()", noticeBuildIndex)).toBeGreaterThan(
      noticeBuildIndex,
    );

    const status = readSource("src/waitlist/waitlistStatus.ts");
    expect(status).toContain('state === "FAILED"');
    expect(status).toContain("isWaitlistEmailDeliveryStatus");
    expect(status).toContain("RECONCILIATION_REQUIRED");
  });
});
