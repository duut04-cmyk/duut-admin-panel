import type {
  ProviderCostReviewDetail,
  ProviderCostReviewFilter,
  ProviderCostReviewQueueResponse,
} from "@/data/providerCostReviewTypes";
import { adminApiFetch } from "@/lib/adminApiFetch";

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

function parseError(error: unknown): string {
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && "message" in error) {
    return String((error as { message?: unknown }).message ?? "Request failed.");
  }
  return "Request failed.";
}

async function parseJson<T>(response: Response): Promise<ApiResponse<T>> {
  const data = (await response.json()) as ApiResponse<T> & {
    error?: string | { message?: string };
  };
  if (!response.ok || !data.success) {
    return { success: false, error: parseError(data.error) };
  }
  return { success: true, data: data.data };
}

export async function fetchProviderCostReviewQueue(input: {
  filter: ProviderCostReviewFilter;
  page: number;
  limit: number;
}): Promise<ApiResponse<ProviderCostReviewQueueResponse>> {
  const params = new URLSearchParams({
    filter: input.filter,
    page: String(input.page),
    limit: String(input.limit),
  });
  const response = await adminApiFetch(`/api/provider-cost/review-queue?${params}`, {
    cache: "no-store",
  });
  return parseJson(response);
}

export async function fetchProviderCostReviewDetail(
  bookingId: string,
): Promise<ApiResponse<ProviderCostReviewDetail>> {
  const response = await adminApiFetch(
    `/api/provider-cost/${encodeURIComponent(bookingId)}/detail`,
    { cache: "no-store" },
  );
  return parseJson(response);
}

export async function postReconcileStatement(input: {
  bookingId: string;
  reason: string;
}): Promise<ApiResponse<unknown>> {
  const response = await adminApiFetch(
    `/api/provider-cost/${encodeURIComponent(input.bookingId)}/reconcile-statement`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: input.reason }),
    },
  );
  return parseJson(response);
}

export async function postResolveHold(input: {
  bookingId: string;
  reason: string;
}): Promise<ApiResponse<unknown>> {
  const response = await adminApiFetch(
    `/api/provider-cost/${encodeURIComponent(input.bookingId)}/resolve-hold`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: input.reason, absorbException: true }),
    },
  );
  return parseJson(response);
}

export async function postAdminCancel(input: {
  deliveryId: string;
  reasonCode: string;
  reasonMessage: string;
}): Promise<ApiResponse<unknown>> {
  const response = await adminApiFetch(
    `/api/deliveries/${encodeURIComponent(input.deliveryId)}/cancel`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reasonCode: input.reasonCode,
        reasonMessage: input.reasonMessage,
      }),
    },
  );
  return parseJson(response);
}
