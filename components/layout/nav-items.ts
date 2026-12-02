import {
  HomeIcon,
  LayoutGridIcon,
  type LucideIcon,
  SearchIcon,
  ShoppingBasketIcon,
} from "lucide-react";

export type NavKey = "home" | "categories" | "search" | "myList";

export type NavItem = { key: NavKey; href: string; icon: LucideIcon };

/** In-app destinations shared by the top bar (desktop) and bottom nav (mobile). */
export const NAV_ITEMS: NavItem[] = [
  { key: "home", href: "/", icon: HomeIcon },
  { key: "categories", href: "/categories", icon: LayoutGridIcon },
  { key: "search", href: "/search", icon: SearchIcon },
  { key: "myList", href: "/list", icon: ShoppingBasketIcon },
];

export function isActivePath(pathname: string, href: string): boolean {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}
