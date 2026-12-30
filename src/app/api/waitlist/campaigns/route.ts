import {
  handleWaitlistCampaignCreatePost,
  handleWaitlistCampaignsListGet,
} from "@/lib/bff/waitlistHandlers";

export async function GET(request: Request) {
  return handleWaitlistCampaignsListGet(request);
}

export async function POST(request: Request) {
  return handleWaitlistCampaignCreatePost(request);
}
