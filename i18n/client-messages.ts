import type { AbstractIntlMessages } from "next-intl";

/**
 * Message namespaces used by Client Components on the public site. Only these
 * are serialized into the page for the browser; Server Components read the
 * full set on the server. Add a namespace here when a client component uses it.
 */
export const PUBLIC_CLIENT_NAMESPACES = [
  "Common",
  "Nav",
  "Hours",
  "Catalog",
  "List",
  "Enquiry",
  "Form",
  "Error",
  "NotFound",
] as const;

/** Admin pages additionally need the Admin namespace. */
export const ADMIN_CLIENT_NAMESPACES = [
  ...PUBLIC_CLIENT_NAMESPACES,
  "Admin",
] as const;

export function pickMessages(
  messages: AbstractIntlMessages,
  namespaces: readonly string[],
): AbstractIntlMessages {
  return Object.fromEntries(
    namespaces.filter((n) => n in messages).map((n) => [n, messages[n]]),
  );
}
