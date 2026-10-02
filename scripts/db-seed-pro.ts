/**
 * Grant (or remove) the Pro plan for an existing account (SPEC 5.17: "Provide a seed script that
 * grants Pro to a user").
 *
 *   npm run db:seed-pro -- someone@example.com          # plan = "pro"
 *   npm run db:seed-pro -- someone@example.com --free   # back to "free"
 *
 * Uses ./data/hoist.db, or HOIST_DB_PATH when set.
 */
import { setPlan } from "@/lib/auth/accounts";
import { closeDb, DB_PATH, getDb } from "@/lib/db/client";

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--"));
const plan = args.includes("--free") ? "free" : "pro";

if (!email) {
  console.error("Usage: npm run db:seed-pro -- <email> [--free]");
  process.exit(1);
}

try {
  const user = setPlan(getDb(), email, plan);
  if (!user) {
    console.error(`No account with the email ${email.trim().toLowerCase()} in ${DB_PATH}.`);
    process.exitCode = 1;
  } else {
    console.log(`${user.email} is now on the ${user.plan} plan (${DB_PATH}).`);
  }
} finally {
  closeDb();
}
