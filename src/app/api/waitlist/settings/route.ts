import {
  handleWaitlistOperationalSettingsGet,
  handleWaitlistOperationalSettingsPatch,
} from "@/lib/bff/waitlistHandlers";

export async function GET() {
  return handleWaitlistOperationalSettingsGet();
}

export async function PATCH(request: Request) {
  return handleWaitlistOperationalSettingsPatch(request);
}
