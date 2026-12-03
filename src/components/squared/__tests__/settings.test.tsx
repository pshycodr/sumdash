import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { APP_VERSION } from "@/constants/app";
import { HOLD_MS } from "@/constants/squared";
import { createAppRouter } from "@/router";
import { useSettingsStore } from "@/stores/settings";

const resetDatabaseMock = vi.fn().mockResolvedValue(undefined);
const exportDatabaseBackupMock = vi
  .fn()
  .mockResolvedValue({ version: 1, sessions: [], attempts: [] });

vi.mock("@/db", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/db")>();
  return {
    ...orig,
    resetDatabase: () => resetDatabaseMock(),
    exportDatabaseBackup: () => exportDatabaseBackupMock(),
  };
});

describe("Squared SettingsPage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetDatabaseMock.mockClear();
    useSettingsStore.setState({
      hydrated: true,
      theme: "light",
      haptics: true,
      autoAdvance: false,
      instantCheck: false,
      dailyGoal: 20,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it("updates paper theme, switches, daily goal, and renders APP_VERSION footer", async () => {
    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/settings"] }));
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });

    fireEvent.click(screen.getByRole("button", { name: "Night" }));
    expect(useSettingsStore.getState().theme).toBe("dark");

    fireEvent.click(screen.getByRole("switch", { name: /Instant check/i }));
    expect(useSettingsStore.getState().instantCheck).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Increase daily goal" }));
    expect(useSettingsStore.getState().dailyGoal).toBe(25);

    expect(screen.getByText(`Sumdash ${APP_VERSION}. Works offline.`)).toBeInTheDocument();
  });

  it("requires full 1200ms hold on HoldButton to erase", async () => {
    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/settings"] }));
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });

    const eraseBtn = screen.getByRole("button", { name: /Hold to erase all data/i });
    fireEvent.pointerDown(eraseBtn);
    act(() => {
      vi.advanceTimersByTime(HOLD_MS - 100);
    });
    fireEvent.pointerUp(eraseBtn);
    expect(resetDatabaseMock).not.toHaveBeenCalled();

    fireEvent.pointerDown(eraseBtn);
    await act(async () => {
      vi.advanceTimersByTime(HOLD_MS);
    });
    expect(resetDatabaseMock).toHaveBeenCalledTimes(1);
  });
});
