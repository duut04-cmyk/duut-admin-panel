import { handleProviderCostReviewQueueGet } from "@/lib/bff/providerCostReviewHandlers";

export async function GET(request: Request) {
  return handleProviderCostReviewQueueGet(request);
}
