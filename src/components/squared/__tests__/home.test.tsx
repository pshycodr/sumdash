import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HomePage } from "@/pages/HomePage";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

vi.mock("@/db", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/db")>();
  return {
    ...orig,
    getActiveSession: vi.fn().mockResolvedValue(undefined),
    abandonSession: vi.fn().mockResolvedValue(undefined),
    db: {
      ...orig.db,
      attempts: {
        toArray: vi.fn().mockResolvedValue([]),
      },
    },
  };
});

function renderHome() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/play/:sessionId" element={<div>Play Screen</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Squared HomePage & Sheet Options", () => {
  beforeEach(() => {
    useSettingsStore.setState({
      hydrated: true,
      onboardingDone: true,
      dailyGoal: 20,
      lastConfig: null,
      levelByCategory: {},
      selectedTables: [],
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders Tables grid 2..10, allows column picking, and starts sheet", async () => {
    const startSpy = vi.fn().mockResolvedValue("sess-new");
    useActiveSessionStore.setState({ startNewSession: startSpy });

    renderHome();

    expect(screen.getByRole("button", { name: "Table of 11" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Table of 19" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Table of 14" }));
    expect(screen.getByRole("button", { name: "Table of 14" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    fireEvent.click(screen.getByRole("button", { name: /Start sheet/i }));
    await waitFor(() =>
      expect(startSpy).toHaveBeenCalledWith(
        expect.objectContaining({ category: "tables", tables: [14] }),
      ),
    );
  });

  it("switches subjects, shows level mode under level rows, and edits sheet options", () => {
    renderHome();

    fireEvent.click(screen.getByRole("tab", { name: "Algebra" }));
    fireEvent.click(screen.getByRole("button", { name: /Medium/i }));

    expect(screen.getByRole("button", { name: "This level only" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Up to this level" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /This sheet/i }));
    fireEvent.click(screen.getByRole("button", { name: "50" }));
    fireEvent.click(screen.getByRole("button", { name: "20s" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    expect(screen.getByText("50 sums")).toBeInTheDocument();
    expect(screen.getByText(/20s each/)).toBeInTheDocument();
  });

  it("shows onboarding cover when onboardingDone is false", () => {
    useSettingsStore.setState({ onboardingDone: false });
    renderHome();
    expect(screen.getByText("Welcome to Sumdash")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Get started" }));
    expect(useSettingsStore.getState().onboardingDone).toBe(true);
  });
});
