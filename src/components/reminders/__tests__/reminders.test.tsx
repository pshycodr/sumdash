import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PermissionBanner } from "@/components/reminders/PermissionBanner";
import { RemindersIntroModal } from "@/components/reminders/RemindersIntroModal";
import * as notificationsPlatform from "@/platform/notifications";
import { createAppRouter } from "@/router";
import { cloneDefaultReminders, useReminderStore } from "@/stores/reminders";
import { useSettingsStore } from "@/stores/settings";

describe("Reminders pages & first-run flow", () => {
  beforeEach(() => {
    localStorage.clear();
    useReminderStore.setState({
      hydrated: true,
      introDone: true,
      pointerVisible: false,
      ...cloneDefaultReminders(),
    });
    useSettingsStore.setState({
      hydrated: true,
      onboardingDone: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    localStorage.clear();
  });

  it("renders RemindersListPage with defaults and never uses the word notifications", async () => {
    vi.spyOn(notificationsPlatform, "isAndroid12OrOlder").mockResolvedValue(false);
    vi.spyOn(notificationsPlatform, "checkReminderPermission").mockResolvedValue("not_asked");

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/reminders"] }));
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });

    expect(screen.getByText("Daily reminder")).toBeInTheDocument();
    expect(screen.getByText("5 of 5 on")).toBeInTheDocument();
    expect(screen.getByText("After 3 and 10 days away")).toBeInTheDocument();
    expect(
      screen.getByText("Quiet hours 9:30 pm to 7 am. At most one reminder a day."),
    ).toBeInTheDocument();
    expect(document.body.textContent?.toLowerCase()).not.toContain("notification");
  });

  it("toggles DailyReminderPage group open/closed, wraps time at midnight, and marks closed group inert", async () => {
    vi.spyOn(notificationsPlatform, "isAndroid12OrOlder").mockResolvedValue(false);
    vi.spyOn(notificationsPlatform, "checkReminderPermission").mockResolvedValue("granted");

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/reminders/daily"] }));
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });

    const mainSwitch = screen.getByRole("switch", { name: "Daily reminder" });
    expect(mainSwitch).toHaveAttribute("aria-checked", "false");

    const group = document.querySelector('[data-xo="daily.on"]') as HTMLElement;
    expect(group).not.toHaveAttribute("data-open");
    expect(group.querySelector(".rem-xo__in")).toHaveAttribute("inert");

    fireEvent.click(mainSwitch);
    expect(mainSwitch).toHaveAttribute("aria-checked", "true");
    expect(group).toHaveAttribute("data-open");
    expect(group.querySelector(".rem-xo__in")).not.toHaveAttribute("inert");

    act(() => {
      useReminderStore.getState().setTime("daily.mins", 0);
    });
    const earlierBtns = screen.getAllByRole("button", { name: "Earlier" });
    fireEvent.click(earlierBtns[0]);
    expect(screen.getByText("11:45 pm")).toBeInTheDocument();
    expect(screen.getByText("Remind me at 11:45 pm")).toBeInTheDocument();

    const mondayChip = screen.getByRole("button", { name: "Monday" });
    expect(mondayChip).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(mondayChip);
    expect(mondayChip).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(mainSwitch);
    expect(mainSwitch).toHaveAttribute("aria-checked", "false");
    fireEvent.click(mainSwitch);
    expect(useReminderStore.getState().daily.mins).toBe(23 * 60 + 45);
  });

  it("renders all three PermissionBanner states and opens Android settings when blocked", () => {
    const onAllow = vi.fn();
    const onOpenSettings = vi.fn();

    const { rerender } = render(
      <PermissionBanner permission="not_asked" onAllow={onAllow} onOpenSettings={onOpenSettings} />,
    );
    expect(screen.getByText("Reminders start after you allow them.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    expect(onAllow).toHaveBeenCalledTimes(1);

    rerender(
      <PermissionBanner
        permission="denied_once"
        onAllow={onAllow}
        onOpenSettings={onOpenSettings}
      />,
    );
    expect(screen.getByText("Reminders are off. Allow them to get any.")).toBeInTheDocument();

    rerender(
      <PermissionBanner permission="blocked" onAllow={onAllow} onOpenSettings={onOpenSettings} />,
    );
    expect(screen.getByText("Reminders are blocked in Android settings.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Open settings" }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it("focuses Set up reminders when RemindersIntroModal opens", () => {
    render(<RemindersIntroModal open={true} onSetup={vi.fn()} onLater={vi.fn()} />);
    const setupBtn = screen.getByRole("button", { name: "Set up reminders" });
    expect(document.activeElement).toBe(setupBtn);
  });

  it("shows setup mode with Done button and no back arrow or banner", async () => {
    vi.spyOn(notificationsPlatform, "isAndroid12OrOlder").mockResolvedValue(true);
    vi.spyOn(notificationsPlatform, "checkReminderPermission").mockResolvedValue("granted");

    const router = createAppRouter(
      createMemoryHistory({ initialEntries: ["/reminders?setup=true"] }),
    );
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });

    expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Done" })).toBeInTheDocument();
    expect(screen.queryByText(/Reminders start after/i)).not.toBeInTheDocument();
  });

  it("updates SettingsPage status line from permission state", async () => {
    vi.spyOn(notificationsPlatform, "isAndroid12OrOlder").mockResolvedValue(false);
    vi.spyOn(notificationsPlatform, "checkReminderPermission").mockResolvedValue("blocked");

    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/settings"] }));
    render(<RouterProvider router={router} />);
    await act(async () => {
      await router.load();
    });

    await waitFor(() => {
      expect(screen.getByText("Off in Android settings")).toBeInTheDocument();
    });
  });
});
