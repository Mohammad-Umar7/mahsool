import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { runMigrations } from "./migrate";
import * as schema from "./schema";
import { seedIfEmpty } from "./seed";
import { cleanDatabaseUrl } from "./url";

/**
 * One database type for the whole app. Postgres in production, PGlite
 * (Postgres compiled to WASM) everywhere else. Both speak the same SQL, so
 * every query is written once.
 */
export type Db = PgliteDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
/** Anything a query can run on: the database itself or an open transaction. */
export type DbOrTx = Db | Tx;

export type DbMode = "postgres" | "pglite-file" | "pglite-memory";

type Holder = { promise?: Promise<Db>; mode?: DbMode };

const globalHolder = globalThis as typeof globalThis & { __mahsoolDb?: Holder };
// Survives hot reloads in development, so the WASM database opens only once.
const holder: Holder = (globalHolder.__mahsoolDb ??= {});

export function getDb(): Promise<Db> {
  holder.promise ??= open().catch((error) => {
    holder.promise = undefined;
    throw error;
  });
  return holder.promise;
}

export function getDbMode(): DbMode | undefined {
  return holder.mode;
}

function wantsMemory(): boolean {
  return (
    process.env.MAHSOOL_DB === "memory" ||
    !!process.env.VERCEL ||
    !!process.env.VITEST ||
    // `next build` renders in several workers; they must not share one data dir.
    process.env.NEXT_PHASE === "phase-production-build"
  );
}

async function open(): Promise<Db> {
  const raw = process.env.DATABASE_URL;
  if (raw) {
    const url = cleanDatabaseUrl(raw);
    holder.mode = "postgres";
    // Migrations need BEGIN and COMMIT on the same connection.
    const migrator = postgres(url, { max: 1, prepare: false, connect_timeout: 15, onnotice: () => {} });
    try {
      await runMigrations({
        exec: async (sql) => {
          await migrator.unsafe(sql);
        },
        query: async (sql) => (await migrator.unsafe(sql)) as unknown as Array<Record<string, unknown>>,
      });
    } finally {
      await migrator.end({ timeout: 5 });
    }
    // A serverless host pauses a server between requests; a connection left
    // idle that long is dead when it wakes, so let idle ones go quickly.
    const client = postgres(url, { max: 5, prepare: false, idle_timeout: 20, connect_timeout: 15, onnotice: () => {} });
    const db = drizzlePostgres(client, { schema }) as unknown as Db;
    await seedIfEmpty(db);
    return db;
  }

  const db = await openPglite(wantsMemory() ? undefined : join(process.cwd(), ".data", "pglite"));
  holder.mode = wantsMemory() ? "pglite-memory" : "pglite-file";
  await seedIfEmpty(db);
  return db;
}

async function openPglite(dataDir?: string): Promise<Db> {
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  const pg = dataDir ? new PGlite(dataDir) : new PGlite();
  await pg.waitReady;
  await runMigrations({
    exec: async (sql) => {
      await pg.exec(sql);
    },
    query: async (sql) => (await pg.query(sql)).rows as Array<Record<string, unknown>>,
  });
  return drizzlePglite(pg, { schema });
}

/** A fresh in-memory database for a test. Migrated, not seeded. */
export async function createTestDb(): Promise<Db> {
  return openPglite();
}

export { schema };
