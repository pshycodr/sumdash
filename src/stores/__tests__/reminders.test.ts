import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cloneDefaultReminders,
  DEFAULT_REMINDERS,
  getReminderSettings,
  mergeReminderSettings,
  REMINDERS_CHANGED_EVENT,
  REMINDERS_INTRO_KEY,
  REMINDERS_POINTER_KEY,
  REMINDERS_STORAGE_KEY,
  useReminderStore,
} from "../reminders";

describe("reminders store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    useReminderStore.setState({
      hydrated: false,
      introDone: false,
      pointerVisible: false,
      ...cloneDefaultReminders(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    localStorage.clear();
  });

  it("provides DEFAULT_REMINDERS with only Goals and praise and Come back on", async () => {
    const settings = await getReminderSettings();
    expect(settings).toEqual(DEFAULT_REMINDERS);
    expect(settings.daily.on).toBe(false);
    expect(settings.progress.on).toBe(true);
    expect(settings.week.on).toBe(false);
    expect(settings.back.on).toBe(true);
    expect(settings.sugg.on).toBe(false);
  });

  it("persists changes under sumdash.reminders.v1 and restores them", async () => {
    await useReminderStore.getState().hydrate();
    useReminderStore.getState().setSwitch("daily.on", true);
    useReminderStore.getState().setTime("daily.mins", 8 * 60 + 15);
    await vi.advanceTimersByTimeAsync(350);

    const raw = localStorage.getItem(`CapacitorStorage.${REMINDERS_STORAGE_KEY}`);
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.daily.on).toBe(true);
    expect(parsed.daily.mins).toBe(8 * 60 + 15);

    useReminderStore.setState({
      hydrated: false,
      ...cloneDefaultReminders(),
    });
    const reloaded = await getReminderSettings();
    expect(reloaded.daily.on).toBe(true);
    expect(reloaded.daily.mins).toBe(8 * 60 + 15);
  });

  it("restores defaults when saved key is deleted", async () => {
    await useReminderStore.getState().hydrate();
    useReminderStore.getState().setTime("week.mins", 12 * 60);
    await vi.advanceTimersByTimeAsync(350);

    localStorage.removeItem(`CapacitorStorage.${REMINDERS_STORAGE_KEY}`);
    useReminderStore.setState({
      hydrated: false,
      ...cloneDefaultReminders(),
    });

    const reloaded = await getReminderSettings();
    expect(reloaded.week.mins).toBe(10 * 60);
  });

  it("merges new keys over an older saved object", () => {
    const olderSaved = {
      version: 1,
      daily: { on: true, mins: 450 },
      week: { on: true, day: 2 },
    };

    const merged = mergeReminderSettings(olderSaved);
    expect(merged.daily.on).toBe(true);
    expect(merged.daily.mins).toBe(450);
    expect(merged.daily.days).toEqual([1, 1, 1, 1, 1, 1, 1]);
    expect(merged.daily.streak).toBe(true);
    expect(merged.week.day).toBe(2);
    expect(merged.week.mins).toBe(10 * 60);
    expect(merged.sugg.tmins).toBe(16 * 60);
  });

  it("emits remindersChanged event debounced by 300 ms", async () => {
    const listener = vi.fn();
    window.addEventListener(REMINDERS_CHANGED_EVENT, listener);

    await useReminderStore.getState().hydrate();
    useReminderStore.getState().stepTime("daily.mins", 15);
    useReminderStore.getState().stepTime("daily.mins", 15);

    expect(listener).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(300);
    expect(listener).toHaveBeenCalledTimes(1);

    window.removeEventListener(REMINDERS_CHANGED_EVENT, listener);
  });

  it("persists intro and pointer flags under their keys", async () => {
    await useReminderStore.getState().markIntroDone();
    await useReminderStore.getState().setPointerVisible(true);

    expect(localStorage.getItem(`CapacitorStorage.${REMINDERS_INTRO_KEY}`)).toBe("true");
    expect(localStorage.getItem(`CapacitorStorage.${REMINDERS_POINTER_KEY}`)).toBe("true");

    await useReminderStore.getState().setPointerVisible(false);
    expect(localStorage.getItem(`CapacitorStorage.${REMINDERS_POINTER_KEY}`)).toBeNull();
  });
});
