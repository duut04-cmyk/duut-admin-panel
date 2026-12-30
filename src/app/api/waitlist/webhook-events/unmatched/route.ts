import { handleWaitlistUnmatchedWebhookEventsGet } from "@/lib/bff/waitlistHandlers";

export async function GET(request: Request) {
  return handleWaitlistUnmatchedWebhookEventsGet(request);
}
