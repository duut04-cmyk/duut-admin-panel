import { handleWaitlistWorkerReadinessGet } from "@/lib/bff/waitlistHandlers";

export async function GET() {
  return handleWaitlistWorkerReadinessGet();
}
