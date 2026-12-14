import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as bridge from "@/notifications/bridge";
import { GOAL_PROGRESS_NOTIFICATION_ID, stableNotificationId } from "@/notifications/channels";
import { adjustForQuietHours, build48HourSchedule } from "@/notifications/rules";
import {
  rescheduleAllNotifications,
  updateGoalProgressNotification,
} from "@/notifications/scheduler";
import type { NotificationMetaState, NotificationStatsSnapshot } from "@/notifications/types";
import * as notificationsPlatform from "@/platform/notifications";
import { cloneDefaultReminders, useReminderStore } from "@/stores/reminders";

function makeStats(overrides: Partial<NotificationStatsSnapshot> = {}): NotificationStatsSnapshot {
  return {
    todayAnswered: 5,
    dailyGoal: 20,
    currentStreak: 0,
    daysSinceLastSheet: 1,
    lastCategoryId: "tables",
    lastCategoryName: "Tables",
    lastCategoryGlyph: "×",
    weekAnswers: 40,
    weekAccuracyPct: 92,
    weekBestDayName: "Tuesday",
    weekAvgSec: 3.1,
    weekDelta: 10,
    weekDayBars: [20, 40, 10, 10, 20, 0, 15],
    weekBestDayIdx: 1,
    theme: "light",
    ...overrides,
  };
}

const DEFAULT_META: NotificationMetaState = {
  pausedTypes: {},
  everyOtherDay: false,
  ignoredNoticePending: false,
};

describe("notification rules & scheduler", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useReminderStore.setState({
      hydrated: true,
      ...cloneDefaultReminders(),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("moves quiet-hours triggers (21:30–07:00) to 7:00 am", () => {
    const late = new Date(2026, 11, 13, 22, 15, 0, 0).getTime();
    const adjustedLate = new Date(adjustForQuietHours(late));
    expect(adjustedLate.getDate()).toBe(14);
    expect(adjustedLate.getHours()).toBe(7);
    expect(adjustedLate.getMinutes()).toBe(0);

    const early = new Date(2026, 11, 13, 5, 30, 0, 0).getTime();
    const adjustedEarly = new Date(adjustForQuietHours(early));
    expect(adjustedEarly.getDate()).toBe(13);
    expect(adjustedEarly.getHours()).toBe(7);
    expect(adjustedEarly.getMinutes()).toBe(0);

    const daytime = new Date(2026, 11, 13, 19, 0, 0, 0).getTime();
    expect(adjustForQuietHours(daytime)).toBe(daytime);
  });

  it("schedules at most one of reminder, streak, question, back per day", () => {
    const now = new Date(2026, 11, 13, 9, 0, 0, 0).getTime();
    const settings = cloneDefaultReminders();
    settings.daily.on = true;
    const items = build48HourSchedule(settings, makeStats({ currentStreak: 5 }), DEFAULT_META, now);

    const dailySlotItems = items.filter((i) =>
      ["reminder", "streak", "question", "back"].includes(i.typeId),
    );
    expect(dailySlotItems.every((i) => i.typeId === "streak")).toBe(true);
    expect(dailySlotItems.length).toBeGreaterThanOrEqual(2);
    expect(dailySlotItems[0].chronometerWhen).toBeGreaterThan(now);
  });

  it("uses question of the day instead of reminder when enabled", () => {
    const now = new Date(2026, 11, 13, 9, 0, 0, 0).getTime();
    const settings = cloneDefaultReminders();
    settings.daily.on = true;
    settings.daily.question = true;

    const items = build48HourSchedule(settings, makeStats(), DEFAULT_META, now);
    const qItems = items.filter((i) => i.typeId === "question");
    const rItems = items.filter((i) => i.typeId === "reminder");

    expect(qItems.length).toBeGreaterThanOrEqual(1);
    expect(rItems.length).toBe(0);
    expect(qItems[0].actions.some((a) => a.id === "answer" && a.input === true)).toBe(true);
  });

  it("skips today's reminder and streak when today's goal is already done", () => {
    const now = new Date(2026, 11, 13, 9, 0, 0, 0).getTime();
    const settings = cloneDefaultReminders();
    settings.daily.on = true;
    const items = build48HourSchedule(
      settings,
      makeStats({ todayAnswered: 20, dailyGoal: 20, currentStreak: 5 }),
      DEFAULT_META,
      now,
    );

    const todayStr = "2026-12-13";
    const todayStreakId = stableNotificationId("streak", todayStr);
    const todayReminderId = stableNotificationId("reminder", todayStr);
    expect(items.some((i) => i.id === todayStreakId || i.id === todayReminderId)).toBe(false);
  });

  it("skips weekly summary when week had no practice", () => {
    const now = new Date(2026, 11, 13, 8, 0, 0, 0).getTime(); // Sunday
    const settings = cloneDefaultReminders();
    settings.week.on = true;

    const withPractice = build48HourSchedule(
      settings,
      makeStats({ weekAnswers: 15 }),
      DEFAULT_META,
      now,
    );
    expect(withPractice.some((i) => i.typeId === "week")).toBe(true);

    const noPractice = build48HourSchedule(
      settings,
      makeStats({ weekAnswers: 0 }),
      DEFAULT_META,
      now,
    );
    expect(noPractice.some((i) => i.typeId === "week")).toBe(false);
  });

  it("schedules come back at 3 days away when daily reminder is off", () => {
    const now = new Date(2026, 11, 13, 9, 0, 0, 0).getTime();
    const settings = cloneDefaultReminders();
    settings.daily.on = false;

    const items = build48HourSchedule(
      settings,
      makeStats({ daysSinceLastSheet: 3 }),
      DEFAULT_META,
      now,
    );
    expect(items.some((i) => i.typeId === "back")).toBe(true);
  });

  it("schedules nothing and cancels pending when permission is denied, then schedules when granted", async () => {
    const permSpy = vi
      .spyOn(notificationsPlatform, "checkReminderPermission")
      .mockResolvedValue("blocked");
    const cancelAllSpy = vi.spyOn(bridge, "nativeCancelAllScheduled").mockResolvedValue(undefined);
    const scheduleSpy = vi.spyOn(bridge, "nativeScheduleBatch").mockResolvedValue(undefined);

    await rescheduleAllNotifications("settings");

    expect(cancelAllSpy).toHaveBeenCalledTimes(1);
    expect(scheduleSpy).not.toHaveBeenCalled();

    permSpy.mockResolvedValue("granted");
    await rescheduleAllNotifications("settings");
    expect(scheduleSpy).toHaveBeenCalledTimes(1);
  });

  it("throttles goal progress updates to 2 seconds and cancels when goal is reached", async () => {
    vi.spyOn(notificationsPlatform, "checkReminderPermission").mockResolvedValue("granted");
    const showSpy = vi.spyOn(bridge, "nativeShowNow").mockResolvedValue(undefined);
    const cancelSpy = vi.spyOn(bridge, "nativeCancelIds").mockResolvedValue(undefined);

    vi.setSystemTime(new Date(2026, 11, 13, 12, 0, 0, 0));
    await updateGoalProgressNotification(5, 20);
    expect(showSpy).toHaveBeenCalledTimes(1);

    await updateGoalProgressNotification(6, 20);
    expect(showSpy).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(2000);
    expect(showSpy).toHaveBeenCalledTimes(2);

    await updateGoalProgressNotification(20, 20);
    expect(cancelSpy).toHaveBeenCalledWith([GOAL_PROGRESS_NOTIFICATION_ID]);
  });
});
