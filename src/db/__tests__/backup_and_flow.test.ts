import { beforeEach, describe, expect, it } from "vitest";
import v1Backup from "./fixtures/v1-backup.json";
import {
  abandonSession,
  createSession,
  db,
  exportDatabaseBackup,
  getActiveSession,
  importDatabaseBackup,
  resetDatabase,
  saveAttempt,
} from "../index";

describe("Database persistence, crash recovery, and backup", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("recovers an active session with saved attempts", async () => {
    await createSession({
      id: "sess-crash",
      startedAt: 1000,
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 10,
      timeLimitMs: null,
    });

    await saveAttempt({
      id: "att-1",
      sessionId: "sess-crash",
      problemId: "tables:1:tables-11x2:0",
      problemType: "tables",
      prompt: "11 × 2",
      expectedDisplay: "22",
      userInput: "22",
      result: "correct",
      timeMs: 950,
      answeredAt: 2000,
      localDate: "2026-11-30",
    });

    const recovered = await getActiveSession();
    expect(recovered).not.toBeNull();
    expect(recovered?.session.id).toBe("sess-crash");
    expect(recovered?.attemptCount).toBe(1);

    await abandonSession("sess-crash");
    const afterAbandon = await getActiveSession();
    expect(afterAbandon).toBeNull();
  });

  it("exports and imports all sessions and attempts faithfully", async () => {
    await createSession({
      id: "sess-1",
      startedAt: 1000,
      category: "algebra",
      levels: [1, 2],
      mode: "endless",
      targetCount: null,
      timeLimitMs: 30000,
    });
    await saveAttempt({
      id: "att-1",
      sessionId: "sess-1",
      problemId: "algebra:1:s1:1",
      problemType: "linear-equation",
      prompt: "Solve: x + 2 = 5",
      expectedDisplay: "3",
      userInput: "3",
      result: "correct",
      timeMs: 1400,
      answeredAt: 2400,
      localDate: "2026-11-30",
    });

    const exported = await exportDatabaseBackup();
    const json = JSON.stringify(exported);

    await resetDatabase();
    expect(await db.sessions.count()).toBe(0);
    expect(await db.attempts.count()).toBe(0);

    const imported = await importDatabaseBackup(json);
    expect(imported.sessionsCount).toBe(1);
    expect(imported.attemptsCount).toBe(1);
    expect((await db.sessions.get("sess-1"))?.category).toBe("algebra");
    expect((await db.attempts.get("att-1"))?.userInput).toBe("3");
  });

  it("imports a v1 backup fixture from main without losing data", async () => {
    const imported = await importDatabaseBackup(JSON.stringify(v1Backup));
    expect(imported.sessionsCount).toBe(2);
    expect(imported.attemptsCount).toBe(5);
    expect((await db.sessions.get("v1-sess-tables"))?.status).toBe("completed");
    expect((await db.attempts.get("v1-att-4"))?.userInput).toBe("x = 5, y = 4");
  });
});
