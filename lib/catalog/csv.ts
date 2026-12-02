/**
 * Parse the client's product list (docs/product_catalog.csv) into catalog rows.
 * Pure functions: used by scripts/generate-seed.ts and scripts/import-products.ts.
 *
 * CSV columns: sr_no, category_en, category_gu, product_name_en, product_name_gu,
 * brand, suggested_variants ("500 g | 1 kg"), unit_type, price_inr
 * (empty, one price, or "90 | 170" aligned with the variants), in_stock (Yes/No),
 * image_available, notes_to_confirm.
 */

export const UNITS = [
  "g",
  "kg",
  "ml",
  "l",
  "piece",
  "pack",
  "bag",
  "tin",
] as const;
export type Unit = (typeof UNITS)[number];

export type ParsedVariant = {
  label: string;
  quantity: number;
  unit: Unit;
  /** null when the CSV has no price for this variant. */
  price: number | null;
  sortOrder: number;
};

export type ParsedProduct = {
  srNo: number;
  slug: string;
  categorySlug: string;
  brand: string | null;
  nameEn: string;
  nameGu: string | null;
  inStock: boolean;
  variants: ParsedVariant[];
  notes: string | null;
};

export type ParsedCategory = {
  slug: string;
  nameEn: string;
  nameGu: string | null;
  sortOrder: number;
};

export type ParsedCatalog = {
  categories: ParsedCategory[];
  products: ParsedProduct[];
};

/** RFC 4180-ish CSV: quoted fields, escaped quotes (""), CRLF or LF. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");

  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const UNIT_ALIASES: Record<string, Unit> = {
  g: "g",
  gm: "g",
  gram: "g",
  grams: "g",
  kg: "kg",
  ml: "ml",
  l: "l",
  ltr: "l",
  litre: "l",
  liter: "l",
  piece: "piece",
  pieces: "piece",
  pc: "piece",
  pack: "pack",
  packet: "pack",
  bag: "bag",
  tin: "tin",
};

/**
 * Turn one variant label into quantity + unit.
 *  "500 g" → 500 g · "1 L" → 1 l · "1 piece" → 1 piece
 *  "15 kg tin" / "15 L tin" → 1 tin (size stays in the label)
 *  "Bag (size to confirm)" / "50 kg bag" → 1 bag
 */
export function parseVariantLabel(label: string): {
  quantity: number;
  unit: Unit;
} {
  const text = label.trim().toLowerCase();
  if (/\btin\b/.test(text)) return { quantity: 1, unit: "tin" };
  if (/\bbag\b/.test(text)) return { quantity: 1, unit: "bag" };

  const match = text.match(/^(\d+(?:\.\d+)?)\s*([a-z]+)$/);
  const unit = match ? UNIT_ALIASES[match[2]] : undefined;
  if (!match || !unit) {
    throw new Error(`Unrecognised variant "${label}"`);
  }
  return { quantity: Number(match[1]), unit };
}

function parsePrices(
  raw: string,
  count: number,
  context: string,
): (number | null)[] {
  const trimmed = raw.trim();
  if (!trimmed) return Array.from({ length: count }, () => null);
  const parts = trimmed.split("|").map((p) => p.trim().replace(/[₹,\s]/g, ""));
  if (parts.length !== count) {
    throw new Error(
      `${context}: ${parts.length} price(s) for ${count} variant(s) – use "90 | 170" to match the variants`,
    );
  }
  return parts.map((p) => {
    if (p === "") return null;
    const n = Number(p);
    if (!Number.isFinite(n) || n < 0)
      throw new Error(`${context}: bad price "${p}"`);
    return Math.round(n * 100) / 100;
  });
}

function nullIfBlank(value: string | undefined): string | null {
  const v = value?.trim();
  return v ? v : null;
}

/** "Loose" / "Unbranded" / blank mean no brand. */
function parseBrand(value: string | undefined): string | null {
  const v = nullIfBlank(value);
  return v && !/^(loose|unbranded)$/i.test(v) ? v : null;
}

const REQUIRED = [
  "category_en",
  "category_gu",
  "product_name_en",
  "product_name_gu",
  "brand",
  "suggested_variants",
  "price_inr",
  "in_stock",
] as const;

export function parseCatalogCsv(text: string): ParsedCatalog {
  const [header, ...rows] = parseCsv(text);
  if (!header) throw new Error("CSV is empty");
  const col = Object.fromEntries(header.map((h, i) => [h.trim(), i]));
  for (const name of REQUIRED) {
    if (!(name in col)) throw new Error(`CSV is missing the "${name}" column`);
  }
  const get = (r: string[], name: string) => r[col[name]]?.trim() ?? "";

  const categories = new Map<string, ParsedCategory>();
  const products: ParsedProduct[] = [];
  const slugs = new Set<string>();

  rows.forEach((r, index) => {
    const line = index + 2;
    const nameEn = get(r, "product_name_en");
    if (!nameEn) throw new Error(`Line ${line}: product_name_en is empty`);

    const categoryEn = get(r, "category_en");
    if (!categoryEn) throw new Error(`Line ${line}: category_en is empty`);
    const categorySlug = slugify(categoryEn);
    if (!categories.has(categorySlug)) {
      categories.set(categorySlug, {
        slug: categorySlug,
        nameEn: categoryEn,
        nameGu: nullIfBlank(get(r, "category_gu")),
        sortOrder: categories.size + 1,
      });
    }

    const slug = slugify(nameEn);
    if (slugs.has(slug))
      throw new Error(`Line ${line}: duplicate product "${nameEn}"`);
    slugs.add(slug);

    const labels = get(r, "suggested_variants")
      .split("|")
      .map((l) => l.trim())
      .filter(Boolean);
    if (labels.length === 0)
      throw new Error(`Line ${line}: no variants for "${nameEn}"`);
    const prices = parsePrices(
      get(r, "price_inr"),
      labels.length,
      `Line ${line}`,
    );

    products.push({
      srNo: Number(get(r, "sr_no")) || index + 1,
      slug,
      categorySlug,
      brand: parseBrand(get(r, "brand")),
      nameEn,
      nameGu: nullIfBlank(get(r, "product_name_gu")),
      inStock: !/^no$/i.test(get(r, "in_stock")),
      notes:
        "notes_to_confirm" in col
          ? nullIfBlank(get(r, "notes_to_confirm"))
          : null,
      variants: labels.map((label, i) => ({
        label,
        ...parseVariantLabel(label),
        price: prices[i],
        sortOrder: i + 1,
      })),
    });
  });

  return { categories: [...categories.values()], products };
}
