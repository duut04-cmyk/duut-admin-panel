import { handleSettingsGet } from "@/lib/bff/settingsHandlers";

export async function GET() {
  return handleSettingsGet();
}
