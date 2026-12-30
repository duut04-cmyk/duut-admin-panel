import type { WaitlistPolicySnapshot } from "@/data/waitlistTypes";
import { fetchWaitlistPolicy, type ApiResponse } from "./api";
import { WAITLIST_ADMIN_COPY } from "./waitlistCopy";

export type WaitlistPolicyLoadResult = {
  policy: WaitlistPolicySnapshot;
  source: "backend" | "fallback";
};

export function getStaticWaitlistPolicySnapshot(): WaitlistPolicySnapshot {
  return {
    timeZone: WAITLIST_ADMIN_COPY.timeZone,
    launchAt: WAITLIST_ADMIN_COPY.launchAtUtc,
    registrationCutoffAt: WAITLIST_ADMIN_COPY.cutoffRuleUtc,
    promotionStartsAt: WAITLIST_ADMIN_COPY.promotionStartsAtUtc,
    promotionEndsAt: WAITLIST_ADMIN_COPY.promotionEndsAtUtc,
    promotionFeePercent: WAITLIST_ADMIN_COPY.promotionFeePercent,
    regularPlatformFeeDefaultPercent:
      WAITLIST_ADMIN_COPY.regularPlatformFeeDefaultPercent,
    gstPercent: WAITLIST_ADMIN_COPY.gstPercent,
    display: {
      launchDate: WAITLIST_ADMIN_COPY.launchDate,
      launchDateTimeIst: WAITLIST_ADMIN_COPY.launchDateTimeIst,
      cutoffDateTimeIst: WAITLIST_ADMIN_COPY.cutoffDateTimeIst,
      promotionPeriodIst: WAITLIST_ADMIN_COPY.promotionPeriodIst,
    },
  };
}

export async function loadWaitlistPolicySnapshot(
  fetcher: () => Promise<ApiResponse<WaitlistPolicySnapshot>> = fetchWaitlistPolicy,
): Promise<WaitlistPolicyLoadResult> {
  try {
    const result = await fetcher();
    if (result.success && result.data) {
      return { policy: result.data, source: "backend" };
    }
  } catch {
    // Fall through to the explicit server-rendered/static policy fallback.
  }
  return { policy: getStaticWaitlistPolicySnapshot(), source: "fallback" };
}
