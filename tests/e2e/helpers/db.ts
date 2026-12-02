import { createClient } from "@supabase/supabase-js";

import type { Database } from "../../../lib/supabase/database.types";

/** Service-role client for verifying and cleaning up test data. */
export function serviceDb() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

// Names created by THIS worker – parallel workers must not delete each other's rows.
const createdNames: string[] = [];

/** Unique customer name per test; remembered for cleanup by this worker. */
export function testCustomer(tag: string): string {
  const name = `E2E ${tag} ${Date.now()}-${Math.round(Math.random() * 1e6)}`;
  createdNames.push(name);
  return name;
}

export async function deleteTestEnquiries() {
  if (createdNames.length === 0) return;
  await serviceDb()
    .from("enquiries")
    .delete()
    .in("customer_name", createdNames.splice(0));
}
