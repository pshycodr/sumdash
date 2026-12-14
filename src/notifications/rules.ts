import { formatAnswer, generateProblem, type CategoryId, type Problem } from "@/engine";
import type { ReminderSettings } from "@/stores/reminders";
import { GOAL_PROGRESS_NOTIFICATION_ID, stableNotificationId, TILE_STYLE } from "./channels";
import type {
  NotificationMetaState,
  NotificationPayload,
  NotificationStatsSnapshot,
  NotificationTypeId,
} from "./types";

export const QUIET_START_MINS = 21 * 60 + 30;
export const QUIET_END_MINS = 7 * 60;
const FORTY_EIGHT_HOURS_MS = 48 * 60 * 60 * 1000;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const ONE_WEEK_MS = 7 * ONE_DAY_MS;

export const MENTAL_TRICKS = [
  {
    title: "Square any number ending in 5",
    body: "35² in 2 steps: multiply 3 × (3 + 1) = 12, then square 5² = 25, join them → 1225.",
    expr: "35²",
    step1: "1) 3 × (3+1) = 12",
    step1Val: "",
    step2: "2) 5² = 25 → join",
    answer: "1225",
    category: "tables",
  },
  {
    title: "Multiply any 2-digit number by 11",
    body: "43 × 11: add the digits 4 + 3 = 7, then place 7 between 4 and 3 → 473.",
    expr: "43 × 11",
    step1: "1) 4 + 3 = 7",
    step1Val: "",
    step2: "2) put 7 in 4_3",
    answer: "473",
    category: "tables",
  },
  {
    title: "Multiply by 5 fast",
    body: "68 × 5: halve 68 ÷ 2 = 34, then multiply 34 × 10 → 340.",
    expr: "68 × 5",
    step1: "1) 68 ÷ 2 = 34",
    step1Val: "",
    step2: "2) 34 × 10",
    answer: "340",
    category: "mixed",
  },
  {
    title: "Double and halve trick",
    body: "16 × 25: divide 16 ÷ 4 = 4, multiply 25 × 4 = 100, then 4 × 100 → 400.",
    expr: "16 × 25",
    step1: "1) 16 ÷ 4 = 4",
    step1Val: "",
    step2: "2) 4 × (25×4)",
    answer: "400",
    category: "big",
  },
] as const;

export function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getMondayDayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function adjustForQuietHours(triggerMs: number): number {
  const d = new Date(triggerMs);
  const mins = d.getHours() * 60 + d.getMinutes();
  if (mins >= QUIET_START_MINS) {
    d.setDate(d.getDate() + 1);
    d.setHours(7, 0, 0, 0);
    return d.getTime();
  }
  if (mins < QUIET_END_MINS) {
    d.setHours(7, 0, 0, 0);
    return d.getTime();
  }
  return triggerMs;
}

function localTimeOnDay(baseDate: Date, minsFromMidnight: number): number {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), 0, 0, 0, 0);
  d.setMinutes(minsFromMidnight);
  return d.getTime();
}

function endOfDayMs(baseDate: Date): number {
  return new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate(),
    23,
    59,
    59,
    999,
  ).getTime();
}

function isPaused(typeId: NotificationTypeId, meta: NotificationMetaState, nowMs: number): boolean {
  const until = meta.pausedTypes[typeId];
  return typeof until === "number" && until > nowMs;
}

export function generateDailyQuestionProblem(dateKey: string): Problem {
  const seed = Number.parseInt(dateKey.replaceAll("-", ""), 10) || 20261213;
  return generateProblem("tables", 2, seed);
}

