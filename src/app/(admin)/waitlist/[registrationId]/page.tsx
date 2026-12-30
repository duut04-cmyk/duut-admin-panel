import RegistrationDetailPage from "@/waitlist/detail";

type WaitlistRegistrationPageProps = {
  params: Promise<{ registrationId: string }>;
};

export default async function Page({ params }: WaitlistRegistrationPageProps) {
  const { registrationId } = await params;
  return <RegistrationDetailPage registrationId={registrationId} />;
}
