import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AttemptRecord, SessionRecord } from "@/db";
import { StatsPage } from "@/pages/StatsPage";

const sessionsMock = vi.fn<() => Promise<SessionRecord[]>>();
const attemptsMock = vi.fn<() => Promise<AttemptRecord[]>>();

vi.mock("@/db", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/db")>();
  return {
    ...orig,
    db: {
      ...orig.db,
      sessions: { toArray: () => sessionsMock() },
      attempts: { toArray: () => attemptsMock() },
    },
  };
});

function renderStats() {
  return render(
    <MemoryRouter initialEntries={["/stats"]}>
      <Routes>
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/" element={<div>Home</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Squared StatsPage (Progress)", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders empty state when no attempts exist", async () => {
    sessionsMock.mockResolvedValue([]);
    attemptsMock.mockResolvedValue([]);

    renderStats();
    await waitFor(() => expect(screen.getByText("No marked sheets yet.")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Open Practise" })).toBeInTheDocument();
  });

  it("renders calendar, day breakdown on tap, and subject/level rows", async () => {
    const today = new Date().toISOString().slice(0, 10);
    sessionsMock.mockResolvedValue([
      {
        id: "s1",
        startedAt: 1000,
        endedAt: 5000,
        status: "completed",
        category: "tables",
        levels: [1],
        mode: "fixed",
        targetCount: 1,
        timeLimitMs: null,
      },
    ]);
    attemptsMock.mockResolvedValue([
      {
        id: "a1",
        sessionId: "s1",
        problemId: "tables:1:tables-12x4:1",
        problemType: "tables_11_19",
        prompt: "12 × 4",
        expectedDisplay: "48",
        userInput: "48",
        result: "correct",
        timeMs: 1500,
        answeredAt: Date.now(),
        localDate: today,
      },
    ]);

    renderStats();
    await waitFor(() => expect(screen.getByText("By subject and level")).toBeInTheDocument());
    expect(screen.getByText("Tables")).toBeInTheDocument();

    const todayBtn = screen.getByRole("button", { name: new RegExp(`^${today}:`) });
    fireEvent.click(todayBtn);
    expect(screen.getByText(new RegExp(`${today} · 1 answered`))).toBeInTheDocument();
  });
});
