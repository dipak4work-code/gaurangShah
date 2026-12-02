/**
 * Google Maps links allowed in the map iframe (pure; used by the settings form
 * validation and when rendering). Accepted:
 *   https://www.google.com/maps/embed?pb=…            (Share → Embed a map)
 *   https://www.google.com/maps?q=LAT,LNG&output=embed (key-free embed)
 */
export function isGoogleMapsEmbed(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (!/^(www\.|maps\.)?google\.[a-z.]+$/.test(u.hostname)) return false;
    return (
      u.pathname.startsWith("/maps/embed") ||
      (u.pathname === "/maps" && u.searchParams.get("output") === "embed")
    );
  } catch {
    return false;
  }
}

/** Key-free embed URL for a map pin. */
export function mapEmbedFromCoordinates(
  lat: number,
  lng: number,
  zoom = 17,
): string {
  return `https://www.google.com/maps?q=${lat},${lng}&z=${zoom}&output=embed`;
}
