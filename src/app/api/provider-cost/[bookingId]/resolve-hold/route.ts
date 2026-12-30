import { handleProviderCostResolveHoldPost } from "@/lib/bff/providerCostReviewHandlers";

type RouteContext = { params: Promise<{ bookingId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { bookingId } = await context.params;
  const body = await request.json();
  return handleProviderCostResolveHoldPost(bookingId, body);
}
