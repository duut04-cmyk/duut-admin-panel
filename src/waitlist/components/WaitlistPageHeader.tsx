import Link from "next/link";
import { ADMIN_SHELL_CONTENT_PADDING } from "@/components/layout";
import { WAITLIST_CAMPAIGNS_PATH } from "../paths";

export default function WaitlistPageHeader() {
  return (
    <header
      className={`bg-background pb-4 pt-4 lg:pb-5 lg:pt-5 ${ADMIN_SHELL_CONTENT_PADDING}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[0.625rem] font-bold uppercase tracking-[0.14em] text-accent">
            Growth
          </p>
          <h1 className="mt-1 text-[1.75rem] font-bold leading-tight tracking-tight text-foreground md:text-heading-md">
            Waitlist
          </h1>
          <p className="mt-1.5 max-w-2xl text-small leading-snug text-muted-foreground">
            Manage waitlist registrations and confirmation emails.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link
            href={WAITLIST_CAMPAIGNS_PATH}
            className="inline-flex h-11 items-center justify-center rounded-control bg-accent px-5 text-small font-medium text-accent-foreground transition-colors hover:bg-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Campaigns
          </Link>
        </div>
      </div>
    </header>
  );
}
