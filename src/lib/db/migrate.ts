import { migrations } from "./migrations.generated";

/** The smallest thing both drivers can do: run one SQL string. */
export type RawExecutor = {
  exec: (sql: string) => Promise<void>;
  query: (sql: string) => Promise<Array<Record<string, unknown>>>;
};

const LEDGER = "_mahsool_migrations";
/** Any fixed number: the key of the lock that lets one server migrate at a time. */
const MIGRATION_LOCK = 7240116;

/**
 * Apply every embedded migration that has not been applied yet.
 * Each migration runs inside a transaction, so a failure leaves no half state.
 */
export async function runMigrations(db: RawExecutor): Promise<string[]> {
  await db.exec(
    `CREATE TABLE IF NOT EXISTS "${LEDGER}" ("tag" text PRIMARY KEY, "applied_at" timestamptz NOT NULL DEFAULT now())`,
  );
  const rows = await db.query(`SELECT "tag" FROM "${LEDGER}"`);
  const done = new Set(rows.map((row) => String(row.tag)));
  const applied: string[] = [];

  for (const migration of migrations) {
    if (done.has(migration.tag)) continue;
    const tag = migration.tag.replace(/'/g, "''");
    await db.exec("BEGIN");
    try {
      // On a hosted database two servers can start at the same moment. The
      // lock is held until COMMIT, so the second one waits here and then
      // finds the migration already in the ledger.
      await db.exec(`SELECT pg_advisory_xact_lock(${MIGRATION_LOCK})`);
      const already = await db.query(`SELECT 1 AS "n" FROM "${LEDGER}" WHERE "tag" = '${tag}'`);
      if (already.length === 0) {
        for (const statement of migration.statements) {
          await db.exec(statement);
        }
        await db.exec(`INSERT INTO "${LEDGER}" ("tag") VALUES ('${tag}')`);
        applied.push(migration.tag);
      }
      await db.exec("COMMIT");
    } catch (error) {
      await db.exec("ROLLBACK");
      throw new Error(`Migration ${migration.tag} failed: ${(error as Error).message}`);
    }
  }
  return applied;
}
