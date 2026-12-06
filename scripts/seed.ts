/**
 * Put the demo farms back as they were, in whichever database the app points
 * at: DATABASE_URL if it is set, otherwise the local PGlite folder in .data.
 * Real farms, their orders and their customers are never touched.
 *
 * Run with: npm run db:seed
 * Stop the dev server first when using the local folder: two processes cannot
 * hold the same PGlite data directory.
 */
import { getDb, getDbMode } from "@/lib/db/client";
import { hostOverview, resetDemo } from "@/lib/db/queries/host";

async function main() {
  try {
    process.loadEnvFile(".env.local");
  } catch {
    // No .env.local: fall back to the environment as it is.
  }
  const db = await getDb();
  const reset = await resetDemo(db);
  const { totals } = await hostOverview(db);
  console.log(`Database: ${getDbMode()}`);
  console.log(`Reset ${reset} demo farms. ${totals.farms} farms in all, ${totals.realFarms} of them real.`);
  process.exit(0);
}

void main();
