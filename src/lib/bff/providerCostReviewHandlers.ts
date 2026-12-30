import { NextResponse } from "next/server";
import {
  proxyBackendJsonGet,
  proxyBackendJsonPost,
  type ProxyBackendJsonDeps,
} from "./proxyBackendJson";

const REVIEW_FILTERS = new Set([
  "all",
  "pending_cost",
  "on_hold",
  "cancel_processing",
  "cancelled",
  "reconciled",
]);

function buildReviewQueuePath(searchParams: URLSearchParams): string {
  const params = new URLSearchParams();
  const filter = searchParams.get("filter");
  if (filter && REVIEW_FILTERS.has(filter)) {
    params.set("filter", filter);
  }
  const page = searchParams.get("page");
  const limit = searchParams.get("limit");
  if (page) params.set("page", page);
  if (limit) params.set("limit", limit);
  const query = params.toString();
  return `/api/v1/admin/provider-cost/review-queue${query ? `?${query}` : ""}`;
}

export async function handleProviderCostReviewQueueGet(
  request: Request,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  const path = buildReviewQueuePath(new URL(request.url).searchParams);
  return proxyBackendJsonGet(path, "Failed to load provider cost review queue.", deps);
}

export async function handleProviderCostReviewDetailGet(
  bookingId: string,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonGet(
    `/api/v1/admin/provider-cost/${encodeURIComponent(bookingId)}/detail`,
    "Failed to load provider cost review detail.",
    deps,
  );
}

export async function handleProviderCostReconcilePost(
  bookingId: string,
  body: unknown,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonPost(
    `/api/v1/admin/provider-cost/${encodeURIComponent(bookingId)}/reconcile-statement`,
    body,
    "Failed to reconcile provider cost from statement.",
    deps,
  );
}

export async function handleProviderCostResolveHoldPost(
  bookingId: string,
  body: unknown,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonPost(
    `/api/v1/admin/provider-cost/${encodeURIComponent(bookingId)}/resolve-hold`,
    body,
    "Failed to resolve provider cost hold.",
    deps,
  );
}

export async function handleDeliveryAdminCancelPost(
  deliveryId: string,
  body: unknown,
  deps?: ProxyBackendJsonDeps,
): Promise<NextResponse> {
  return proxyBackendJsonPost(
    `/api/v1/admin/deliveries/${encodeURIComponent(deliveryId)}/cancel`,
    body,
    "Failed to cancel delivery.",
    deps,
  );
}
