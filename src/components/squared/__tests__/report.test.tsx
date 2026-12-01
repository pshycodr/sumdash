import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AttemptRecord, SessionRecord } from "@/db";
import { ReportPage } from "@/pages/ReportPage";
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
  return render(
    <MemoryRouter initialEntries={[`/report/${id}`]}>
      <Routes>
        <Route path="/report/:sessionId" element={<ReportPage />} />
        <Route path="/play/:sessionId" element={<div>Play Screen</div>} />
        <Route path="/" element={<div>Home Screen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Squared ReportPage (Marked sheet)", () => {
  beforeEach(() => {
    getSessionWithAttemptsMock.mockReset();
    shareTextMock.mockClear();
  });

  afterEach(() => {
    cleanup();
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
});
