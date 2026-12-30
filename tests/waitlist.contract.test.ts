import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { navGroups } from "../src/components/navConfig.ts";
import { WAITLIST_ADMIN_COPY } from "../src/waitlist/waitlistCopy.ts";

const worktreeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readSource(relativePath: string): string {
  return readFileSync(path.join(worktreeRoot, relativePath), "utf8");
}

function collectSourceFiles(dirRelative: string): string[] {
  const absolute = path.join(worktreeRoot, dirRelative);
  const entries = readdirSync(absolute);
  const files: string[] = [];
  for (const entry of entries) {
    const entryRelative = path.join(dirRelative, entry);
    const entryAbsolute = path.join(worktreeRoot, entryRelative);
    if (statSync(entryAbsolute).isDirectory()) {
      files.push(...collectSourceFiles(entryRelative));
    } else if (/\.(ts|tsx)$/.test(entry)) {
      files.push(entryRelative);
    }
  }
  return files;
}

describe("admin-panel waitlist navigation and routes", () => {
  it("includes a Waitlist navigation link under Operations", () => {
    const operations = navGroups.find((group) => group.label === "Operations");
    expect(operations).toBeDefined();
    const waitlist = operations!.items.find((item) => item.label === "Waitlist");
    expect(waitlist?.href).toBe("/waitlist");
  });

  it("provides the four approved waitlist app routes", () => {
    expect(readSource("src/app/(admin)/waitlist/page.tsx")).toContain("@/waitlist");
    expect(readSource("src/app/(admin)/waitlist/[registrationId]/page.tsx")).toContain(
      "@/waitlist/detail",
    );
    expect(readSource("src/app/(admin)/waitlist/campaigns/page.tsx")).toContain(
      "@/waitlist/campaigns",
    );
    expect(
      readSource("src/app/(admin)/waitlist/campaigns/[campaignId]/page.tsx"),
    ).toContain("@/waitlist/campaigns/detail");
  });
});

describe("admin-panel waitlist audience explanation and privacy", () => {
  it("explains the backend audience rules without calculating them", () => {
    const audienceNotice = readSource(
      "src/waitlist/campaigns/components/CampaignAudienceNotice.tsx",
    );
    const startModal = readSource(
      "src/waitlist/campaigns/components/CampaignActionConfirmModal.tsx",
    );
    for (const source of [audienceNotice, startModal]) {
      expect(source).toContain("REGISTERED");
      expect(source).toContain("ELIGIBLE");
      expect(source).toContain("registeredAt &lt;= {copy.cutoffDateTimeIst}");
      expect(source).not.toContain("2027-01-12T18:29:59.000Z");
    }
    expect(startModal).toContain("status=REGISTERED");
    expect(startModal).toContain("eligibilityStatus=ELIGIBLE");
    expect(startModal).toContain("No background worker");
    expect(startModal).toContain("immediately");
    expect(startModal).toContain("already started");
    expect(audienceNotice).toContain("WAITLIST_ADMIN_COPY");
    expect(startModal).toContain("WAITLIST_ADMIN_COPY");
    expect(audienceNotice).toContain("launch gate");
    expect(startModal).toContain("launch gate");
  });

  it("keeps admin launch policy display copy explicit and IST-labeled", () => {
    expect(WAITLIST_ADMIN_COPY.launchDate).toBe("January 13, 2027");
    expect(WAITLIST_ADMIN_COPY.launchDateTimeIst).toBe(
      "January 13, 2027, 00:00:00 IST",
    );
    expect(WAITLIST_ADMIN_COPY.promotionPeriodIst).toBe(
      "January 13, 2027 through April 12, 2027 inclusive IST",
    );
    expect(WAITLIST_ADMIN_COPY.cutoffDateTimeIst).toBe(
      "January 12, 2027, 23:59:59 IST",
    );
    expect(WAITLIST_ADMIN_COPY.promotionFeePercent).toBe(5);
    expect(WAITLIST_ADMIN_COPY.regularPlatformFeeDefaultPercent).toBe(10);
    expect(WAITLIST_ADMIN_COPY.gstPercent).toBe(18);
    expect(WAITLIST_ADMIN_COPY.regularFeeDescription).toContain("default 10%");
    expect(WAITLIST_ADMIN_COPY.gstDescription).toBe(
      "18% GST on the provider quote plus platform fee",
    );
  });

  it("does not expose claim tokens or unsafe worker internals (safe provider message IDs are allowed)", () => {
    const files = [
      ...collectSourceFiles("src/waitlist"),
      "src/data/waitlistTypes.ts",
      "src/lib/bff/waitlist.ts",
      "src/lib/bff/waitlistHandlers.ts",
    ];
    const forbidden = ["claimToken", "lockedUntil"];
    for (const file of files) {
      const source = readSource(file);
      for (const token of forbidden) {
        expect(source, `${file} should not contain ${token}`).not.toContain(token);
      }
      expect(source, `${file} should not mention worker internals`).not.toMatch(
        /worker claim|claimed by worker|claim token/i,
      );
    }
  });

  it("only sends same-origin BFF paths from browser waitlist API", () => {
    const apiSource = readSource("src/waitlist/api.ts");
    expect(apiSource).toContain("/api/waitlist");
    expect(apiSource).not.toContain("/api/v1/");
    expect(apiSource).not.toContain("BACKEND_API_URL");
    expect(apiSource).not.toContain("Authorization");
  });
});
