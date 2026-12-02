/**
 * Values the CSV doesn't carry: category icons, featured products and
 * PLACEHOLDER prices (the client hasn't sent prices yet).
 * Every placeholder price must be replaced with the client's price –
 * see docs/PROGRESS.md → "To confirm with the client".
 */

/** lucide icon names (kebab-case), mapped to components in the UI. */
export const CATEGORY_ICONS: Record<string, string> = {
  "dal-pulses": "bean",
  rice: "cooking-pot",
  "flour-rava": "wheat",
  "poha-mamra": "popcorn",
  "edible-oil": "droplets",
  "jaggery-pooja": "flower-2",
  "cattle-feed": "tractor",
};

export const FEATURED_SLUGS = new Set([
  "toor-dal",
  "rice",
  "wheat-flour-atta",
  "groundnut-oil",
  "jaggery",
  "shriji-makai-bhardo-crushed-maize",
]);

/** PLACEHOLDER prices in ₹, keyed by product slug, aligned with the CSV variants. */
export const PLACEHOLDER_PRICES: Record<string, number[]> = {
  "moong-whole-green-gram": [75, 145],
  "moong-fada-split-green-gram": [75, 145],
  "chana-dal": [50, 95],
  "toor-dal": [85, 165, 800],
  rice: [60, 290, 1400],
  "wheat-flour-atta": [42, 205, 400],
  "besan-gram-flour": [55, 105],
  "sooji-semolina": [28, 52],
  poha: [35, 65],
  "poha-kani-broken-poha": [25, 45],
  "mamra-puffed-rice": [20, 38, 72],
  "tirupati-oil": [150, 730, 2350],
  "groundnut-oil": [185, 900, 2800],
  "sunflower-oil": [145, 700, 2050],
  "cold-pressed-groundnut-oil": [260, 1250, 3700],
  jaggery: [30, 58, 280],
  "coconut-shreefal": [35],
  "shriji-makai-bhardo-crushed-maize": [1250],
  "gopal-makai-khol-maize-cake": [1100],
  "pashupati-kapas-khol-cottonseed-cake": [1500],
};
