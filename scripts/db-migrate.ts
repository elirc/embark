/** Applies pending migrations from ./drizzle to ./data/hoist.db (the app also does this on first use). */
import { closeDb, getDb, DB_PATH } from "@/lib/db/client";

getDb();
closeDb();
console.log(`migrations applied to ${DB_PATH}`);
