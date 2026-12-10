import { App as CapApp } from "@capacitor/app";
import {
  addDaysToLocalDate,
  completeSessionWithAttempts,
  createSession,
  getAllAttempts,
  getAllSessions,
  getLocalDateString,
  type AttemptRecord,
  type SessionRecord,
} from "@/db";
import { computeSessionReport, computeStreaks, groupAnsweredByDate } from "@/db/stats";
import { CATEGORIES, getCategoryMeta, type CategoryId } from "@/engine";
import { checkReminderPermission } from "@/platform/notifications";
import { getPref, setPref } from "@/platform/preferences";
import { getReminderSettings, REMINDERS_CHANGED_EVENT } from "@/stores/reminders";
import { useSettingsStore } from "@/stores/settings";
import {
  addNotificationActionListener,
  addQuestionAnsweredListener,
  nativeCancelAllScheduled,
  nativeCancelIds,
  nativeConsumeLaunchAction,
  nativeConsumePendingQuestionAnswers,
  nativeGetNotificationMeta,
  nativeScheduleBatch,
  nativeShowNow,
} from "./bridge";
import { GOAL_PROGRESS_NOTIFICATION_ID } from "./channels";
import {
  build48HourSchedule,
  buildGoalProgressPayload,
  buildGoalReachedPayload,
  buildLevelSuggestionPayload,
  buildMasteryPayload,
  buildMilestonePayload,
  buildPersonalBestPayload,
  canSendWeeklyLevelSuggestion,
} from "./rules";
import type { NotificationStatsSnapshot, PendingQuestionAnswer } from "./types";

const META_KEYS = {
  lastLevelSuggAt: "sumdash.notif.lastLevelSuggAt",
  lastBestDate: "sumdash.notif.lastBestDate",
  sentMilestones: "sumdash.notif.sentMilestones",
  masteredCategories: "sumdash.notif.masteredCategories",
} as const;

const DAY_NAMES_FULL = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const CATEGORY_GLYPH: Record<CategoryId, string> = {
  tables: "×",
  mixed: "÷",
  big: "101",
  bodmas: "( )",
  algebra: "x²",
};

const MILESTONE_NUMBERS = new Set([7, 30, 100, 365]);

let lastGoalUpdateMs = 0;
let goalThrottleTimer: ReturnType<typeof setTimeout> | null = null;
let initialized = false;
let isAppForeground = true;

async function buildStatsSnapshot(): Promise<NotificationStatsSnapshot> {
  const [sessions, attempts] = await Promise.all([getAllSessions(), getAllAttempts()]);
  const settingsState = useSettingsStore.getState();
  const today = getLocalDateString();
  const byDate = groupAnsweredByDate(attempts);
  const todayAnswered = byDate.get(today) ?? 0;
  const streaks = computeStreaks(attempts, settingsState.dailyGoal, today);

  const completedSessions = sessions.filter((s) => s.endedAt !== null);
  const lastSession = completedSessions[0];
  let daysSinceLastSheet: number | null = null;
  if (lastSession) {
    const diffMs = Date.now() - lastSession.startedAt;
    daysSinceLastSheet = Math.floor(diffMs / (24 * 60 * 60 * 1000));
  }

  const lastCategoryId: CategoryId = lastSession?.category ?? "tables";
  const catMeta = getCategoryMeta(lastCategoryId);

  let weekAnswers = 0;
  let weekCorrect = 0;
  let weekTimeSum = 0;
  let prevWeekAnswers = 0;
  const weekDayBars = [0, 0, 0, 0, 0, 0, 0];

  const todayDate = new Date();
  for (let i = 0; i < 7; i++) {
    const dStr = addDaysToLocalDate(today, -i);
    const count = byDate.get(dStr) ?? 0;
    weekAnswers += count;
    const d = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate() - i);
    const monIdx = (d.getDay() + 6) % 7;
    weekDayBars[monIdx] = Math.min(80, count * 2);
  }
  for (let i = 7; i < 14; i++) {
    const dStr = addDaysToLocalDate(today, -i);
    prevWeekAnswers += byDate.get(dStr) ?? 0;
  }

  const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
  for (const a of attempts) {
    if (a.answeredAt >= sevenDaysAgoMs && a.result !== "skipped") {
      if (a.result === "correct") weekCorrect++;
      weekTimeSum += a.timeMs;
    }
  }

  let bestIdx = 0;
  for (let i = 1; i < 7; i++) {
    if (weekDayBars[i] > weekDayBars[bestIdx]) bestIdx = i;
  }

  const weekAccuracyPct = weekAnswers > 0 ? Math.round((weekCorrect / weekAnswers) * 100) : 0;
  const weekAvgSec = weekAnswers > 0 ? weekTimeSum / weekAnswers / 1000 : 0;

  return {
    todayAnswered,
    dailyGoal: settingsState.dailyGoal,
    currentStreak: streaks.currentStreak,
    daysSinceLastSheet,
    lastCategoryId,
    lastCategoryName: catMeta.name,
    lastCategoryGlyph: CATEGORY_GLYPH[lastCategoryId] ?? "×",
    weekAnswers,
    weekAccuracyPct,
    weekBestDayName: DAY_NAMES_FULL[bestIdx],
    weekAvgSec,
    weekDelta: weekAnswers - prevWeekAnswers,
    weekDayBars,
    weekBestDayIdx: bestIdx,
    theme: settingsState.theme,
  };
}

