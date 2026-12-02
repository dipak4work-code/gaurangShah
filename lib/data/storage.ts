import { supabaseUrl } from "@/lib/supabase/env";

export type Bucket = "products" | "offers";

/** Public URL for an object in a public-read storage bucket. */
export function publicImageUrl(bucket: Bucket, path: string): string {
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${supabaseUrl()}/storage/v1/object/public/${bucket}/${encoded}`;
}
