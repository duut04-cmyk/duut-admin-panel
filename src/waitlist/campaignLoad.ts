import type { PaginatedWaitlistCampaigns } from "@/data/waitlistTypes";
import type { ApiResponse } from "./api";
import type { LoadResult } from "./waitlistLoad";

export async function loadWaitlistCampaignsPage(input: {
  page: number;
  limit: number;
  fetchCampaigns: (params: {
    page: number;
    limit: number;
  }) => Promise<ApiResponse<PaginatedWaitlistCampaigns>>;
}): Promise<LoadResult<PaginatedWaitlistCampaigns>> {
  const result = await input.fetchCampaigns({
    page: input.page,
    limit: input.limit,
  });
  if (!result.success || !result.data) {
    return {
      data: null,
      error: result.error ?? "Failed to load campaigns.",
      status: result.status,
    };
  }
  return { data: result.data, error: null, status: result.status };
}
