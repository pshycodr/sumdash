import Database from "better-sqlite3";
import {
  drizzle,
  type AsyncBatchRemoteCallback,
  type AsyncRemoteCallback,
} from "drizzle-orm/sqlite-proxy";
import { BUNDLED_MIGRATIONS } from "./migrations";
import * as schema from "./schema";
import { extractSelectColumnOrder, mapRowToArray, type SumdashDrizzleDB } from "./sqliteProxy";

function applyNodeMigrations(sqlite: Database.Database): void {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
      "id" text PRIMARY KEY NOT NULL,
      "created_at" integer NOT NULL
    );
  `);

  const applied = new Set(
    (sqlite.prepare(`SELECT "id" FROM "__drizzle_migrations"`).all() as { id: string }[]).map(
      (r) => r.id,
    ),
  );

  for (const migration of BUNDLED_MIGRATIONS) {
    if (applied.has(migration.tag)) continue;
    const run = sqlite.transaction(() => {
      for (const stmt of migration.statements) {
        sqlite.exec(stmt);
      }
      sqlite
        .prepare(`INSERT INTO "__drizzle_migrations" ("id", "created_at") VALUES (?, ?)`)
        .run(migration.tag, migration.when);
    });
    run();
  }
}

export function createNodeMemoryDrizzleDB(): {
  db: SumdashDrizzleDB;
  sqlite: Database.Database;
} {
  const sqlite = new Database(":memory:");
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  applyNodeMigrations(sqlite);

  const execQuery = (
    sql: string,
    params: unknown[],
    method: "run" | "all" | "values" | "get",
  ): { rows: unknown[] } => {
    const stmt = sqlite.prepare(sql);
    if (method === "run") {
      stmt.run(...params);
      return { rows: [] };
    }

    const colOrder = extractSelectColumnOrder(sql);
    if (method === "get") {
      const row = stmt.get(...params) as Record<string, unknown> | undefined;
      return {
        rows: (row ? mapRowToArray(row, colOrder) : undefined) as unknown as unknown[],
      };
    }

    const rows = stmt.all(...params) as Record<string, unknown>[];
    return {
      rows: rows.map((row) => mapRowToArray(row, colOrder)),
    };
  };

  const remoteCallback: AsyncRemoteCallback = async (sql, params, method) =>
    execQuery(sql, params, method);

  const batchCallback: AsyncBatchRemoteCallback = async (queries) => {
    const runBatch = sqlite.transaction(() =>
      queries.map((q) => execQuery(q.sql, q.params, q.method)),
    );
    return runBatch();
  };

  const db = drizzle(remoteCallback, batchCallback, { schema });
  return { db, sqlite };
}
