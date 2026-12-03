import { Capacitor } from "@capacitor/core";
import { asc, count, desc, eq } from "drizzle-orm";
import {
  attempts,
  sessions,
  type AttemptRecord,
  type AttemptResult,
  type NewAttemptRecord,
  type NewSessionRecord,
  type SessionMode,
  type SessionRecord,
  type SessionStatus,
} from "./schema";
import { createCapacitorDrizzleDB, type SumdashDrizzleDB } from "./sqliteProxy";

export type {
  AttemptRecord,
  AttemptResult,
  NewAttemptRecord,
  NewSessionRecord,
  SessionMode,
  SessionRecord,
  SessionStatus,
};
export { attempts, sessions };

let dbPromise: Promise<SumdashDrizzleDB> | null = null;

export async function getDb(): Promise<SumdashDrizzleDB> {
  if (!dbPromise) {
    const init = import.meta.env.VITEST
      ? import("./nodeSqliteDriver").then(
          ({ createNodeMemoryDrizzleDB }) => createNodeMemoryDrizzleDB().db,
        )
      : Capacitor.isNativePlatform()
        ? createCapacitorDrizzleDB().then(({ db }) => db)
        : import("./webSqliteDriver").then(({ createWebDrizzleDB }) => createWebDrizzleDB());

    dbPromise = init.catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export async function initDatabase(): Promise<SumdashDrizzleDB> {
  return getDb();
}

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDaysToLocalDate(localDate: string, deltaDays: number): string {
  const [y, m, d] = localDate.split("-").map(Number);
  const dt = new Date(y!, m! - 1, d! + deltaDays);
  return getLocalDateString(dt);
}

export async function createSession(
  session: Omit<SessionRecord, "endedAt" | "status">,
): Promise<SessionRecord> {
  const db = await getDb();
  const record: SessionRecord = {
    ...session,
    endedAt: null,
    status: "active",
  };
  await db
    .insert(sessions)
    .values(record)
    .onConflictDoUpdate({
      target: sessions.id,
      set: {
        startedAt: record.startedAt,
        endedAt: record.endedAt,
        category: record.category,
        levels: record.levels,
        mode: record.mode,
        targetCount: record.targetCount,
        timeLimitMs: record.timeLimitMs,
        status: record.status,
      },
    });
  return record;
}

export async function saveAttempt(attempt: AttemptRecord): Promise<void> {
  const db = await getDb();
  await db
    .insert(attempts)
    .values(attempt)
    .onConflictDoUpdate({
      target: attempts.id,
      set: {
        sessionId: attempt.sessionId,
        problemId: attempt.problemId,
        problemType: attempt.problemType,
        prompt: attempt.prompt,
        expectedDisplay: attempt.expectedDisplay,
        userInput: attempt.userInput,
        result: attempt.result,
        timeMs: attempt.timeMs,
        answeredAt: attempt.answeredAt,
        localDate: attempt.localDate,
      },
    });
}

export async function completeSession(sessionId: string, endedAt = Date.now()): Promise<void> {
  const db = await getDb();
  await db.update(sessions).set({ status: "completed", endedAt }).where(eq(sessions.id, sessionId));
}

export async function completeSessionWithAttempts(
  sessionId: string,
  attemptList: AttemptRecord[],
  endedAt = Date.now(),
): Promise<void> {
  const db = await getDb();
  const updateSessionQuery = db
    .update(sessions)
    .set({ status: "completed", endedAt })
    .where(eq(sessions.id, sessionId));

  if (attemptList.length === 0) {
    await updateSessionQuery;
    return;
  }

  await db.batch([
    updateSessionQuery,
    db.insert(attempts).values(attemptList).onConflictDoNothing(),
  ]);
}

export async function abandonSession(sessionId: string): Promise<void> {
  const db = await getDb();
  await db
    .update(sessions)
    .set({ status: "abandoned", endedAt: Date.now() })
    .where(eq(sessions.id, sessionId));
}

export async function getActiveSession(): Promise<{
  session: SessionRecord;
  attemptCount: number;
} | null> {
  const db = await getDb();
  const latest = await db
    .select()
    .from(sessions)
    .where(eq(sessions.status, "active"))
    .orderBy(desc(sessions.startedAt))
    .get();
  if (!latest) return null;

  const countRow = await db
    .select({ total: count() })
    .from(attempts)
    .where(eq(attempts.sessionId, latest.id))
    .get();

  return { session: latest, attemptCount: Number(countRow?.total ?? 0) };
}

export async function getSessionWithAttempts(sessionId: string): Promise<{
  session: SessionRecord | undefined;
  attempts: AttemptRecord[];
}> {
  const db = await getDb();
  const [session, sessionAttempts] = await Promise.all([
    db.select().from(sessions).where(eq(sessions.id, sessionId)).get(),
    db
      .select()
      .from(attempts)
      .where(eq(attempts.sessionId, sessionId))
      .orderBy(asc(attempts.answeredAt))
      .all(),
  ]);
  return { session, attempts: sessionAttempts };
}

export async function getAllSessions(): Promise<SessionRecord[]> {
  const db = await getDb();
  return db.select().from(sessions).all();
}

export async function getAllAttempts(): Promise<AttemptRecord[]> {
  const db = await getDb();
  return db.select().from(attempts).all();
}

export async function getProblemAccuracyMap(): Promise<Map<string, number>> {
  const allAttempts = await getAllAttempts();
  const counts = new Map<string, { correct: number; total: number }>();
  for (const a of allAttempts) {
    if (a.result === "skipped") continue;
    const cur = counts.get(a.problemId) ?? { correct: 0, total: 0 };
    cur.total++;
    if (a.result === "correct") cur.correct++;
    counts.set(a.problemId, cur);
  }
  const map = new Map<string, number>();
  for (const [id, c] of counts) {
    map.set(id, c.total > 0 ? c.correct / c.total : 0.5);
  }
  return map;
}

export type BackupPayload = {
  version: 1;
  exportedAt: number;
  sessions: SessionRecord[];
  attempts: AttemptRecord[];
};

export async function exportDatabaseBackup(): Promise<BackupPayload> {
  const [allSessions, allAttempts] = await Promise.all([getAllSessions(), getAllAttempts()]);
  return {
    version: 1,
    exportedAt: Date.now(),
    sessions: allSessions,
    attempts: allAttempts,
  };
}

export async function importDatabaseBackup(rawJson: string): Promise<{
  sessionsCount: number;
  attemptsCount: number;
}> {
  const parsed = JSON.parse(rawJson) as Partial<BackupPayload>;
  if (parsed.version !== 1 || !Array.isArray(parsed.sessions) || !Array.isArray(parsed.attempts)) {
    throw new Error("Invalid backup file format");
  }

  const db = await getDb();
  const sessionRows = parsed.sessions;
  const attemptRows = parsed.attempts;

  if (sessionRows.length === 0 && attemptRows.length === 0) {
    await db.batch([db.delete(attempts), db.delete(sessions)]);
  } else if (attemptRows.length === 0) {
    await db.batch([
      db.delete(attempts),
      db.delete(sessions),
      db.insert(sessions).values(sessionRows),
    ]);
  } else if (sessionRows.length === 0) {
    await db.batch([
      db.delete(attempts),
      db.delete(sessions),
      db.insert(attempts).values(attemptRows),
    ]);
  } else {
    await db.batch([
      db.delete(attempts),
      db.delete(sessions),
      db.insert(sessions).values(sessionRows),
      db.insert(attempts).values(attemptRows),
    ]);
  }

  return {
    sessionsCount: sessionRows.length,
    attemptsCount: attemptRows.length,
  };
}

export async function resetDatabase(): Promise<void> {
  const db = await getDb();
  await db.batch([db.delete(attempts), db.delete(sessions)]);
}
