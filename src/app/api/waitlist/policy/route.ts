import { handleWaitlistPolicyGet } from "@/lib/bff/waitlistHandlers";

export async function GET() {
  return handleWaitlistPolicyGet();
}