export function build48HourSchedule(
  settings: ReminderSettings,
  stats: NotificationStatsSnapshot,
  meta: NotificationMetaState,
  nowMs: number,
  questionFactory: (dateKey: string) => Problem = generateDailyQuestionProblem,
): NotificationPayload[] {
  const windowEnd = nowMs + FORTY_EIGHT_HOURS_MS;
  const items: NotificationPayload[] = [];
  const dailySlotUsedForDate = new Set<string>();
  const seenIds = new Set<number>();

  const pushIfValid = (payload: NotificationPayload) => {
    const t = payload.triggerAtMs;
    if (typeof t !== "number" || t <= nowMs || t > windowEnd) return;
    if (seenIds.has(payload.id)) return;
    seenIds.add(payload.id);
    items.push(payload);
  };

  const base = new Date(nowMs);

  for (let dayOffset = 0; dayOffset <= 2; dayOffset++) {
    const dayDate = new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset);
    const dateKey = toLocalDateKey(dayDate);
    const monIdx = getMondayDayIndex(dayDate);
    const isToday = dayOffset === 0;
    const goalDoneToday = isToday && stats.todayAnswered >= stats.dailyGoal;

    const remaining = isToday
      ? Math.max(0, stats.dailyGoal - stats.todayAnswered)
      : stats.dailyGoal;

    if (!dailySlotUsedForDate.has(dateKey)) {
      if (
        settings.daily.on &&
        settings.daily.streak &&
        stats.currentStreak >= 3 &&
        !goalDoneToday
      ) {
        const triggerAtMs = adjustForQuietHours(localTimeOnDay(dayDate, settings.daily.smins));
        const triggerKey = toLocalDateKey(new Date(triggerAtMs));
        if (
          !dailySlotUsedForDate.has(triggerKey) &&
          triggerAtMs > nowMs &&
          triggerAtMs <= windowEnd
        ) {
          dailySlotUsedForDate.add(triggerKey);
          pushIfValid({
            id: stableNotificationId("streak", triggerKey),
            typeId: "streak",
            title: `Your ${stats.currentStreak} day streak ends at midnight`,
            body: "One sheet keeps it going. It takes about 2 minutes.",
            triggerAtMs,
            tileStyle: TILE_STYLE.streak,
            tileText: String(stats.currentStreak),
            route: "/",
            theme: stats.theme,
            chronometerWhen: endOfDayMs(new Date(triggerAtMs)),
            actions: [
              { id: "practice", title: "Practice now", route: "/" },
              { id: "remind_later", title: "Remind me later", background: true },
            ],
            data: {
              streak: stats.currentStreak,
              countdown: "2:00:00",
              progress: Math.min(
                0.95,
                Math.max(0.15, stats.todayAnswered / Math.max(1, stats.dailyGoal)),
              ),
            },
          });
        }
      } else if (
        settings.daily.on &&
        !goalDoneToday &&
        settings.daily.days[monIdx] === 1 &&
        (!meta.everyOtherDay || dayOffset % 2 === 0)
      ) {
        const triggerAtMs = adjustForQuietHours(localTimeOnDay(dayDate, settings.daily.mins));
        const triggerKey = toLocalDateKey(new Date(triggerAtMs));
        if (
          !dailySlotUsedForDate.has(triggerKey) &&
          triggerAtMs > nowMs &&
          triggerAtMs <= windowEnd
        ) {
          dailySlotUsedForDate.add(triggerKey);
          if (settings.daily.question) {
            const problem = questionFactory(triggerKey);
            const expectedDisplay = formatAnswer(problem.answer);
            pushIfValid({
              id: stableNotificationId("question", triggerKey),
              typeId: "question",
              title: `${problem.prompt} = ?`,
              body: "Answer from here. It counts for today's goal.",
              triggerAtMs,
              tileStyle: TILE_STYLE.question,
              tileText: "?",
              route: "/",
              theme: stats.theme,
              actions: [
                { id: "answer", title: "Answer", input: true, background: true },
                { id: "open", title: "Open app", route: "/" },
              ],
              data: {
                problemId: problem.id,
                category: problem.category,
                level: problem.level,
                prompt: problem.prompt,
                answer: expectedDisplay,
                expectedDisplay,
              },
            });
          } else {
            pushIfValid({
              id: stableNotificationId("reminder", triggerKey),
              typeId: "reminder",
              title: `Time for your ${stats.lastCategoryName.toLowerCase()}`,
              body:
                remaining > 0
                  ? `10 questions, about 2 minutes. You are ${remaining} answers short of today's goal.`
                  : "10 questions, about 2 minutes.",
              triggerAtMs,
              tileStyle: TILE_STYLE.reminder,
              tileText: stats.lastCategoryGlyph,
              route: `/setup/${stats.lastCategoryId}`,
              category: stats.lastCategoryId,
              theme: stats.theme,
              actions: [
                { id: "start", title: "Start", route: `/setup/${stats.lastCategoryId}` },
                { id: "later", title: "Later", background: true },
              ],
              data: {
                glyph: stats.lastCategoryGlyph,
                posterTitle: stats.lastCategoryName,
                remaining,
              },
            });
          }
        }
      } else if (
        settings.back.on &&
        isToday &&
        (stats.daysSinceLastSheet === 3 || stats.daysSinceLastSheet === 10)
      ) {
        const triggerAtMs = adjustForQuietHours(localTimeOnDay(dayDate, 18 * 60 + 30));
        const triggerKey = toLocalDateKey(new Date(triggerAtMs));
        if (
          !dailySlotUsedForDate.has(triggerKey) &&
          triggerAtMs > nowMs &&
          triggerAtMs <= windowEnd
        ) {
          dailySlotUsedForDate.add(triggerKey);
          pushIfValid({
            id: stableNotificationId("back", triggerKey),
            typeId: "back",
            title: "Your tables are waiting",
            body: `${stats.daysSinceLastSheet} days since your last sheet. A 2 minute sheet gets you going.`,
            triggerAtMs,
            tileStyle: TILE_STYLE.back,
            tileText: `${stats.daysSinceLastSheet}d`,
            route: "/",
            theme: stats.theme,
            actions: [{ id: "start", title: "Start", route: "/" }],
            data: { daysAway: stats.daysSinceLastSheet },
          });
        }
      }
    }

    if (settings.week.on && stats.weekAnswers > 0 && monIdx === settings.week.day) {
      const triggerAtMs = adjustForQuietHours(localTimeOnDay(dayDate, settings.week.mins));
      const triggerKey = toLocalDateKey(new Date(triggerAtMs));
      pushIfValid({
        id: stableNotificationId("week", triggerKey),
        typeId: "week",
        title: `Your week: ${stats.weekAnswers} answers, ${stats.weekAccuracyPct}% right`,
        body: `Best day was ${stats.weekBestDayName}. Average time ${stats.weekAvgSec.toFixed(1)} s.`,
        triggerAtMs,
        tileStyle: TILE_STYLE.week,
        tileText: String(stats.weekAnswers),
        route: "/stats",
        theme: stats.theme,
        actions: [{ id: "stats", title: "Open stats", route: "/stats" }],
        data: {
          answers: stats.weekAnswers,
          accuracy: stats.weekAccuracyPct,
          delta: stats.weekDelta,
          bars: stats.weekDayBars,
          bestIdx: stats.weekBestDayIdx,
        },
      });
    }

    if (settings.sugg.on && settings.sugg.trick && !isPaused("trick", meta, nowMs)) {
      const triggerAtMs = adjustForQuietHours(localTimeOnDay(dayDate, settings.sugg.tmins));
      const triggerKey = toLocalDateKey(new Date(triggerAtMs));
      const trickIdx = Math.abs(dayDate.getDate() + dayDate.getMonth()) % MENTAL_TRICKS.length;
      const trick = MENTAL_TRICKS[trickIdx];
      pushIfValid({
        id: stableNotificationId("trick", triggerKey),
        typeId: "trick",
        title: trick.title,
        body: trick.body,
        triggerAtMs,
        tileStyle: TILE_STYLE.trick,
        tileText: "²",
        route: `/setup/${trick.category}`,
        category: trick.category,
        theme: stats.theme,
        actions: [{ id: "try", title: "Try one", route: `/setup/${trick.category}` }],
        data: {
          trickExpr: trick.expr,
          trickStep1: trick.step1,
          trickStep1Val: trick.step1Val,
          trickStep2: trick.step2,
          trickAnswer: trick.answer,
        },
      });
    }
  }

  return items;
}

