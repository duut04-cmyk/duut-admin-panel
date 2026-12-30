import { handleAdminMeGet } from "@/lib/bff/adminSessionHandlers";

export async function GET() {
  return handleAdminMeGet();
}
