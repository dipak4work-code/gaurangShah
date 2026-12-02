import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import {
  parseCatalogCsv,
  parseCsv,
  parseVariantLabel,
  slugify,
} from "@/lib/catalog/csv";

const HEADER =
  "sr_no,category_en,category_gu,product_name_en,product_name_gu,brand,suggested_variants,unit_type,price_inr,in_stock,image_available,notes_to_confirm";

describe("parseVariantLabel", () => {
  it.each([
    ["500 g", 500, "g"],
    ["1 kg", 1, "kg"],
    ["1 L", 1, "l"],
    ["1 piece", 1, "piece"],
    ["15 kg tin", 1, "tin"],
    ["15 L tin", 1, "tin"],
    ["Bag (size to confirm)", 1, "bag"],
    ["50 kg bag", 1, "bag"],
  ])("%s → %d %s", (label, quantity, unit) => {
    expect(parseVariantLabel(label)).toEqual({ quantity, unit });
  });

  it("rejects unknown units", () => {
    expect(() => parseVariantLabel("2 dozen")).toThrow(/Unrecognised/);
  });
});

describe("parseCsv", () => {
  it("handles quoted commas, escaped quotes and CRLF", () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3\r\n')).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });
});

describe("slugify", () => {
  it("drops ampersands and brackets", () => {
    expect(slugify("Dal & Pulses")).toBe("dal-pulses");
    expect(slugify("Wheat Flour (Atta)")).toBe("wheat-flour-atta");
  });
});

describe("parseCatalogCsv", () => {
  it("parses the client's real catalog", () => {
    const csv = readFileSync(
      resolve(__dirname, "../../docs/product_catalog.csv"),
      "utf8",
    );
    const { categories, products } = parseCatalogCsv(csv);

    expect(categories.map((c) => c.slug)).toEqual([
      "dal-pulses",
      "rice",
      "flour-rava",
      "poha-mamra",
      "edible-oil",
      "jaggery-pooja",
      "cattle-feed",
    ]);
    expect(products).toHaveLength(20);

    const toor = products.find((p) => p.slug === "toor-dal")!;
    expect(toor.nameGu).toBe("તુવેર દાળ");
    expect(toor.brand).toBeNull(); // "Loose" → no brand
    expect(toor.variants.map((v) => v.label)).toEqual([
      "500 g",
      "1 kg",
      "5 kg",
    ]);
    expect(toor.variants.every((v) => v.price === null)).toBe(true);

    const tirupati = products.find((p) => p.slug === "tirupati-oil")!;
    expect(tirupati.brand).toBe("Tirupati");
    expect(tirupati.variants[2]).toMatchObject({
      label: "15 kg tin",
      unit: "tin",
    });

    const coconut = products.find((p) => p.slug === "coconut-shreefal")!;
    expect(coconut.variants).toEqual([
      expect.objectContaining({ label: "1 piece", quantity: 1, unit: "piece" }),
    ]);
  });

  it("reads per-variant prices aligned with the variants", () => {
    const csv = `${HEADER}\n1,Dal,દાળ,Toor Dal,તુવેર દાળ,Loose,500 g | 1 kg,kg,"90 | 170",Yes,No,`;
    const [p] = parseCatalogCsv(csv).products;
    expect(p.variants.map((v) => v.price)).toEqual([90, 170]);
  });

  it("rejects a price count that doesn't match the variants", () => {
    const csv = `${HEADER}\n1,Dal,દાળ,Toor Dal,,Loose,500 g | 1 kg,kg,90,Yes,No,`;
    expect(() => parseCatalogCsv(csv)).toThrow(/1 price\(s\) for 2 variant/);
  });

  it("treats in_stock = No as out of stock and empty Gujarati as null", () => {
    const csv = `${HEADER}\n1,Dal,,Moong,,,1 kg,kg,,No,No,`;
    const [p] = parseCatalogCsv(csv).products;
    expect(p.inStock).toBe(false);
    expect(p.nameGu).toBeNull();
    expect(p.brand).toBeNull();
  });
});