export function buildGoalProgressPayload(
  answered: number,
  goal: number,
  theme: "light" | "dark" | "system",
): NotificationPayload {
  const remaining = Math.max(0, goal - answered);
  return {
    id: GOAL_PROGRESS_NOTIFICATION_ID,
    typeId: "goal",
    title: `Today's goal: ${answered} of ${goal}`,
    body: remaining === 1 ? "1 answer to go." : `${remaining} answers to go.`,
    tileStyle: TILE_STYLE.goal,
    tileText: String(answered),
    route: "/",
    theme,
    ongoing: true,
    onlyAlertOnce: true,
    actions: [{ id: "practice", title: "Practice", route: "/" }],
    data: { answered, goal },
  };
}

export function buildGoalReachedPayload(
  answered: number,
  goal: number,
  streak: number,
  dateKey: string,
  theme: "light" | "dark" | "system",
): NotificationPayload {
  return {
    id: stableNotificationId("done", dateKey),
    typeId: "done",
    title: `Goal done: ${answered} of ${goal}`,
    body: `Today counts toward your streak. ${streak} days.`,
    tileStyle: TILE_STYLE.done,
    tileText: "✓",
    route: "/stats",
    theme,
    actions: [{ id: "stats", title: "See stats", route: "/stats" }],
    data: { answered, goal, streak },
  };
}

