import type { DeliveryHistoryDetail } from "@/data/deliveryApiTypes";
import AdminSectionHeader from "@/ui/AdminSectionHeader";
import DeliveryDetailCard from "./DeliveryDetailCard";
import { ProviderBookingStatusPill } from "./DeliveryStatusPill";
import { formatTimestamp } from "./utils";

type DeliveryBookingProps = {
  booking: NonNullable<DeliveryHistoryDetail["booking"]>;
  orchestration?: DeliveryHistoryDetail["orchestration"];
};

function shortId(value: string): string {
  if (value.length <= 16) return value;
  return `${value.slice(0, 8)}…${value.slice(-4)}`;
}

function money(value: number | null | undefined, currency = "INR"): string {
  if (value == null) return "—";
  return `${currency} ${value.toFixed(2)}`;
}

export default function DeliveryBooking({
  booking,
  orchestration,
}: DeliveryBookingProps) {
  const isFailed = booking.status === "FAILED";
  const isHold = booking.status === "HOLD" || booking.absorptionDecision === "HOLD";
  const isPendingCost =
    booking.status === "PENDING_COST" ||
    booking.absorptionDecision === "PENDING_CHARGE";
  const selected = orchestration?.selectedOption;

  return (
    <section aria-labelledby="delivery-booking-heading">
      <AdminSectionHeader title="Booking" />

      <DeliveryDetailCard
        className={`mt-3 space-y-2.5 p-4 text-small ${
          isFailed || isHold
            ? "ring-1 ring-red-200"
            : isPendingCost
              ? "ring-1 ring-amber-200"
              : ""
        }`}
      >
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Provider</span>
          <span className="text-right font-medium">
            {booking.providerCode}
            {booking.serviceCode ? ` · ${booking.serviceCode}` : ""}
          </span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">Status</span>
          <ProviderBookingStatusPill status={booking.status} />
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Customer payable</span>
          <span className="tabular-nums font-medium">
            {money(
              booking.customerPayableAmount ?? booking.quote.amount,
              booking.quote.currency,
            )}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Provider quote</span>
          <span className="tabular-nums font-medium">
            {money(booking.quotedAmount)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Provider freight</span>
          <span className="tabular-nums font-medium">
            {money(booking.bookedAmount)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Variance</span>
          <span className="tabular-nums font-medium">
            {money(booking.providerCostVariance)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Absorbed</span>
          <span className="tabular-nums font-medium">
            {money(booking.absorbedAmount)}
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Absorption</span>
          <span className="font-medium">{booking.absorptionDecision ?? "—"}</span>
        </div>
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-muted-foreground">Cost source</span>
          <span className="font-medium">{booking.providerCostSource ?? "—"}</span>
        </div>
        {booking.providerCostVerifiedAt ? (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">Cost verified</span>
            <span className="font-medium">
              {formatTimestamp(booking.providerCostVerifiedAt)}
            </span>
          </div>
        ) : null}
        {booking.holdReason ? (
          <p className="border-t border-border/60 pt-2.5 text-caption text-red-700">
            Hold: {booking.holdReason}
          </p>
        ) : null}
        {booking.bookedAt ? (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">Booked</span>
            <span className="font-medium">{formatTimestamp(booking.bookedAt)}</span>
          </div>
        ) : null}
        {booking.providerOrderId ? (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">Order</span>
            <span
              className="font-mono text-caption font-medium"
              title={booking.providerOrderId}
            >
              {shortId(booking.providerOrderId)}
            </span>
          </div>
        ) : null}
        {booking.awbCode ? (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">AWB</span>
            <span className="font-mono text-caption font-medium">
              {booking.awbCode}
            </span>
          </div>
        ) : null}
        {booking.assignedCourierName ? (
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-muted-foreground">Assigned courier</span>
            <span className="font-medium">{booking.assignedCourierName}</span>
          </div>
        ) : null}
        {selected?.selectionReason ? (
          <p className="border-t border-border/60 pt-2.5 text-caption text-muted-foreground">
            Selected: {selected.selectionReason}
          </p>
        ) : null}
      </DeliveryDetailCard>
    </section>
  );
}
