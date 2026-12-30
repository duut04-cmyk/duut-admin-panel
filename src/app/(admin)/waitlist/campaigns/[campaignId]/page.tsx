import CampaignDetailPage from "@/waitlist/campaigns/detail";

type WaitlistCampaignPageProps = {
  params: Promise<{ campaignId: string }>;
};

export default async function Page({ params }: WaitlistCampaignPageProps) {
  const { campaignId } = await params;
  return <CampaignDetailPage campaignId={campaignId} />;
}
