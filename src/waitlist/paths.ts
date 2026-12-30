export const WAITLIST_PATH = "/waitlist";
export const WAITLIST_CAMPAIGNS_PATH = "/waitlist/campaigns";

export function waitlistRegistrationPath(registrationId: string): string {
  return `${WAITLIST_PATH}/${encodeURIComponent(registrationId)}`;
}

export function waitlistCampaignPath(campaignId: string): string {
  return `${WAITLIST_CAMPAIGNS_PATH}/${encodeURIComponent(campaignId)}`;
}
