import Dexie, { type Table } from "dexie";
import type { CategoryId } from "@/engine";

export type SessionMode = "fixed" | "endless";
export type SessionStatus = "active" | "completed" | "abandoned";
export type AttemptResult = "correct" | "wrong" | "skipped" | "timeout";

export type SessionRecord = {
  id: string;
  startedAt: number;
  endedAt: number | null;
  category: CategoryId;
  levels: number[];
  mode: SessionMode;
  targetCount: number | null;
  timeLimitMs: number | null;
  status: SessionStatus;
};

export type AttemptRecord = {
  id: string;
  sessionId: string;
  problemId: string;
  problemType: string;
  prompt: string;
  expectedDisplay: string;
  userInput: string;
  result: AttemptResult;
  timeMs: number;
  answeredAt: number;
  localDate: string;
};

export class SumdashDB extends Dexie {
  sessions!: Table<SessionRecord, string>;
  attempts!: Table<AttemptRecord, string>;

  constructor() {
    super("sumdash-db");
    this.version(1).stores({
      sessions: "id, startedAt, status, category",
      attempts: "id, sessionId, problemId, localDate, answeredAt",
    });
  }
}

export const db = new SumdashDB();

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
  const record: SessionRecord = {
    ...session,
    endedAt: null,
    status: "active",
  };
  await db.sessions.put(record);
  return record;
}

export async function saveAttempt(attempt: AttemptRecord): Promise<void> {
  await db.attempts.put(attempt);
}

export async function completeSession(sessionId: string, endedAt = Date.now()): Promise<void> {
  await db.sessions.update(sessionId, {
    status: "completed",
    endedAt,
  });
}

export async function abandonSession(sessionId: string): Promise<void> {
  await db.sessions.update(sessionId, {
    status: "abandoned",
    endedAt: Date.now(),
  });
}

export async function getActiveSession(): Promise<{
  session: SessionRecord;
  attemptCount: number;
} | null> {
  const active = await db.sessions.where("status").equals("active").reverse().sortBy("startedAt");
  const latest = active[0];
  if (!latest) return null;
  const attemptCount = await db.attempts.where("sessionId").equals(latest.id).count();
  return { session: latest, attemptCount };
}

export async function getSessionWithAttempts(sessionId: string): Promise<{
  session: SessionRecord | undefined;
  attempts: AttemptRecord[];
}> {
  const [session, attempts] = await Promise.all([
    db.sessions.get(sessionId),
    db.attempts.where("sessionId").equals(sessionId).sortBy("answeredAt"),
  ]);
  return { session, attempts };
}

export async function getProblemAccuracyMap(): Promise<Map<string, number>> {
  const attempts = await db.attempts.toArray();
  const counts = new Map<string, { correct: number; total: number }>();
  for (const a of attempts) {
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
  const [sessions, attempts] = await Promise.all([db.sessions.toArray(), db.attempts.toArray()]);
  return {
    version: 1,
    exportedAt: Date.now(),
    sessions,
    attempts,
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
  await db.transaction("rw", db.sessions, db.attempts, async () => {
    await db.sessions.clear();
    await db.attempts.clear();
    await db.sessions.bulkPut(parsed.sessions!);
    await db.attempts.bulkPut(parsed.attempts!);
  });
  return {
    sessionsCount: parsed.sessions.length,
    attemptsCount: parsed.attempts.length,
  };
}

export async function resetDatabase(): Promise<void> {
  await db.transaction("rw", db.sessions, db.attempts, async () => {
    await db.sessions.clear();
    await db.attempts.clear();
  });
}
