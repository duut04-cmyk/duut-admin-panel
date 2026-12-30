import type { ReactNode } from "react";
import {
  CustomersNavIcon,
  DeliveriesNavIcon,
  IntegrationsNavIcon,
  OverviewNavIcon,
  ProvidersNavIcon,
  PaymentsNavIcon,
  ReportsNavIcon,
  SettingsNavIcon,
  WaitlistNavIcon,
} from "./icons/navIcons";
import { WAITLIST_PATH } from "@/waitlist/paths";

export type NavItem = {
  label: string;
  href: string;
  icon: (props: { className?: string }) => ReactNode;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const navGroups: NavGroup[] = [
  {
    label: "Operations",
    items: [
      { label: "Overview", href: "/overview", icon: OverviewNavIcon },
      { label: "Deliveries", href: "/deliveries", icon: DeliveriesNavIcon },
      { label: "Providers", href: "/providers", icon: ProvidersNavIcon },
      { label: "Customers", href: "/customers", icon: CustomersNavIcon },
      { label: "Waitlist", href: WAITLIST_PATH, icon: WaitlistNavIcon },
      { label: "Payments", href: "/payments", icon: PaymentsNavIcon },
      {
        label: "Provider cost",
        href: "/provider-cost-review",
        icon: PaymentsNavIcon,
      },
      { label: "Reports", href: "/reports", icon: ReportsNavIcon },
    ],
  },
  {
    label: "Settings",
    items: [
      {
        label: "Integrations",
        href: "/integrations",
        icon: IntegrationsNavIcon,
      },
      { label: "Settings", href: "/settings", icon: SettingsNavIcon },
    ],
  },
];
