import { notFound } from "next/navigation";

// Any unknown path under /[locale] renders the localized not-found page
// inside the public shell (top bar, footer, bottom nav).
export default function CatchAll() {
  notFound();
}
