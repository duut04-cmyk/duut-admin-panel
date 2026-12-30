import type { WaitlistCampaignDetail } from "@/data/waitlistTypes";
import AdminMetricCard from "@/ui/AdminMetricCard";

export default function CampaignProgressCards({
  campaign,
}: {
  campaign: WaitlistCampaignDetail;
}) {
  const cards = [
    {
      label: "Total recipients",
      value: campaign.recipientCount,
      supportingText: "Snapshotted at campaign start",
    },
    {
      label: "Pending",
      value: campaign.pendingCount,
      supportingText: "Awaiting delivery",
    },
    {
      label: "Sending",
      value: campaign.sendingCount,
      supportingText: "Currently being delivered",
    },
    {
      label: "Sent",
      value: campaign.sentCount,
      supportingText: "Marked sent by backend",
    },
    {
      label: "Failed",
      value: campaign.failedCount,
      supportingText: "Terminal failures eligible for explicit retry",
    },
  ] as const;

  return (
    <section aria-labelledby="campaign-progress-heading" className="space-y-3">
      <h2 id="campaign-progress-heading" className="sr-only">
        Campaign delivery progress
      </h2>
      <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => (
          <AdminMetricCard
            key={card.label}
            label={card.label}
            value={card.value.toLocaleString()}
            supportingText={card.supportingText}
          />
        ))}
      </div>
    </section>
  );
}
