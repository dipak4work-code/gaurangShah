import { describe, expect, it } from "vitest";

import {
  filterAndSort,
  parseListingParams,
  startingPrice,
} from "@/lib/catalog/listing";

const p = (
  nameEn: string,
  nameGu: string | null,
  variants: [number, boolean][],
) => ({
  nameEn,
  nameGu,
  variants: variants.map(([price, inStock]) => ({ price, inStock })),
});

const toor = p("Toor Dal", "તુવેર દાળ", [
  [85, true],
  [165, true],
]);
const moong = p("Moong", "મગ", [
  [75, false],
  [145, false],
]);
const atta = p("Atta", "આટો", [
  [42, false],
  [205, true],
]);

describe("parseListingParams", () => {
  it("defaults to name sort, all stock", () => {
    expect(parseListingParams({})).toEqual({
      inStockOnly: false,
      sort: "name",
    });
  });
  it("accepts known values and ignores junk", () => {
    expect(parseListingParams({ stock: "1", sort: "price-desc" })).toEqual({
      inStockOnly: true,
      sort: "price-desc",
    });
    expect(parseListingParams({ sort: "drop table" }).sort).toBe("name");
  });
});

describe("startingPrice", () => {
  it("uses the cheapest in-stock size", () => {
    expect(startingPrice(atta)).toBe(205);
  });
  it("falls back to the cheapest size when nothing is in stock", () => {
    expect(startingPrice(moong)).toBe(75);
  });
});

describe("filterAndSort", () => {
  const all = [toor, moong, atta];

  it("filters to products with at least one size in stock", () => {
    const names = filterAndSort(
      all,
      { inStockOnly: true, sort: "name" },
      "en",
    ).map((x) => x.nameEn);
    expect(names).toEqual(["Atta", "Toor Dal"]);
  });

  it("sorts by English name on the English site", () => {
    expect(
      filterAndSort(all, { inStockOnly: false, sort: "name" }, "en").map(
        (x) => x.nameEn,
      ),
    ).toEqual(["Atta", "Moong", "Toor Dal"]);
  });

  it("sorts by price both ways", () => {
    const asc = filterAndSort(
      all,
      { inStockOnly: false, sort: "price-asc" },
      "en",
    );
    expect(asc.map((x) => x.nameEn)).toEqual(["Moong", "Toor Dal", "Atta"]);
    const desc = filterAndSort(
      all,
      { inStockOnly: false, sort: "price-desc" },
      "en",
    );
    expect(desc.map((x) => x.nameEn)).toEqual(["Atta", "Toor Dal", "Moong"]);
  });

  it("does not mutate the input", () => {
    const copy = [...all];
    filterAndSort(all, { inStockOnly: false, sort: "price-desc" }, "en");
    expect(all).toEqual(copy);
  });
});