export function buildMilestonePayload(
  streak: number,
  dateKey: string,
  theme: "light" | "dark" | "system",
): NotificationPayload {
  return {
    id: stableNotificationId("milestone", dateKey),
    typeId: "milestone",
    title: `${streak} days in a row`,
    body: "Consistent daily practice keeps your speed sharp.",
    tileStyle: TILE_STYLE.milestone,
    tileText: String(streak),
    route: "/stats",
    theme,
    actions: [
      { id: "share", title: "Share", background: true },
      { id: "stats", title: "See stats", route: "/stats" },
    ],
    data: { streak, posterSub: `${streak} day practice streak` },
  };
}

export function buildPersonalBestPayload(
  categoryName: string,
  bestSec: number,
  deltaSec: number,
  dateKey: string,
  categoryId: CategoryId,
  theme: "light" | "dark" | "system",
): NotificationPayload {
  return {
    id: stableNotificationId("best", dateKey),
    typeId: "best",
    title: `New best time: ${bestSec.toFixed(1)} s`,
    body: `${categoryName}. ${deltaSec.toFixed(1)} s faster than your usual.`,
    tileStyle: TILE_STYLE.best,
    tileText: bestSec.toFixed(1),
    route: `/setup/${categoryId}`,
    category: categoryId,
    theme,
    actions: [{ id: "again", title: "Practice again", route: `/setup/${categoryId}` }],
    data: { categoryName, bestSec: bestSec.toFixed(1) },
  };
}

export function buildLevelSuggestionPayload(
  correct: number,
  total: number,
  currentName: string,
  nextCategoryId: CategoryId,
  nextName: string,
  glyph: string,
  dateKey: string,
  theme: "light" | "dark" | "system",
): NotificationPayload {
  return {
    id: stableNotificationId("level", dateKey),
    typeId: "level",
    title: `Ready for ${nextName}?`,
    body: `You got ${correct} of ${total} right on ${currentName}. Try the next level.`,
    tileStyle: TILE_STYLE.level,
    tileText: glyph,
    route: `/setup/${nextCategoryId}`,
    category: nextCategoryId,
    theme,
    actions: [
      { id: "try", title: "Try it", route: `/setup/${nextCategoryId}` },
      { id: "not_now", title: "Not now", background: true },
    ],
    data: {
      glyph,
      scoreText: `${correct} of ${total} right`,
      nextCategory: nextName,
    },
  };
}

export function buildMasteryPayload(
  categoryName: string,
  nextCategoryId: CategoryId,
  dateKey: string,
  theme: "light" | "dark" | "system",
): NotificationPayload {
  return {
    id: stableNotificationId("master", dateKey),
    typeId: "master",
    title: `${categoryName} mastered`,
    body: "100% accuracy and speed across this subject.",
    tileStyle: TILE_STYLE.master,
    tileText: "★",
    route: `/setup/${nextCategoryId}`,
    category: nextCategoryId,
    theme,
    actions: [{ id: "next", title: "Next level", route: `/setup/${nextCategoryId}` }],
    data: { masterBadge: `${categoryName}, done!` },
  };
}

export function canSendWeeklyLevelSuggestion(lastSentMs: number | null, nowMs: number): boolean {
  if (lastSentMs === null) return true;
  return nowMs - lastSentMs >= ONE_WEEK_MS;
}
