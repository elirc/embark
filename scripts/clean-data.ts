/**
 * Remove SQLite files left behind by tests in `data/` (milestone 12).
 *
 *   npm run clean:data           # delete every data/*.db, *.db-wal, *.db-shm except the dev
 *                                # database (data/hoist.db*) and data/.gitkeep
 *   npm run clean:data -- --all  # also delete data/hoist.db* (stop the dev server first)
 *   npm run clean:data -- --dry  # list what would go
 *
 * A file that is open in another process (Windows reports EBUSY or EPERM) is skipped with a
 * warning instead of failing the run, so the shared dev server is never corrupted.
 */
import { readdirSync, unlinkSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const dataDir = path.join(root, "data");
const args = new Set(process.argv.slice(2));
const all = args.has("--all");
const dry = args.has("--dry") || args.has("--dry-run");

const DEV_DB = /^hoist\.db(-.*)?$/;
const DB_FILE = /\.db(-[a-z]+)?$/i;

function main() {
  let entries: string[];
  try {
    entries = readdirSync(dataDir);
  } catch {
    console.log("clean:data: no data/ folder, nothing to do.");
    return;
  }
  const targets = entries.filter((name) => {
    if (name === ".gitkeep") return false;
    if (!DB_FILE.test(name)) return false;
    if (!all && DEV_DB.test(name)) return false;
    return true;
  });
  if (targets.length === 0) {
    console.log("clean:data: nothing to remove.");
    return;
  }
  let removed = 0;
  for (const name of targets) {
    const file = path.join(dataDir, name);
    if (dry) {
      console.log(`would remove data/${name}`);
      continue;
    }
    try {
      unlinkSync(file);
      removed++;
      console.log(`removed data/${name}`);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "EBUSY" || code === "EPERM") {
        console.warn(`skipped data/${name}: it is open in another process (${code}).`);
      } else if (code !== "ENOENT") {
        throw error;
      }
    }
  }
  if (!dry) console.log(`clean:data: removed ${removed} file${removed === 1 ? "" : "s"}.`);
}

main();
