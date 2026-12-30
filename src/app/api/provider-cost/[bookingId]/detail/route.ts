import { handleProviderCostReviewDetailGet } from "@/lib/bff/providerCostReviewHandlers";

type RouteContext = { params: Promise<{ bookingId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  const { bookingId } = await context.params;
  return handleProviderCostReviewDetailGet(bookingId);
}
