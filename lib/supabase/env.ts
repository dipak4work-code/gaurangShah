// NEXT_PUBLIC_* must be referenced literally so Next can inline them in the browser bundle.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function supabaseUrl(): string {
  if (!url)
    throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set (see .env.example)");
  return url;
}

/** Publishable / anon key – safe for the browser; RLS protects the data. */
export function supabaseAnonKey(): string {
  if (!anonKey)
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_ANON_KEY is not set (see .env.example)",
    );
  return anonKey;
}
