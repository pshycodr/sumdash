import {
  CapacitorSQLite,
  SQLiteConnection,
  type SQLiteDBConnection,
  type capSQLiteSet,
} from "@capacitor-community/sqlite";
import {
  drizzle,
  type AsyncBatchRemoteCallback,
  type AsyncRemoteCallback,
  type SqliteRemoteDatabase,
} from "drizzle-orm/sqlite-proxy";
import { BUNDLED_MIGRATIONS } from "./migrations";
import * as schema from "./schema";

export type SumdashDrizzleDB = SqliteRemoteDatabase<typeof schema>;

export const DB_NAME = "sumdash";

function stripQuotes(ident: string): string {
  const trimmed = ident.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("`") && trimmed.endsWith("`")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * Extracts the top-level SELECT column/alias names in exact SELECT order so
 * row objects returned by @capacitor-community/sqlite can be mapped to positional
 * arrays for drizzle-orm/sqlite-proxy regardless of JS object key ordering.
 */
export function extractSelectColumnOrder(sql: string): string[] | null {
  const trimmed = sql.trimStart();
  if (!/^select\b/i.test(trimmed)) return null;

  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let fromIndex = -1;

  for (let i = 6; i < trimmed.length; i++) {
    const ch = trimmed[i]!;
    if (inSingle) {
      if (ch === "'" && trimmed[i + 1] !== "'") inSingle = false;
      else if (ch === "'") i++;
      continue;
    }
    if (inDouble) {
      if (ch === '"' && trimmed[i + 1] !== '"') inDouble = false;
      else if (ch === '"') i++;
      continue;
    }
    if (inBacktick) {
      if (ch === "`") inBacktick = false;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
    } else if (ch === '"') {
      inDouble = true;
    } else if (ch === "`") {
      inBacktick = true;
    } else if (ch === "(") {
      depth++;
    } else if (ch === ")") {
      depth = Math.max(0, depth - 1);
    } else if (
      depth === 0 &&
      /^from\b/i.test(trimmed.slice(i)) &&
      /\s/.test(trimmed[i - 1] ?? "")
    ) {
      fromIndex = i;
      break;
    }
  }

  const selectBody = (fromIndex === -1 ? trimmed.slice(6) : trimmed.slice(6, fromIndex)).trim();
  if (!selectBody || selectBody === "*" || /\.\*$/.test(selectBody)) return null;

  const parts: string[] = [];
  let current = "";
  depth = 0;
  inSingle = false;
  inDouble = false;
  inBacktick = false;

  for (let i = 0; i < selectBody.length; i++) {
    const ch = selectBody[i]!;
    if (inSingle) {
      current += ch;
      if (ch === "'" && selectBody[i + 1] !== "'") inSingle = false;
      continue;
    }
    if (inDouble) {
      current += ch;
      if (ch === '"' && selectBody[i + 1] !== '"') inDouble = false;
      continue;
    }
    if (inBacktick) {
      current += ch;
      if (ch === "`") inBacktick = false;
      continue;
    }
    if (ch === "'") inSingle = true;
    else if (ch === '"') inDouble = true;
    else if (ch === "`") inBacktick = true;
    else if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);

    if (ch === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());

  const cols: string[] = [];
  for (const part of parts) {
    const asMatch = part.match(/\bas\s+("[^"]+"|`[^`]+`|\w+)\s*$/i);
    if (asMatch?.[1]) {
      cols.push(stripQuotes(asMatch[1]));
      continue;
    }
    if (part.includes("(")) {
      // Aggregate or expression without alias (e.g., count(*))
      return null;
    }
    const dotParts = part.split(".");
    cols.push(stripQuotes(dotParts[dotParts.length - 1] ?? part));
  }
  return cols;
}

export function mapRowToArray(
  row: Record<string, unknown>,
  columnOrder: string[] | null,
): unknown[] {
  if (columnOrder && columnOrder.length > 0 && columnOrder.every((col) => col in row)) {
    return columnOrder.map((col) => row[col]);
  }
  return Object.values(row);
}

async function applyCapacitorMigrations(conn: SQLiteDBConnection): Promise<void> {
  await conn.execute(
    `CREATE TABLE IF NOT EXISTS "__drizzle_migrations" (
      "id" text PRIMARY KEY NOT NULL,
      "created_at" integer NOT NULL
    );`,
    false,
  );

  const appliedRes = await conn.query(`SELECT "id" FROM "__drizzle_migrations";`);
  const applied = new Set(
    (appliedRes.values ?? []).map((r) => String((r as Record<string, unknown>).id)),
  );

  for (const migration of BUNDLED_MIGRATIONS) {
    if (applied.has(migration.tag)) continue;
    const set: capSQLiteSet[] = [
      ...migration.statements.map((statement) => ({ statement, values: [] })),
      {
        statement: `INSERT INTO "__drizzle_migrations" ("id", "created_at") VALUES (?, ?);`,
        values: [migration.tag, migration.when],
      },
    ];
    await conn.executeSet(set, true);
  }
}

export async function createCapacitorDrizzleDB(
  dbName = DB_NAME,
): Promise<{ db: SumdashDrizzleDB; connection: SQLiteDBConnection }> {
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const { result: isConn } = await sqlite.isConnection(dbName, false);
  const connection = isConn
    ? await sqlite.retrieveConnection(dbName, false)
    : await sqlite.createConnection(dbName, false, "no-encryption", 1, false);

  await connection.open();
  await connection.execute("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;", false);
  await applyCapacitorMigrations(connection);

  const remoteCallback: AsyncRemoteCallback = async (sql, params, method) => {
    if (method === "run") {
      await connection.run(sql, params, false);
      return { rows: [] };
    }

    const res = await connection.query(sql, params);
    const values = (res.values ?? []) as Record<string, unknown>[];
    const colOrder = extractSelectColumnOrder(sql);

    if (method === "get") {
      const first = values[0];
      return {
        rows: (first ? mapRowToArray(first, colOrder) : undefined) as unknown as unknown[],
      };
    }

    return {
      rows: values.map((row) => mapRowToArray(row, colOrder)),
    };
  };

  const batchCallback: AsyncBatchRemoteCallback = async (queries) => {
    if (queries.length === 0) return [];
    const allRun = queries.every((q) => q.method === "run");
    if (allRun) {
      const set: capSQLiteSet[] = queries.map((q) => ({
        statement: q.sql,
        values: q.params,
      }));
      await connection.executeSet(set, true);
      return queries.map(() => ({ rows: [] }));
    }

    await connection.execute("BEGIN TRANSACTION;", false);
    try {
      const results: { rows: unknown[] }[] = [];
      for (const q of queries) {
        results.push(await remoteCallback(q.sql, q.params, q.method));
      }
      await connection.execute("COMMIT;", false);
      return results;
    } catch (err) {
      await connection.execute("ROLLBACK;", false);
      throw err;
    }
  };

  const db = drizzle(remoteCallback, batchCallback, { schema });
  return { db, connection };
}
