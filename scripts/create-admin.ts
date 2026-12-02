/**
 * Create (or update) an admin login: Supabase Auth user + admin_profiles row.
 *
 *   pnpm admin:create --email owner@shop.in --name "Shop Owner" --role owner
 *   pnpm admin:create --email staff@shop.in --name "Counter Staff" --role staff --password "…"
 *
 * Without --password a strong random password is generated and printed ONCE.
 * Re-running for an existing email updates the name/role (and password if given).
 * Needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (.env.local).
 */
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";

import type { Database } from "../lib/supabase/database.types";

const { values } = parseArgs({
  options: {
    email: { type: "string" },
    name: { type: "string" },
    role: { type: "string", default: "staff" },
    password: { type: "string" },
  },
});

const email = values.email?.trim().toLowerCase();
const name = values.name?.trim();
const role = values.role as "owner" | "staff";
if (
  !email ||
  !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
  !name ||
  !["owner", "staff"].includes(role)
) {
  console.error(
    'Usage: pnpm admin:create --email you@example.com --name "Your Name" --role owner|staff [--password …]',
  );
  process.exit(1);
}
if (values.password && values.password.length < 10) {
  console.error("Password must be at least 10 characters.");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error(
    "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (.env.local).",
  );
  process.exit(1);
}
const db = createClient<Database>(url, key, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function findUserId(target: string): Promise<string | null> {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit.id;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function main() {
  const generated = values.password
    ? null
    : randomBytes(12).toString("base64url");
  const password = values.password ?? generated!;

  let userId = await findUserId(email!);
  const created = !userId;
  if (userId) {
    if (values.password) {
      const { error } = await db.auth.admin.updateUserById(userId, {
        password,
      });
      if (error) throw error;
    }
    console.log(`Existing user ${email} – updating admin profile.`);
  } else {
    const { data, error } = await db.auth.admin.createUser({
      email: email!,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
    console.log(`Created user ${email}.`);
  }

  const { error } = await db
    .from("admin_profiles")
    .upsert(
      { user_id: userId, display_name: name!, role },
      { onConflict: "user_id" },
    );
  if (error) throw error;

  console.log(`Admin profile: ${name} (${role}).`);
  // Only a newly created user actually received the generated password.
  if (created && generated) {
    console.log(
      `Temporary password (shown once – change it via "Forgot password"): ${generated}`,
    );
  }
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
