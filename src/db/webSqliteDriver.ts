import initSqlJs from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import {
  drizzle,
  type AsyncBatchRemoteCallback,
  type AsyncRemoteCallback,
} from "drizzle-orm/sqlite-proxy";
import { BUNDLED_MIGRATIONS } from "./migrations";
import * as schema from "./schema";
import { extractSelectColumnOrder, mapRowToArray, type SumdashDrizzleDB } from "./sqliteProxy";

const WEB_STORAGE_KEY = "sumdash.sqlite.v1";

function loadPersistedBytes(): Uint8Array | undefined {
  try {
    const raw = localStorage.getItem(WEB_STORAGE_KEY);
    if (!raw) return undefined;
    const bin = atob(raw);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return undefined;
  }
}

function savePersistedBytes(data: Uint8Array): void {
  try {
    let bin = "";
    for (let i = 0; i < data.length; i++) {
      bin += String.fromCharCode(data[i]!);
    }
    localStorage.setItem(WEB_STORAGE_KEY, btoa(bin));
  } catch {
    // Ignore storage quota errors in browser preview
  }
}

export async function createWebDrizzleDB(): Promise<SumdashDrizzleDB> {
  const SQL = await initSqlJs({
    locateFile: () => wasmUrl,
  });
  const initialBytes = loadPersistedBytes();
  const sqlite = initialBytes ? new SQL.Database(initialBytes) : new SQL.Database();

  sqlite.run("PRAGMA foreign_keys = ON;");
  sqlite.run(`
    CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
      "id" text PRIMARY KEY NOT NULL,
      "created_at" integer NOT NULL
    );
  `);

  const appliedRes = sqlite.exec(`SELECT "id" FROM "__drizzle_migrations";`);
  const applied = new Set((appliedRes[0]?.values ?? []).map((row) => String(row[0])));

  for (const migration of BUNDLED_MIGRATIONS) {
    if (applied.has(migration.tag)) continue;
    sqlite.run("BEGIN TRANSACTION;");
    try {
      for (const stmt of migration.statements) {
        sqlite.run(stmt);
      }
      sqlite.run(`INSERT INTO "__drizzle_migrations" ("id", "created_at") VALUES (?, ?);`, [
        migration.tag,
        migration.when,
      ]);
      sqlite.run("COMMIT;");
    } catch (err) {
      sqlite.run("ROLLBACK;");
      throw err;
    }
  }
  savePersistedBytes(sqlite.export());

  const execQuery = (
    sql: string,
    params: unknown[],
    method: "run" | "all" | "values" | "get",
    persistAfterRun = true,
  ): { rows: unknown[] } => {
    const bindParams = params.map((p) => (p === undefined ? null : p)) as (
      | string
      | number
      | Uint8Array
      | null
    )[];

    if (method === "run") {
      sqlite.run(sql, bindParams);
      if (persistAfterRun) savePersistedBytes(sqlite.export());
      return { rows: [] };
    }

    const stmt = sqlite.prepare(sql);
    stmt.bind(bindParams);
    const colOrder = extractSelectColumnOrder(sql);
    const rows: unknown[][] = [];
    try {
      while (stmt.step()) {
        const obj = stmt.getAsObject() as Record<string, unknown>;
        rows.push(mapRowToArray(obj, colOrder));
      }
    } finally {
      stmt.free();
    }

    if (method === "get") {
      return { rows: rows[0] as unknown as unknown[] };
    }
    return { rows };
  };

  const remoteCallback: AsyncRemoteCallback = async (sql, params, method) =>
    execQuery(sql, params, method, true);

  const batchCallback: AsyncBatchRemoteCallback = async (queries) => {
    sqlite.run("BEGIN TRANSACTION;");
    try {
      const results = queries.map((q) => execQuery(q.sql, q.params, q.method, false));
      sqlite.run("COMMIT;");
      savePersistedBytes(sqlite.export());
      return results;
    } catch (err) {
      sqlite.run("ROLLBACK;");
      throw err;
    }
  };

  return drizzle(remoteCallback, batchCallback, { schema });
}
