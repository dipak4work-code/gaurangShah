"use client";

import { createBrowserClient } from "@supabase/ssr";

import type { Database } from "./database.types";
import { supabaseAnonKey, supabaseUrl } from "./env";

/** Browser client (admin login, storage uploads). Uses the publishable key only. */
export function createBrowserSupabase() {
  return createBrowserClient<Database>(supabaseUrl(), supabaseAnonKey());
}
