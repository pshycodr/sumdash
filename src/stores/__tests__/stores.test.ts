import { beforeEach, describe, expect, it } from "vitest";
import { createSession, resetDatabase, saveAttempt } from "@/db";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

describe("Zustand stores (session & settings)", () => {
  beforeEach(async () => {
    await resetDatabase();
    useActiveSessionStore.getState().clearSession();
  });

  it("starts fixed and endless sessions, filters tables, pulls endless, and reviews mistakes", async () => {
    await createSession({
      id: "seed-sess",
      startedAt: 1000,
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 1,
      timeLimitMs: null,
    });
    await saveAttempt({
      id: "seed-att",
      sessionId: "seed-sess",
      problemId: "tables:1:tables-12x4:0",
      problemType: "tables",
      prompt: "12 × 4",
      expectedDisplay: "48",
      userInput: "42",
      result: "wrong",
      timeMs: 1200,
      answeredAt: 2000,
      localDate: "2026-12-01",
    });

    // Fixed session with tables filter
    const fixedId = await useActiveSessionStore.getState().startNewSession({
      category: "tables",
      level: 1,
      levelMode: "single",
      mode: "fixed",
      targetCount: 5,
      timeLimitMs: null,
      tables: [12, 13],
    });
    expect(fixedId).toBeTruthy();
    const fixedState = useActiveSessionStore.getState();
    expect(fixedState.problems).toHaveLength(5);
    expect(fixedState.session?.category).toBe("tables");

    // Endless session + pullNextEndlessProblem wrapping around bank
    const endlessId = await useActiveSessionStore.getState().startNewSession({
      category: "big",
      level: 2,
      levelMode: "upTo",
      mode: "endless",
      targetCount: 10,
      timeLimitMs: 10_000,
    });
    expect(endlessId).toBeTruthy();
    expect(useActiveSessionStore.getState().problems).toHaveLength(1);
    const bankLen = useActiveSessionStore.getState().bank.length;
    for (let i = 0; i < bankLen; i++) {
      const next = useActiveSessionStore.getState().pullNextEndlessProblem();
      expect(next).not.toBeNull();
    }
    expect(useActiveSessionStore.getState().problems).toHaveLength(bankLen + 1);

    // Clear returns null on pullNextEndlessProblem
    useActiveSessionStore.getState().clearSession();
    expect(useActiveSessionStore.getState().pullNextEndlessProblem()).toBeNull();

    // Review session hydrating both tables and seeded algebra problems
    const reviewId = await useActiveSessionStore
      .getState()
      .startReviewSession(fixedState.session!, ["tables:1:tables-14x6:0", "algebra:1:linear:123"]);
    expect(reviewId).toBeTruthy();
    expect(useActiveSessionStore.getState().problems).toHaveLength(2);
  });

  it("updates and clamps settings store values and hydrates", async () => {
    const store = useSettingsStore.getState();
    store.setTheme("light");
    expect(useSettingsStore.getState().theme).toBe("light");
    store.setTheme("system");
    expect(useSettingsStore.getState().theme).toBe("system");

    store.setHaptics(false);
    store.setAutoAdvance(true);
    store.setInstantCheck(true);
    store.setOnboardingDone(true);
    store.setCategoryLevel("algebra", 3);
    store.setSelectedTables([11, 14]);
    store.setDailyGoal(0);
    expect(useSettingsStore.getState().dailyGoal).toBe(1);
    store.setDailyGoal(999);
    expect(useSettingsStore.getState().dailyGoal).toBe(500);
    store.setLastConfig({
      category: "mixed",
      level: 2,
      levelMode: "upTo",
      mode: "fixed",
      targetCount: 25,
      timeLimitMs: null,
    });

    await useSettingsStore.getState().hydrate();
    expect(useSettingsStore.getState().hydrated).toBe(true);
    expect(useSettingsStore.getState().theme).toBe("system");
    expect(useSettingsStore.getState().dailyGoal).toBe(500);
  });
});
