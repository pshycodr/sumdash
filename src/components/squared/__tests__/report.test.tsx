import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttemptRecord, SessionRecord } from "@/db";
import { createAppRouter } from "@/router";
import { useActiveSessionStore } from "@/stores/session";

const getSessionWithAttemptsMock = vi.fn();
const shareTextMock = vi.fn().mockResolvedValue(true);

vi.mock("@/db", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/db")>();
  return {
    ...orig,
    getSessionWithAttempts: (...args: unknown[]) => getSessionWithAttemptsMock(...args),
  };
});

vi.mock("@/platform/share", () => ({
  shareText: (...args: unknown[]) => shareTextMock(...args),
}));

const sampleSession: SessionRecord = {
  id: "rep-1",
  startedAt: 1000,
  endedAt: 15000,
  status: "completed",
  category: "tables",
  levels: [1],
  mode: "fixed",
  targetCount: 2,
  timeLimitMs: null,
};

const sampleAttempts: AttemptRecord[] = [
  {
    id: "a1",
    sessionId: "rep-1",
    problemId: "tables:1:mul:1",
    problemType: "tables_11_19",
    prompt: "12 × 4",
    expectedDisplay: "48",
    userInput: "48",
    result: "correct",
    timeMs: 1800,
    answeredAt: 3000,
    localDate: "2026-12-01",
  },
  {
    id: "a2",
    sessionId: "rep-1",
    problemId: "tables:1:mul:2",
    problemType: "tables_11_19",
    prompt: "14 × 6",
    expectedDisplay: "84",
    userInput: "82",
    result: "wrong",
    timeMs: 3200,
    answeredAt: 7000,
    localDate: "2026-12-01",
  },
];

function renderReport(id = "rep-1") {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [`/report/${id}`] }));
  return render(<RouterProvider router={router} />);
}

