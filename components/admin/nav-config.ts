import {
  BellRingIcon,
  LayoutDashboardIcon,
  LayoutGridIcon,
  type LucideIcon,
  MessageSquareTextIcon,
  PackageIcon,
  SettingsIcon,
  TagIcon,
  ZapIcon,
} from "lucide-react";

export type AdminNavKey =
  | "dashboard"
  | "quickUpdate"
  | "products"
  | "categories"
  | "enquiries"
  | "offers"
  | "reminders"
  | "settings";

export type AdminNavItem = {
  key: AdminNavKey;
  href: string;
  icon: LucideIcon;
  ownerOnly?: boolean;
};

/** Shared by server pages (More) and the client sidebar – keep this file non-"use client". */
export const ADMIN_NAV: AdminNavItem[] = [
  { key: "dashboard", href: "/admin", icon: LayoutDashboardIcon },
  { key: "quickUpdate", href: "/admin/quick-update", icon: ZapIcon },
  { key: "products", href: "/admin/products", icon: PackageIcon },
  { key: "categories", href: "/admin/categories", icon: LayoutGridIcon },
  { key: "enquiries", href: "/admin/enquiries", icon: MessageSquareTextIcon },
  { key: "offers", href: "/admin/offers", icon: TagIcon },
  {
    key: "reminders",
    href: "/admin/reminders",
    icon: BellRingIcon,
    ownerOnly: true,
  },
  {
    key: "settings",
    href: "/admin/settings",
    icon: SettingsIcon,
    ownerOnly: true,
  },
];
