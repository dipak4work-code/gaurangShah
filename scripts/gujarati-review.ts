/**
 * Build docs/GUJARATI_REVIEW.md: every customer-facing Gujarati string next to
 * its English source, for the shop owner to check. Re-run after copy changes:
 *
 *   pnpm gu:review
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

type Messages = { [key: string]: string | Messages };

const root = resolve(import.meta.dirname, "..");
const en = JSON.parse(
  readFileSync(resolve(root, "messages/en.json"), "utf8"),
) as Messages;
const gu = JSON.parse(
  readFileSync(resolve(root, "messages/gu.json"), "utf8"),
) as Messages;

// Admin screens are English for now (same text in both files) – not reviewed here.
const SKIP = new Set(["Admin"]);

/** Plain-language section names for the reviewer. */
const SECTIONS: Record<string, string> = {
  Metadata: "Google search description",
  Common: "General",
  Nav: "Menus and navigation",
  Footer: "Footer (bottom of every page)",
  Hours: "Shop hours",
  Home: "Home page",
  Catalog: "Products and categories",
  Search: "Search",
  Offers: "Offers",
  About: "About Us page",
  Contact: "Contact page",
  Privacy: "Privacy Policy (legal text – please read carefully)",
  NotFound: "Page not found",
  Error: "Error messages",
  List: "My List",
  Enquiry: "Enquiry form",
  Form: "Form fields and error messages",
};

/** Strings written during development that the owner should check most carefully. */
const PRIORITY = new Set([
  "Home.tagline",
  "About.fresh",
  "About.fair",
  "About.local",
  "About.list",
  "Metadata.description",
  "Footer.catalogNotice",
  "Catalog.priceNotice",
  "Form.consent",
]);

function flatten(obj: Messages, prefix = ""): [string, string][] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === "string"
      ? [[`${prefix}${k}`, v] as [string, string]]
      : flatten(v, `${prefix}${k}.`),
  );
}

const enFlat = new Map(flatten(en));
const guFlat = new Map(flatten(gu));
const cell = (s: string) => s.replace(/\|/g, "\\|").replace(/\n/g, "<br>");

const out: string[] = [
  "# Gujarati text review",
  "",
  "Every Gujarati sentence and label on the website, next to the English version.",
  "Please check that each Gujarati line is correct and sounds natural for your customers.",
  "",
  "**How to reply:** for any line you want changed, tell us its number and the new",
  "wording (a photo of a handwritten note is fine). Lines marked ⭐ were written for",
  "you during development – please read those carefully. Text inside `{curly braces}`",
  "is filled in automatically (for example `{shopName}` becomes your shop name) and must",
  "stay exactly as it is.",
  "",
  "Product and category names come from your product list and are checked separately.",
  "",
];

let n = 0;
for (const section of Object.keys(gu)) {
  if (SKIP.has(section) || typeof gu[section] === "string") continue;
  const rows = [...guFlat].filter(([k]) => k.startsWith(`${section}.`));
  if (!rows.length) continue;
  out.push(
    `## ${SECTIONS[section] ?? section}`,
    "",
    "| # | English | ગુજરાતી | OK? |",
    "|---|---|---|---|",
  );
  for (const [key, guText] of rows) {
    n += 1;
    const star = PRIORITY.has(key) ? " ⭐" : "";
    out.push(
      `| ${n}${star} | ${cell(enFlat.get(key) ?? "")} | ${cell(guText)} | ☐ |`,
    );
  }
  out.push("");
}

out.push(
  `_${n} lines. Generated from messages/gu.json by scripts/gujarati-review.ts._`,
  "",
);
writeFileSync(resolve(root, "docs/GUJARATI_REVIEW.md"), out.join("\n"));
console.log(`Wrote docs/GUJARATI_REVIEW.md (${n} lines to review).`);
