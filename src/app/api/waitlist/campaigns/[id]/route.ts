import { handleWaitlistCampaignDetailGet } from "@/lib/bff/waitlistHandlers";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  return handleWaitlistCampaignDetailGet(id, request);
}
