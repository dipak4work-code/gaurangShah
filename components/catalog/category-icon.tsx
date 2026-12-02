import {
  BeanIcon,
  CakeSliceIcon,
  CandyIcon,
  CoffeeIcon,
  CookieIcon,
  CookingPotIcon,
  DropletsIcon,
  EggIcon,
  Flower2Icon,
  type LucideIcon,
  LucideProps,
  MilkIcon,
  NutIcon,
  PackageIcon,
  PopcornIcon,
  SoupIcon,
  SparklesIcon,
  SproutIcon,
  TractorIcon,
  WheatIcon,
} from "lucide-react";

/**
 * Whitelisted category icons (categories.icon stores the kebab-case lucide
 * name). Importing a fixed set keeps the bundle small; unknown names fall back
 * to a package icon. Admin's icon picker (Milestone 4) offers exactly these.
 */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  bean: BeanIcon,
  "cake-slice": CakeSliceIcon,
  candy: CandyIcon,
  coffee: CoffeeIcon,
  cookie: CookieIcon,
  "cooking-pot": CookingPotIcon,
  droplets: DropletsIcon,
  egg: EggIcon,
  "flower-2": Flower2Icon,
  milk: MilkIcon,
  nut: NutIcon,
  package: PackageIcon,
  popcorn: PopcornIcon,
  soup: SoupIcon,
  sparkles: SparklesIcon,
  sprout: SproutIcon,
  tractor: TractorIcon,
  wheat: WheatIcon,
};

export function CategoryIcon({
  icon,
  ...props
}: { icon: string | null } & Omit<LucideProps, "name">) {
  const Icon = (icon && CATEGORY_ICONS[icon]) || PackageIcon;
  return <Icon aria-hidden {...props} />;
}
