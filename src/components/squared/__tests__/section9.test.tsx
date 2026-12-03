import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { fraction } from "mathjs";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AttemptRecord } from "@/db";
import { computeTableFacts, computeWeeklyMedians } from "@/db/facts";
import type { Problem } from "@/engine";
import { getWorkedSteps } from "@/engine/steps";
import { createAppRouter } from "@/router";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

const saveAttemptMock = vi.fn().mockResolvedValue(undefined);

vi.mock("@/db", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/db")>();
  return {
    ...orig,
    saveAttempt: (...args: unknown[]) => saveAttemptMock(...args),
    createSession: vi
      .fn()
      .mockImplementation(async (s) => ({ ...s, endedAt: null, status: "active" })),
  };
});

describe("Section 9 features", () => {
  afterEach(() => {
    cleanup();
    saveAttemptMock.mockClear();
    useActiveSessionStore.getState().clearSession();
    useSettingsStore.setState({ instantCheck: false });
  });

  it("computes per-fact medians, weak facts, and 12-week medians", () => {
    const attempts: AttemptRecord[] = [
      {
        id: "1",
        sessionId: "s1",
        problemId: "tables:1:tables-14x6:1",
        problemType: "tables_11_19",
        prompt: "14 × 6",
        expectedDisplay: "84",
        userInput: "82",
        result: "wrong",
        timeMs: 5200,
        answeredAt: 1000,
        localDate: "2026-12-01",
      },
      {
        id: "2",
        sessionId: "s1",
        problemId: "tables:1:tables-14x6:2",
        problemType: "tables_11_19",
        prompt: "14 × 6",
        expectedDisplay: "84",
        userInput: "84",
        result: "correct",
        timeMs: 4800,
        answeredAt: 2000,
        localDate: "2026-12-01",
      },
    ];

    const { factMap, weakFacts } = computeTableFacts(attempts);
    expect(factMap.get("14x6")).toMatchObject({ level: "1", medianMs: 4800, weak: true });
    expect(weakFacts).toHaveLength(1);
    expect(weakFacts[0]?.key).toBe("14x6");

    const weekly = computeWeeklyMedians(attempts, "2026-12-01", 12);
    expect(weekly).toHaveLength(12);
    expect(weekly[11]?.medianMs).toBe(5000);
  });

  it("generates worked steps including negative values", () => {
    const negMul: Problem = {
      id: "mixed:1:mul:1",
      category: "mixed",
      level: 1,
      problemType: "mul",
      prompt: "−12 × 4",
      answer: { kind: "number", value: fraction(-48) },
    };
    const steps = getWorkedSteps(negMul);
    expect(steps.some((s) => s.includes("Opposite signs"))).toBe(true);
    expect(steps.some((s) => s.includes("−48"))).toBe(true);
  });

  it("applies instant check only to single number answers, not expression", async () => {
    useSettingsStore.setState({
      hydrated: true,
      instantCheck: true,
      haptics: false,
      autoAdvance: false,
    });
    useActiveSessionStore.setState({
      session: {
        id: "inst-1",
        startedAt: Date.now(),
        endedAt: null,
        status: "active",
        category: "tables",
        levels: [1],
        mode: "fixed",
        targetCount: 2,
        timeLimitMs: null,
      },
      problems: [
        {
          id: "tables:1:tables-12x4:1",
          category: "tables",
          level: 1,
          problemType: "tables",
          prompt: "12 × 4",
          answer: { kind: "number", value: fraction(48) },
        },
        {
          id: "algebra:1:exp:1",
          category: "algebra",
          level: 1,
          problemType: "expand",
          prompt: "Expand: 2(x + 3)",
          answer: { kind: "expression", target: "2x + 6", rule: "expanded" },
        },
      ],
      bank: [],
    });

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/play/inst-1"] }));
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });
    // Re-apply after RootLayout's mount-time hydrate() resolves
    act(() => {
      useSettingsStore.setState({
        hydrated: true,
        instantCheck: true,
        haptics: false,
        autoAdvance: false,
      });
    });
    expect(screen.getByRole("button", { name: "4" })).toBeInTheDocument();

    // Single number auto-checks on "4" then "8"
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    expect(saveAttemptMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "8" }));
    await waitFor(() => expect(saveAttemptMock).toHaveBeenCalledTimes(1));
    await screen.findByText("Spot on!");

    // Move to expression problem: typing valid expression does NOT auto-submit
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByRole("button", { name: "x" });
    for (const label of ["2", "x", "Plus", "6"]) {
      fireEvent.click(screen.getByRole("button", { name: label }));
    }
    expect(saveAttemptMock).toHaveBeenCalledTimes(1);
  });

  it("creates 3x repeated weak-sums drill", async () => {
    const id = await useActiveSessionStore
      .getState()
      .startWeakDrill(["tables:1:tables-14x6:1", "tables:1:tables-17x8:2"]);
    expect(id).toBeTruthy();
    expect(useActiveSessionStore.getState().problems).toHaveLength(6);
  });
});
