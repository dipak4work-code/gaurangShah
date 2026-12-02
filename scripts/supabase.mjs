// Run the Supabase CLI with .env.local loaded, so SUPABASE_DB_PASSWORD reaches it
// without appearing on the command line. Usage: node scripts/supabase.mjs db push --remote
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { status } = spawnSync("supabase", process.argv.slice(2), {
  stdio: "inherit",
  shell: true,
  env: process.env,
});
process.exit(status ?? 1);
