import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { fraction } from "mathjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttemptRecord, SessionRecord } from "@/db";
import type { Problem } from "@/engine";
import { createAppRouter } from "@/router";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

const getActiveSessionMock = vi.fn();
const abandonSessionMock = vi.fn().mockResolvedValue(undefined);
const getAllSessionsMock = vi.fn<() => Promise<SessionRecord[]>>();
const getAllAttemptsMock = vi.fn<() => Promise<AttemptRecord[]>>();
const getSessionWithAttemptsMock = vi.fn();
const completeSessionWithAttemptsMock = vi.fn().mockResolvedValue(undefined);
const exportDatabaseBackupMock = vi.fn();
const importDatabaseBackupMock = vi.fn();
const exportJsonBackupMock = vi.fn().mockResolvedValue(undefined);
const shareTextMock = vi.fn().mockResolvedValue(undefined);

vi.mock("@/db", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/db")>();
  return {
    ...orig,
    getActiveSession: () => getActiveSessionMock(),
    abandonSession: (...args: unknown[]) => abandonSessionMock(...args),
    getAllSessions: () => getAllSessionsMock(),
    getAllAttempts: () => getAllAttemptsMock(),
    getSessionWithAttempts: (...args: unknown[]) => getSessionWithAttemptsMock(...args),
    completeSessionWithAttempts: (...args: unknown[]) => completeSessionWithAttemptsMock(...args),
    exportDatabaseBackup: () => exportDatabaseBackupMock(),
    importDatabaseBackup: (...args: unknown[]) => importDatabaseBackupMock(...args),
  };
});

vi.mock("@/platform/backup", () => ({
  exportJsonBackup: (...args: unknown[]) => exportJsonBackupMock(...args),
}));

vi.mock("@/platform/share", () => ({
  shareText: (...args: unknown[]) => shareTextMock(...args),
}));

async function renderAt(initialEntry: string) {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [initialEntry] }));
  const res = render(<RouterProvider router={router} />);
  await act(async () => {
    await router.load();
  });
  return { ...res, router };
}

function makeProblem(overrides: Partial<Problem> & { answer: Problem["answer"] }): Problem {
  return {
    id: "tables:1:tables-12x4:0",
    category: "tables",
    level: 1,
    problemType: "tables",
    prompt: "12 × 4",
    ...overrides,
  };
}

