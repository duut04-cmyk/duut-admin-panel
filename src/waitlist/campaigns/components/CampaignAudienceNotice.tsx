import AdminCallout from "@/ui/AdminCallout";
import { WAITLIST_ADMIN_COPY } from "../../waitlistCopy";

export default function CampaignAudienceNotice() {
  const copy = WAITLIST_ADMIN_COPY;
  return (
    <AdminCallout variant="accent" title="Campaign audience & delivery rules">
      <div className="space-y-2">
        <p>
          The backend enforces a launch gate and blocks campaign starts before{" "}
          <span className="font-semibold text-foreground">
            {copy.launchDateTimeIst}
          </span>{" "}
          and snapshots the campaign audience when the campaign starts at or after that
          launch instant. The audience rules are:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Registration status equals{" "}
            <span className="font-semibold text-foreground">REGISTERED</span>
          </li>
          <li>
            Eligibility status equals{" "}
            <span className="font-semibold text-foreground">ELIGIBLE</span>
          </li>
          <li>
            Registration timestamp satisfies{" "}
            <code className="rounded bg-background px-1 py-0.5 text-caption text-foreground">
              registeredAt &lt;= {copy.cutoffDateTimeIst}
            </code>{" "}
            ({copy.cutoffDateTimeIst}, inclusive)
          </li>
        </ul>
        <p>
          Waitlist policy: launch {copy.launchDate}; eligible waitlist customers receive
          a {copy.promotionFeePercent}% platform fee for {copy.promotionPeriodIst}.
          Otherwise the {copy.regularFeeDescription} applies. Taxes:{" "}
          {copy.gstDescription}.
        </p>
        <p>
          Unsubscribed and ineligible registrations are excluded. Not every waitlist
          registration is guaranteed to receive the announcement.
        </p>
        <p>
          Sending happens in the background and may take time. Failed recipients can be
          explicitly retried without resending emails already marked sent.
        </p>
      </div>
    </AdminCallout>
  );
}
