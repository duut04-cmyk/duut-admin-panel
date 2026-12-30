import type {
  WaitlistCampaignStatus,
  WaitlistConfirmationEmailDisplayState,
  WaitlistEligibilityStatus,
  WaitlistEmailDeliveryStatus,
  WaitlistRegistrationStatus,
} from "@/data/waitlistTypes";
import AdminStatus from "@/ui/AdminStatus";
import {
  campaignStatusLabel,
  campaignStatusVariant,
  confirmationEmailDisplayStateLabel,
  confirmationEmailDisplayStateVariant,
  eligibilityStatusLabel,
  eligibilityStatusVariant,
  recipientStatusLabel,
  recipientStatusVariant,
  registrationStatusLabel,
  registrationStatusVariant,
} from "../waitlistStatus";

export function RegistrationStatusBadge({
  status,
}: {
  status: WaitlistRegistrationStatus;
}) {
  return (
    <AdminStatus
      variant={registrationStatusVariant(status)}
      label={registrationStatusLabel(status)}
    />
  );
}

export function EligibilityStatusBadge({
  status,
}: {
  status: WaitlistEligibilityStatus;
}) {
  return (
    <AdminStatus
      variant={eligibilityStatusVariant(status)}
      label={eligibilityStatusLabel(status)}
    />
  );
}

export function ConfirmationEmailStatusBadge({
  state,
}: {
  state: WaitlistConfirmationEmailDisplayState;
}) {
  return (
    <AdminStatus
      variant={confirmationEmailDisplayStateVariant(state)}
      label={confirmationEmailDisplayStateLabel(state)}
    />
  );
}

export function CampaignStatusBadge({ status }: { status: WaitlistCampaignStatus }) {
  return (
    <AdminStatus
      variant={campaignStatusVariant(status)}
      label={campaignStatusLabel(status)}
    />
  );
}

export function RecipientStatusBadge({
  status,
}: {
  status: WaitlistEmailDeliveryStatus;
}) {
  return (
    <AdminStatus
      variant={recipientStatusVariant(status)}
      label={recipientStatusLabel(status)}
    />
  );
}