describe("Additional RTL coverage for Squared pages and components", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getActiveSessionMock.mockResolvedValue(null);
    getAllSessionsMock.mockResolvedValue([]);
    getAllAttemptsMock.mockResolvedValue([]);
    getSessionWithAttemptsMock.mockResolvedValue({ session: undefined, attempts: [] });
    useActiveSessionStore.getState().clearSession();
    useSettingsStore.getState().setOnboardingDone(true);
    useSettingsStore.getState().setTheme("light");
    useSettingsStore.getState().setHaptics(false);
    useSettingsStore.getState().setAutoAdvance(false);
    useSettingsStore.getState().setInstantCheck(false);
    useSettingsStore.getState().setDailyGoal(20);
    useSettingsStore.getState().setSelectedTables([]);
    useSettingsStore.setState({
      hydrated: true,
      lastConfig: null,
      levelByCategory: {},
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it("HomePage: handles recovery cover (Discard & Resume), All/None table toggle, and sheet options", async () => {
    const activeSess: SessionRecord = {
      id: "sess-recov",
      startedAt: Date.now() - 5000,
      endedAt: null,
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 10,
      timeLimitMs: null,
      status: "active",
    };
    getActiveSessionMock.mockResolvedValue({ session: activeSess, attemptCount: 3 });

    await renderAt("/");
    await screen.findByText("Unfinished sheet");

    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    await waitFor(() => expect(abandonSessionMock).toHaveBeenCalledWith("sess-recov"));

    // Toggle All / Clear in decade 11-19
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(useSettingsStore.getState().selectedTables).toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(useSettingsStore.getState().selectedTables).toHaveLength(0);

    // Switch decade tab to 21-29
    fireEvent.click(screen.getByRole("tab", { name: "21–29" }));
    expect(screen.getByRole("button", { name: "Table of 21" })).toBeInTheDocument();

    // Open sheet options and toggle Endless + custom stepper
    fireEvent.click(screen.getByRole("button", { name: /This sheet/i }));
    fireEvent.click(screen.getByRole("button", { name: "Endless" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(screen.getAllByText(/Endless/i).length).toBeGreaterThanOrEqual(2);
  });

  it("HomePage: Resume sheet navigates to /play/$sessionId", async () => {
    const activeSess: SessionRecord = {
      id: "sess-resume",
      startedAt: Date.now(),
      endedAt: null,
      category: "algebra",
      levels: [1],
      mode: "fixed",
      targetCount: 10,
      timeLimitMs: null,
      status: "active",
    };
    getActiveSessionMock.mockResolvedValue({ session: activeSess, attemptCount: 2 });

    const { router } = await renderAt("/");
    await screen.findByText("Unfinished sheet");
    fireEvent.click(screen.getByRole("button", { name: "Resume sheet" }));
    await waitFor(() => expect(abandonSessionMock).toHaveBeenCalledWith("sess-resume"));
    await waitFor(() => expect(router.state.location.pathname).toMatch(/^\/play\//));
  });

  it("PlayPage: renders missing session fallback and navigates home", async () => {
    const { router } = await renderAt("/play/missing-id");
    expect(screen.getByText("No open sheet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Back to Practise/i }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });

  it("PlayPage: handles wrong answer with worked steps, backspace, minus, skip, and confirm end", async () => {
    useActiveSessionStore.setState({
      session: {
        id: "sess-play-1",
        startedAt: Date.now(),
        endedAt: null,
        status: "active",
        category: "tables",
        levels: [1],
        mode: "fixed",
        targetCount: 3,
        timeLimitMs: null,
      },
      problems: [
        makeProblem({ prompt: "12 × 4", answer: { kind: "number", value: fraction(48) } }),
        makeProblem({
          id: "algebra:1:lin:1",
          category: "algebra",
          problemType: "linear",
          prompt: "Solve: 2x = 10",
          answer: { kind: "number", value: fraction(5) },
        }),
        makeProblem({ prompt: "13 × 5", answer: { kind: "number", value: fraction(65) } }),
      ],
      bank: [],
    });

    const { router } = await renderAt("/play/sess-play-1");

    // Type minus, 1, 2 -> backspace -> submit wrong ("-1")
    fireEvent.click(screen.getByRole("button", { name: "Minus" }));
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "Backspace" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Not quite");
    expect(screen.getByText("48")).toBeInTheDocument();

    // Advance via Next button in skip bar -> question 2
    fireEvent.click(screen.getByRole("button", { name: /^Next$/i }));
    await screen.findByText("Solve: 2x = 10");

    // Skip question 2 -> question 3
    fireEvent.click(screen.getByRole("button", { name: /Skip/i }));
    await screen.findByText("13 × 5");

    // Open End sheet cover -> Keep going -> open again -> confirm End sheet
    fireEvent.click(screen.getByRole("button", { name: "End sheet" }));
    expect(screen.getByText("End this sheet?")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Keep going" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "End sheet" }));
    fireEvent.click(screen.getAllByRole("button", { name: "End sheet" })[1]!);

    await waitFor(() => expect(completeSessionWithAttemptsMock).toHaveBeenCalledTimes(1));
    expect(completeSessionWithAttemptsMock.mock.calls[0]?.[0]).toBe("sess-play-1");
    expect(completeSessionWithAttemptsMock.mock.calls[0]?.[1]).toHaveLength(2);
    await waitFor(() => expect(router.state.location.pathname).toBe("/report/sess-play-1"));
  });

  it("PlayPage: handles timeout when timeLimitMs elapses and autoAdvance after correct", async () => {
    vi.useFakeTimers();
    useSettingsStore.setState({ hydrated: true, autoAdvance: true, haptics: false });
    useActiveSessionStore.setState({
      session: {
        id: "sess-timer",
        startedAt: Date.now(),
        endedAt: null,
        status: "active",
        category: "tables",
        levels: [1],
        mode: "fixed",
        targetCount: 2,
        timeLimitMs: 1000,
      },
      problems: [
        makeProblem({ prompt: "11 × 2", answer: { kind: "number", value: fraction(22) } }),
        makeProblem({ prompt: "11 × 3", answer: { kind: "number", value: fraction(33) } }),
      ],
      bank: [],
    });

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/play/sess-timer"] }));
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });
    act(() => {
      useSettingsStore.setState({ hydrated: true, autoAdvance: true, haptics: false });
    });

    // Advance past 1000ms limit -> Time's up
    await act(async () => {
      vi.advanceTimersByTime(1200);
    });
    expect(screen.getByText("Time's up")).toBeInTheDocument();

    // Advance to question 2, answer 33 -> autoAdvance triggers after 700ms
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    });
    expect(screen.getByText("11 × 3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(document.querySelector('[data-tone="ok"]')).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(750);
    });
    expect(completeSessionWithAttemptsMock).toHaveBeenCalledTimes(1);
  });

  it("ReportPage: handles missing session, Practise mistakes, and Share", async () => {
    getSessionWithAttemptsMock.mockResolvedValue({ session: undefined, attempts: [] });
    const { router } = await renderAt("/report/missing");
    await screen.findByText("Sheet not found");
    fireEvent.click(screen.getByRole("button", { name: /Back to Practise/i }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));

    const sess: SessionRecord = {
      id: "rep-1",
      startedAt: 1000,
      endedAt: 10_000,
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 2,
      timeLimitMs: null,
      status: "completed",
    };
    const atts: AttemptRecord[] = [
      {
        id: "r1",
        sessionId: "rep-1",
        problemId: "tables:1:tables-12x4:0",
        problemType: "tables",
        prompt: "12 × 4",
        expectedDisplay: "48",
        userInput: "48",
        result: "correct",
        timeMs: 1200,
        answeredAt: 2000,
        localDate: "2026-12-01",
      },
      {
        id: "r2",
        sessionId: "rep-1",
        problemId: "tables:1:tables-14x6:0",
        problemType: "tables",
        prompt: "14 × 6",
        expectedDisplay: "84",
        userInput: "82",
        result: "wrong",
        timeMs: 6500,
        answeredAt: 8500,
        localDate: "2026-12-01",
      },
    ];
    getSessionWithAttemptsMock.mockResolvedValue({ session: sess, attempts: atts });

    const reviewSpy = vi.fn().mockResolvedValue("sess-review");
    useActiveSessionStore.setState({ startReviewSession: reviewSpy });

    const r2 = await renderAt("/report/rep-1");
    await screen.findByText("Marked sheet");

    fireEvent.click(screen.getByRole("button", { name: /Share/i }));
    await waitFor(() => expect(shareTextMock).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /Review 1 mistake/i }));
    await waitFor(() => expect(reviewSpy).toHaveBeenCalledWith(sess, ["tables:1:tables-14x6:0"]));
    await waitFor(() => expect(r2.router.state.location.pathname).toBe("/play/sess-review"));
  });

  it("StatsPage: toggles calendar day breakdown and starts weak-sums drill", async () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, "0");
    const d = String(today.getDate()).padStart(2, "0");
    const todayIso = `${y}-${m}-${d}`;

    getAllSessionsMock.mockResolvedValue([
      {
        id: "st-s1",
        startedAt: Date.now() - 10_000,
        endedAt: Date.now(),
        category: "tables",
        levels: [1],
        mode: "fixed",
        targetCount: 2,
        timeLimitMs: null,
        status: "completed",
      },
    ]);
    getAllAttemptsMock.mockResolvedValue([
      {
        id: "st-a1",
        sessionId: "st-s1",
        problemId: "tables:1:tables-17x8:0",
        problemType: "tables",
        prompt: "17 × 8",
        expectedDisplay: "136",
        userInput: "136",
        result: "correct",
        timeMs: 5200,
        answeredAt: Date.now() - 2000,
        localDate: todayIso,
      },
      {
        id: "st-a2",
        sessionId: "st-s1",
        problemId: "tables:1:tables-17x8:0",
        problemType: "tables",
        prompt: "17 × 8",
        expectedDisplay: "136",
        userInput: "136",
        result: "correct",
        timeMs: 5400,
        answeredAt: Date.now() - 1000,
        localDate: todayIso,
      },
    ]);

    const weakSpy = vi.fn().mockResolvedValue("sess-weak");
    useActiveSessionStore.setState({ startWeakDrill: weakSpy });

    const { router } = await renderAt("/stats");
    await screen.findByText("Last 12 weeks");

    const dayBtn = screen.getByRole("button", { name: new RegExp(`${todayIso}: 2 answered`) });
    fireEvent.click(dayBtn);
    expect(dayBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/2 answered/)).toBeInTheDocument();

    fireEvent.click(dayBtn);
    expect(dayBtn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(screen.getByRole("button", { name: /Practise weak sums/i }));
    await waitFor(() => expect(weakSpy).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(router.state.location.pathname).toBe("/play/sess-weak"));
  });

  it("SettingsPage: exports/imports backup, toggles switches, and decreases daily goal", async () => {
    exportDatabaseBackupMock.mockResolvedValue({ version: 1, sessions: [], attempts: [] });
    importDatabaseBackupMock.mockResolvedValue({ sessionsCount: 2, attemptsCount: 5 });

    await renderAt("/settings");

    fireEvent.click(screen.getByRole("switch", { name: /Haptics/i }));
    expect(useSettingsStore.getState().haptics).toBe(true);

    fireEvent.click(screen.getByRole("switch", { name: /Auto-advance/i }));
    expect(useSettingsStore.getState().autoAdvance).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Decrease daily goal" }));
    expect(useSettingsStore.getState().dailyGoal).toBe(15);

    fireEvent.click(screen.getByRole("button", { name: /Export backup/i }));
    await waitFor(() => expect(exportJsonBackupMock).toHaveBeenCalledTimes(1));

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    const validFile = { text: async () => '{"version":1,"sessions":[],"attempts":[]}' } as File;
    fireEvent.change(fileInput, { target: { files: [validFile] } });
    await waitFor(() => expect(importDatabaseBackupMock).toHaveBeenCalledTimes(1));

    importDatabaseBackupMock.mockRejectedValueOnce(new Error("Invalid backup file format"));
    const badFile = { text: async () => "{bad" } as File;
    fireEvent.change(fileInput, { target: { files: [badFile] } });
    await waitFor(() => expect(importDatabaseBackupMock).toHaveBeenCalledTimes(2));
  });
});
