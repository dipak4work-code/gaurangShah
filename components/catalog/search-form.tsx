import { SearchIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { Button } from "@/components/ui/button";

/**
 * Plain GET form to /[locale]/search?q=… – works before (and without) JS.
 */
export async function SearchForm({
  defaultValue = "",
  autoFocus = false,
}: {
  defaultValue?: string;
  autoFocus?: boolean;
}) {
  const [locale, t] = await Promise.all([
    getLocale(),
    getTranslations("Search"),
  ]);

  return (
    <form
      role="search"
      action={`/${locale}/search`}
      method="get"
      className="flex gap-2"
    >
      <label htmlFor="site-search" className="sr-only">
        {t("label")}
      </label>
      <div className="relative flex-1">
        <SearchIcon
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <input
          id="site-search"
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoFocus={autoFocus}
          defaultValue={defaultValue}
          placeholder={t("placeholder")}
          maxLength={60}
          className="h-12 w-full rounded-xl border border-input bg-card pr-3 pl-10 text-base placeholder:text-muted-foreground"
        />
      </div>
      <Button type="submit" size="lg">
        {t("submit")}
      </Button>
    </form>
  );
}