describe("Squared ReportPage (Marked sheet)", () => {
  const origStartReview = useActiveSessionStore.getState().startReviewSession;
  const origStartNew = useActiveSessionStore.getState().startNewSession;

  beforeEach(() => {
    getSessionWithAttemptsMock.mockReset();
    shareTextMock.mockClear();
    useActiveSessionStore.setState({
      startReviewSession: origStartReview,
      startNewSession: origStartNew,
    });
  });

  afterEach(() => {
    cleanup();
    useActiveSessionStore.getState().clearSession();
    useActiveSessionStore.setState({
      startReviewSession: origStartReview,
      startNewSession: origStartNew,
    });
  });

  it("renders score, filter, bars, timing, and review mistakes", async () => {
    getSessionWithAttemptsMock.mockResolvedValue({
      session: sampleSession,
      attempts: sampleAttempts,
    });
    const reviewSpy = vi.fn().mockResolvedValue("rev-1");
    useActiveSessionStore.setState({ startReviewSession: reviewSpy });

    renderReport();

    await waitFor(() => expect(screen.getByText("Marked sheet")).toBeInTheDocument());
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("Time per question")).toBeInTheDocument();
    expect(screen.getByText("By question type")).toBeInTheDocument();

    // Filter to Mistakes 1
    fireEvent.click(screen.getByRole("button", { name: "Mistakes 1" }));
    expect(screen.queryByText(/12 × 4/)).not.toBeInTheDocument();
    expect(screen.getByText(/14 × 6/)).toBeInTheDocument();

    // Share
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    await waitFor(() => expect(shareTextMock).toHaveBeenCalledTimes(1));

    // Review mistakes
    fireEvent.click(screen.getByRole("button", { name: /Review 1 mistake/i }));
    await waitFor(() => expect(reviewSpy).toHaveBeenCalledWith(sampleSession, ["tables:1:mul:2"]));
  });

  it("renders empty and missing session states", async () => {
    getSessionWithAttemptsMock.mockResolvedValueOnce({
      session: sampleSession,
      attempts: [],
    });
    const { unmount } = renderReport();
    await waitFor(() => expect(screen.getByText("Nothing marked yet")).toBeInTheDocument());
    unmount();

    getSessionWithAttemptsMock.mockResolvedValueOnce({
      session: undefined,
      attempts: [],
    });
    renderReport("missing");
    await waitFor(() => expect(screen.getByText("Sheet not found")).toBeInTheDocument());
  });

  it("merges review round with all original questions and marks corrected-on-retry items distinctly", async () => {
    const origSession: SessionRecord = {
      id: "orig-1",
      startedAt: 1000,
      endedAt: 25000,
      status: "completed",
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 5,
      timeLimitMs: null,
    };
    const origAttempts: AttemptRecord[] = [
      {
        id: "o1",
        sessionId: "orig-1",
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
        id: "o2",
        sessionId: "orig-1",
        problemId: "tables:1:tables-13x3:0",
        problemType: "tables",
        prompt: "13 × 3",
        expectedDisplay: "39",
        userInput: "39",
        result: "correct",
        timeMs: 1400,
        answeredAt: 4000,
        localDate: "2026-12-01",
      },
      {
        id: "o3",
        sessionId: "orig-1",
        problemId: "tables:1:tables-11x7:0",
        problemType: "tables",
        prompt: "11 × 7",
        expectedDisplay: "77",
        userInput: "77",
        result: "correct",
        timeMs: 1100,
        answeredAt: 6000,
        localDate: "2026-12-01",
      },
      {
        id: "o4",
        sessionId: "orig-1",
        problemId: "tables:1:tables-14x6:0",
        problemType: "tables",
        prompt: "14 × 6",
        expectedDisplay: "84",
        userInput: "82",
        result: "wrong",
        timeMs: 2500,
        answeredAt: 9000,
        localDate: "2026-12-01",
      },
      {
        id: "o5",
        sessionId: "orig-1",
        problemId: "tables:1:tables-15x4:0",
        problemType: "tables",
        prompt: "15 × 4",
        expectedDisplay: "60",
        userInput: "55",
        result: "wrong",
        timeMs: 2800,
        answeredAt: 12000,
        localDate: "2026-12-01",
      },
    ];

    const reviewId = await useActiveSessionStore
      .getState()
      .startReviewSession(origSession, ["tables:1:tables-14x6:0", "tables:1:tables-15x4:0"]);

    const reviewSession: SessionRecord = {
      id: reviewId,
      startedAt: 30000,
      endedAt: 38000,
      status: "completed",
      category: "tables",
      levels: [1],
      mode: "fixed",
      targetCount: 2,
      timeLimitMs: null,
    };
    const reviewAttempts: AttemptRecord[] = [
      {
        id: "r1",
        sessionId: reviewId,
        problemId: "tables:1:tables-14x6:0",
        problemType: "tables",
        prompt: "14 × 6",
        expectedDisplay: "84",
        userInput: "84",
        result: "correct",
        timeMs: 1600,
        answeredAt: 32000,
        localDate: "2026-12-01",
      },
      {
        id: "r2",
        sessionId: reviewId,
        problemId: "tables:1:tables-15x4:0",
        problemType: "tables",
        prompt: "15 × 4",
        expectedDisplay: "60",
        userInput: "58",
        result: "wrong",
        timeMs: 2100,
        answeredAt: 36000,
        localDate: "2026-12-01",
      },
    ];

    getSessionWithAttemptsMock.mockImplementation(async (id: string) => {
      if (id === "orig-1") return { session: origSession, attempts: origAttempts };
      if (id === reviewId) return { session: reviewSession, attempts: reviewAttempts };
      return { session: undefined, attempts: [] };
    });

    const { container } = renderReport(reviewId);

    await waitFor(() => expect(screen.getByText("Marked sheet")).toBeInTheDocument());
    expect(screen.getByText("4/5")).toBeInTheDocument();
    expect(screen.getByText("80%")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All 5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mistakes 1" })).toBeInTheDocument();

    // All 5 original questions are rendered
    expect(screen.getByText(/12 × 4/)).toBeInTheDocument();
    expect(screen.getByText(/13 × 3/)).toBeInTheDocument();
    expect(screen.getByText(/11 × 7/)).toBeInTheDocument();
    expect(screen.getByText(/14 × 6/)).toBeInTheDocument();
    expect(screen.getByText(/15 × 4/)).toBeInTheDocument();

    // Corrected-on-retry item has distinct marker
    const correctedItems = container.querySelectorAll(".marked li[data-corrected]");
    expect(correctedItems).toHaveLength(1);
    expect(correctedItems[0]).toHaveTextContent("14 × 6");
    expect(correctedItems[0]).toHaveTextContent("Corrected on retry");
  });

  it("starts a new sheet with original session config (not review count) after a review round", async () => {
    const origConfig = {
      category: "bodmas" as const,
      level: 2,
      levelMode: "upTo" as const,
      mode: "fixed" as const,
      targetCount: 10,
      timeLimitMs: 30000,
    };
    const origId = await useActiveSessionStore.getState().startNewSession(origConfig);
    const origSession = useActiveSessionStore.getState().session!;

    const reviewId = await useActiveSessionStore
      .getState()
      .startReviewSession(origSession, ["bodmas:1:b1:1", "bodmas:2:b2:2"]);

    const reviewSession: SessionRecord = {
      id: reviewId,
      startedAt: 40000,
      endedAt: 45000,
      status: "completed",
      category: "bodmas",
      levels: [1, 2],
      mode: "fixed",
      targetCount: 2,
      timeLimitMs: 30000,
    };
    const reviewAttempts: AttemptRecord[] = [
      {
        id: "rb1",
        sessionId: reviewId,
        problemId: "bodmas:1:b1:1",
        problemType: "bodmas",
        prompt: "2 + 3 × 4",
        expectedDisplay: "14",
        userInput: "14",
        result: "correct",
        timeMs: 1500,
        answeredAt: 42000,
        localDate: "2026-12-01",
      },
      {
        id: "rb2",
        sessionId: reviewId,
        problemId: "bodmas:2:b2:2",
        problemType: "bodmas",
        prompt: "12 + 3 × (8 − 4)",
        expectedDisplay: "24",
        userInput: "24",
        result: "correct",
        timeMs: 1800,
        answeredAt: 44000,
        localDate: "2026-12-01",
      },
    ];

    getSessionWithAttemptsMock.mockImplementation(async (id: string) => {
      if (id === origId) return { session: origSession, attempts: [] };
      if (id === reviewId) return { session: reviewSession, attempts: reviewAttempts };
      return { session: undefined, attempts: [] };
    });

    const startNewSpy = vi.fn().mockResolvedValue("new-sheet-1");
    useActiveSessionStore.setState({ startNewSession: startNewSpy });

    renderReport(reviewId);

    await waitFor(() => expect(screen.getByText("Marked sheet")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "New sheet, same settings" }));

    await waitFor(() => expect(startNewSpy).toHaveBeenCalledWith(origConfig));
  });
});
