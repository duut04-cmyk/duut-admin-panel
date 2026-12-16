import { handleIntegrationsStatusGet } from "@/lib/bff/integrationHandlers";

export async function GET() {
  return handleIntegrationsStatusGet();
}