export async function rescheduleAllNotifications(
  _reason: "appOpen" | "sheetFinished" | "settings" = "appOpen",
): Promise<void> {
  const permission = await checkReminderPermission();
  if (permission !== "granted") {
    await nativeCancelAllScheduled();
    return;
  }

  const [reminderSettings, stats, meta] = await Promise.all([
    getReminderSettings(),
    buildStatsSnapshot(),
    nativeGetNotificationMeta(),
  ]);

  await nativeCancelAllScheduled();
  const schedule = build48HourSchedule(reminderSettings, stats, meta, Date.now());
  await nativeScheduleBatch(schedule);
}

export async function updateGoalProgressNotification(
  answeredToday: number,
  dailyGoal: number,
): Promise<void> {
  const permission = await checkReminderPermission();
  if (permission !== "granted") return;

  const reminderSettings = await getReminderSettings();
  if (!reminderSettings.progress.on || !reminderSettings.progress.pinned) {
    await nativeCancelIds([GOAL_PROGRESS_NOTIFICATION_ID]);
    return;
  }

  if (answeredToday >= dailyGoal) {
    if (goalThrottleTimer) {
      clearTimeout(goalThrottleTimer);
      goalThrottleTimer = null;
    }
    await nativeCancelIds([GOAL_PROGRESS_NOTIFICATION_ID]);
    return;
  }

  const theme = useSettingsStore.getState().theme;
  const now = Date.now();
  const elapsed = now - lastGoalUpdateMs;

  if (elapsed >= 2000) {
    lastGoalUpdateMs = now;
    await nativeShowNow(buildGoalProgressPayload(answeredToday, dailyGoal, theme));
  } else if (!goalThrottleTimer) {
    goalThrottleTimer = setTimeout(() => {
      goalThrottleTimer = null;
      lastGoalUpdateMs = Date.now();
      void nativeShowNow(buildGoalProgressPayload(answeredToday, dailyGoal, theme));
    }, 2000 - elapsed);
  }
}

async function recordPendingQuestionAnswer(entry: PendingQuestionAnswer): Promise<void> {
  const category = (
    CATEGORIES.some((c) => c.id === entry.category) ? entry.category : "tables"
  ) as CategoryId;
  const sessionId = `qotd-${entry.answeredAt}`;
  await createSession({
    id: sessionId,
    category,
    levels: [entry.level || 1],
    mode: "fixed",
    targetCount: 1,
    timeLimitMs: null,
    startedAt: entry.answeredAt,
  });
  const attempt: AttemptRecord = {
    id: `${sessionId}-1`,
    sessionId,
    problemId: entry.problemId || sessionId,
    problemType: `${category}:L${entry.level || 1}`,
    prompt: entry.prompt,
    expectedDisplay: entry.expectedDisplay,
    userInput: entry.userInput,
    result: entry.isCorrect ? "correct" : "wrong",
    timeMs: 3000,
    answeredAt: entry.answeredAt,
    localDate: getLocalDateString(new Date(entry.answeredAt)),
  };
  await completeSessionWithAttempts(sessionId, [attempt], entry.answeredAt);
}

export async function syncPendingQuestionAnswers(): Promise<void> {
  const pending = await nativeConsumePendingQuestionAnswers();
  for (const entry of pending) {
    await recordPendingQuestionAnswer(entry);
  }
}

