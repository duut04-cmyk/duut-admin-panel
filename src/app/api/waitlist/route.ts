import { handleWaitlistRegistrationsListGet } from "@/lib/bff/waitlistHandlers";

export async function GET(request: Request) {
  return handleWaitlistRegistrationsListGet(request);
}
