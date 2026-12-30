import { handleDeliveryAdminCancelPost } from "@/lib/bff/providerCostReviewHandlers";

type RouteContext = { params: Promise<{ deliveryId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { deliveryId } = await context.params;
  const body = await request.json();
  return handleDeliveryAdminCancelPost(deliveryId, body);
}