export async function handleSheetFinishedNotifications(
  session: SessionRecord,
  attempts: AttemptRecord[],
): Promise<void> {
  const permission = await checkReminderPermission();
  if (permission !== "granted") return;

  const [reminderSettings, stats] = await Promise.all([
    getReminderSettings(),
    buildStatsSnapshot(),
  ]);
  const today = getLocalDateString();
  const theme = useSettingsStore.getState().theme;
  const report = computeSessionReport(session, attempts);

  await nativeCancelIds([GOAL_PROGRESS_NOTIFICATION_ID]);

  if (
    !isAppForeground &&
    reminderSettings.progress.on &&
    reminderSettings.progress.reached &&
    stats.todayAnswered >= stats.dailyGoal
  ) {
    await nativeShowNow(
      buildGoalReachedPayload(
        stats.todayAnswered,
        stats.dailyGoal,
        stats.currentStreak,
        today,
        theme,
      ),
    );
  }

  if (
    reminderSettings.progress.on &&
    reminderSettings.progress.milestone &&
    MILESTONE_NUMBERS.has(stats.currentStreak)
  ) {
    const rawSent = await getPref(META_KEYS.sentMilestones);
    const sent = rawSent ? (JSON.parse(rawSent) as number[]) : [];
    if (!sent.includes(stats.currentStreak)) {
      sent.push(stats.currentStreak);
      await setPref(META_KEYS.sentMilestones, JSON.stringify(sent));
      await nativeShowNow(buildMilestonePayload(stats.currentStreak, today, theme));
    }
  }

  if (
    !isAppForeground &&
    reminderSettings.progress.on &&
    reminderSettings.progress.best &&
    report.totalAnswered >= 5 &&
    report.avgTimeMs > 0
  ) {
    const lastBestDate = await getPref(META_KEYS.lastBestDate);
    if (lastBestDate !== today) {
      const avgSec = report.avgTimeMs / 1000;
      const meta = getCategoryMeta(session.category);
      await setPref(META_KEYS.lastBestDate, today);
      await nativeShowNow(
        buildPersonalBestPayload(meta.name, avgSec, 0.3, today, session.category, theme),
      );
    }
  }

  if (
    reminderSettings.sugg.on &&
    reminderSettings.sugg.level &&
    report.totalPresented >= 20 &&
    report.correct >= 18
  ) {
    const rawLast = await getPref(META_KEYS.lastLevelSuggAt);
    const lastMs = rawLast ? Number(rawLast) : null;
    if (canSendWeeklyLevelSuggestion(lastMs, Date.now())) {
      const idx = CATEGORIES.findIndex((c) => c.id === session.category);
      const nextCat = CATEGORIES[(idx + 1) % CATEGORIES.length];
      await setPref(META_KEYS.lastLevelSuggAt, String(Date.now()));
      await nativeShowNow(
        buildLevelSuggestionPayload(
          report.correct,
          report.totalPresented,
          getCategoryMeta(session.category).name,
          nextCat.id,
          nextCat.name,
          CATEGORY_GLYPH[nextCat.id] ?? "x²",
          today,
          theme,
        ),
      );
    }
  }

  if (
    reminderSettings.progress.on &&
    reminderSettings.progress.mastery &&
    report.accuracy === 1 &&
    report.totalPresented >= 10
  ) {
    const rawMastered = await getPref(META_KEYS.masteredCategories);
    const mastered = rawMastered ? (JSON.parse(rawMastered) as string[]) : [];
    if (!mastered.includes(session.category)) {
      mastered.push(session.category);
      await setPref(META_KEYS.masteredCategories, JSON.stringify(mastered));
      const idx = CATEGORIES.findIndex((c) => c.id === session.category);
      const nextCat = CATEGORIES[(idx + 1) % CATEGORIES.length];
      await nativeShowNow(
        buildMasteryPayload(getCategoryMeta(session.category).name, nextCat.id, today, theme),
      );
    }
  }

  await rescheduleAllNotifications("sheetFinished");
}

export function initNotificationScheduler(onNavigate: (route: string) => void): () => void {
  if (initialized) return () => {};
  initialized = true;

  const handleRemindersChanged = () => {
    void rescheduleAllNotifications("settings");
  };
  window.addEventListener(REMINDERS_CHANGED_EVENT, handleRemindersChanged);

  void syncPendingQuestionAnswers().then(() => rescheduleAllNotifications("appOpen"));
  void nativeConsumeLaunchAction().then((action) => {
    if (action?.route) onNavigate(action.route);
  });

  const cleanups: Array<() => Promise<void> | void> = [];

  void addNotificationActionListener((action) => {
    if (action.route) onNavigate(action.route);
  }).then((handle) => {
    if (handle) cleanups.push(() => handle.remove());
  });

  void addQuestionAnsweredListener((entry) => {
    void recordPendingQuestionAnswer(entry).then(() => rescheduleAllNotifications("appOpen"));
  }).then((handle) => {
    if (handle) cleanups.push(() => handle.remove());
  });

  void CapApp.addListener("appStateChange", ({ isActive }) => {
    isAppForeground = isActive;
    if (isActive) {
      void syncPendingQuestionAnswers().then(() => rescheduleAllNotifications("appOpen"));
    }
  })
    .then((handle) => {
      cleanups.push(() => handle.remove());
    })
    .catch(() => undefined);

  return () => {
    initialized = false;
    window.removeEventListener(REMINDERS_CHANGED_EVENT, handleRemindersChanged);
    for (const fn of cleanups) {
      void fn();
    }
  };
}
