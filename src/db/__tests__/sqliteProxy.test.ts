import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  completeSession,
  createSession,
  getProblemAccuracyMap,
  getSessionWithAttempts,
  resetDatabase,
  saveAttempt,
} from "../index";
import { createCapacitorDrizzleDB, extractSelectColumnOrder, mapRowToArray } from "../sqliteProxy";

const openMock = vi.fn().mockResolvedValue(undefined);
const queryMock = vi.fn().mockResolvedValue({ values: [] });
const executeMock = vi.fn().mockResolvedValue({ changes: { changes: 0 } });
const runMock = vi.fn().mockResolvedValue({ changes: { changes: 1 } });
const isConnMock = vi.fn().mockResolvedValue({ result: false });
const createConnMock = vi.fn().mockResolvedValue({
  open: openMock,
  query: queryMock,
  execute: executeMock,
  run: runMock,
});

vi.mock("@capacitor-community/sqlite", () => ({
  CapacitorSQLite: {},
  SQLiteConnection: class {
    isConnection = isConnMock;
    createConnection = createConnMock;
    retrieveConnection = createConnMock;
  },
}));

describe("sqliteProxy & DB helpers", () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await resetDatabase();
  });

  it("extracts SELECT column order across aliases, table prefixes, and aggregates", () => {
    expect(
      extractSelectColumnOrder('select "s"."id", "s"."status" as "st" from "sessions"'),
    ).toEqual(["id", "st"]);
    expect(extractSelectColumnOrder('select count(*) from "attempts"')).toBeNull();
    expect(extractSelectColumnOrder('select * from "sessions"')).toBeNull();
    expect(extractSelectColumnOrder('insert into "sessions" values (?)')).toBeNull();

    // Fallback to Object.values when columnOrder is null
    expect(mapRowToArray({ a: 1, b: 2 }, null)).toEqual([1, 2]);
  });

  it("computes problem accuracy map (excluding skipped) and completes session", async () => {
    await createSession({
      id: "acc-s1",
      startedAt: 1000,
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 3,
      timeLimitMs: null,
    });
    await saveAttempt({
      id: "acc-a1",
      sessionId: "acc-s1",
      problemId: "p1",
      problemType: "tables",
      prompt: "11 × 2",
      expectedDisplay: "22",
      userInput: "22",
      result: "correct",
      timeMs: 900,
      answeredAt: 1500,
      localDate: "2026-12-01",
    });
    await saveAttempt({
      id: "acc-a2",
      sessionId: "acc-s1",
      problemId: "p1",
      problemType: "tables",
      prompt: "11 × 2",
      expectedDisplay: "22",
      userInput: "24",
      result: "wrong",
      timeMs: 1200,
      answeredAt: 2000,
      localDate: "2026-12-01",
    });
    await saveAttempt({
      id: "acc-a3",
      sessionId: "acc-s1",
      problemId: "p2",
      problemType: "tables",
      prompt: "11 × 3",
      expectedDisplay: "33",
      userInput: "",
      result: "skipped",
      timeMs: 500,
      answeredAt: 2500,
      localDate: "2026-12-01",
    });

    const acc = await getProblemAccuracyMap();
    expect(acc.get("p1")).toBe(0.5);
    expect(acc.has("p2")).toBe(false);

    await completeSession("acc-s1", 3000);
    const { session } = await getSessionWithAttempts("acc-s1");
    expect(session?.status).toBe("completed");
    expect(session?.endedAt).toBe(3000);
  });

  it("initializes Capacitor Drizzle DB with WAL mode, foreign keys, and migrations", async () => {
    const { db } = await createCapacitorDrizzleDB("sumdash-test");
    expect(createConnMock).toHaveBeenCalledWith("sumdash-test", false, "no-encryption", 1, false);
    expect(openMock).toHaveBeenCalledTimes(1);
    expect(queryMock).toHaveBeenCalledWith("PRAGMA journal_mode = WAL;");
    expect(executeMock).toHaveBeenCalledWith("PRAGMA foreign_keys = ON;", false);
    expect(db).toBeTruthy();
  });
});
