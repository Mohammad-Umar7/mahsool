import { migrations } from "./migrations.generated";

/** The smallest thing both drivers can do: run one SQL string. */
export type RawExecutor = {
  exec: (sql: string) => Promise<void>;
  query: (sql: string) => Promise<Array<Record<string, unknown>>>;
};

const LEDGER = "_mahsool_migrations";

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
    await db.exec("BEGIN");
    try {
      for (const statement of migration.statements) {
        await db.exec(statement);
      }
      await db.exec(`INSERT INTO "${LEDGER}" ("tag") VALUES ('${migration.tag.replace(/'/g, "''")}')`);
      await db.exec("COMMIT");
      applied.push(migration.tag);
    } catch (error) {
      await db.exec("ROLLBACK");
      throw new Error(`Migration ${migration.tag} failed: ${(error as Error).message}`);
    }
  }
  return applied;
}
