import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "./database.types";
import { supabaseAnonKey, supabaseUrl } from "./env";

/**
 * Cookie-less anon client for public catalog reads on the server.
 * Safe inside `"use cache"` functions (no request data), and always sees
 * exactly what RLS allows the public to see – never admin-only rows.
 */
export function createPublicClient() {
  return createClient<Database>(supabaseUrl(), supabaseAnonKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
