import { handleWaitlistStatsGet } from "@/lib/bff/waitlistHandlers";

export async function GET() {
  return handleWaitlistStatsGet();
}
