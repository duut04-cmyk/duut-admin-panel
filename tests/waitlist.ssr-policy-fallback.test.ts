import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  getStaticWaitlistPolicySnapshot,
  loadWaitlistPolicySnapshot,
} from "../src/waitlist/waitlistPolicy.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function read(relativePath: string): string {
  return readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin-panel static policy fallback labeling", () => {
  it("marks policy fallback explicitly and never claims fallback data came from the backend", async () => {
    const result = await loadWaitlistPolicySnapshot(async () => ({
      success: false,
      error: "Service unavailable",
      status: 503,
    }));
    expect(result.source).toBe("fallback");
    expect(result.policy).toEqual(getStaticWaitlistPolicySnapshot());
    const source = read("src/waitlist/waitlistPolicy.ts");
    expect(source).toContain('source: "backend"');
    expect(source).toContain('source: "fallback"');
    expect(source).toContain("getStaticWaitlistPolicySnapshot");
  });

  it("keeps admin guidance components on deterministic local copy without live policy fetches", () => {
    const files = [
      "src/waitlist/campaigns/components/CampaignAudienceNotice.tsx",
      "src/waitlist/campaigns/components/CampaignActionConfirmModal.tsx",
      "src/waitlist/campaigns/components/CreateCampaignModal.tsx",
      "src/waitlist/components/WaitlistRegistrationDetailCard.tsx",
    ];
    for (const file of files) {
      const source = read(file);
      expect(source).not.toContain("/api/waitlist/policy");
      expect(source).not.toContain("fetchWaitlistPolicy");
      expect(source).not.toContain("loadWaitlistPolicySnapshot");
    }
  });
});
