import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAppRouter } from "@/router";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

async function renderSetup(categoryId = "algebra") {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [`/setup/${categoryId}`] }));
  const res = render(<RouterProvider router={router} />);
  await act(async () => {
    await router.load();
  });
  return { ...res, router };
}

describe("SetupPage", () => {
  beforeEach(() => {
    useSettingsStore.setState({
      hydrated: true,
      lastConfig: null,
    });
  });

  afterEach(() => {
    cleanup();
  });

  it("configures level, mode, custom count, time limit and starts practice", async () => {
    const startSpy = vi.fn().mockResolvedValue("sess-setup-1");
    useActiveSessionStore.setState({ startNewSession: startSpy });

    const { router } = await renderSetup("algebra");

    expect(screen.getByRole("heading", { name: "Algebra" })).toBeInTheDocument();

    // Select level 2 ("Medium") -> reveals levelMode toggle
    fireEvent.click(screen.getByRole("button", { name: /Medium/i }));
    fireEvent.click(screen.getByRole("button", { name: "Up to this level" }));

    // Toggle Endless then back to Fixed count
    fireEvent.click(screen.getByRole("button", { name: "Endless" }));
    expect(screen.queryByPlaceholderText("Custom count (1–500)")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fixed count" }));

    // Preset then custom count
    fireEvent.click(screen.getByRole("button", { name: "50" }));
    fireEvent.change(screen.getByPlaceholderText("Custom count (1–500)"), {
      target: { value: "35" },
    });

    // Time limit
    fireEvent.click(screen.getByRole("button", { name: "20s" }));

    // Start Practice
    fireEvent.click(screen.getByRole("button", { name: /Start Practice/i }));

    await waitFor(() =>
      expect(startSpy).toHaveBeenCalledWith({
        category: "algebra",
        level: 2,
        levelMode: "upTo",
        mode: "fixed",
        targetCount: 35,
        timeLimitMs: 20_000,
      }),
    );

    await waitFor(() => expect(router.state.location.pathname).toBe("/play/sess-setup-1"));
  });

  it("hydrates from matching lastConfig and navigates back home", async () => {
    useSettingsStore.setState({
      hydrated: true,
      lastConfig: {
        category: "bodmas",
        level: 3,
        levelMode: "upTo",
        mode: "fixed",
        targetCount: 42,
        timeLimitMs: 30_000,
      },
    });

    const { router } = await renderSetup("bodmas");
    expect(screen.getByPlaceholderText("Custom count (1–500)")).toHaveValue(42);

    fireEvent.click(screen.getByRole("button", { name: "Back to home" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });
});
