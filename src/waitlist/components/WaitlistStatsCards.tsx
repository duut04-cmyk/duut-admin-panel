import type { WaitlistStats } from "@/data/waitlistTypes";
import AdminSkeleton from "@/ui/AdminSkeleton";

export function WaitlistStatsSkeleton() {
  return (
    <div className="grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div
          key={index}
          className="rounded-xl border border-border bg-white px-4 py-3.5 shadow-sm"
        >
          <AdminSkeleton variant="text" className="h-3 w-24" />
          <AdminSkeleton variant="metric" className="mt-2 h-7 w-16" />
        </div>
      ))}
    </div>
  );
}

export default function WaitlistStatsCards({ stats }: { stats: WaitlistStats }) {
  const cards = [
    { label: "Total registrations", value: stats.totalRegistrations },
    { label: "Confirmation pending", value: stats.confirmationEmailPending },
    { label: "Confirmation sent", value: stats.confirmationEmailSent },
    { label: "Confirmation failed", value: stats.confirmationEmailFailed },
  ];

  return (
    <section aria-labelledby="waitlist-stats-heading">
      <h2 id="waitlist-stats-heading" className="sr-only">
        Waitlist statistics
      </h2>
      <div className="grid min-w-0 grid-cols-2 gap-2.5 sm:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="min-w-0 rounded-xl border border-border bg-white px-4 py-3.5 shadow-sm"
          >
            <p className="truncate text-caption font-medium text-muted-foreground">
              {card.label}
            </p>
            <p className="mt-1 text-2xl font-bold leading-none tracking-tight text-foreground tabular-nums">
              {card.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
