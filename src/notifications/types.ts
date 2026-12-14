export type NotificationTypeId =
  | "reminder"
  | "streak"
  | "question"
  | "goal"
  | "done"
  | "milestone"
  | "best"
  | "week"
  | "back"
  | "level"
  | "trick"
  | "master";

export type NotificationActionSpec = {
  id: string;
  title: string;
  route?: string;
  input?: boolean;
  background?: boolean;
};

export type NotificationPayload = {
  id: number;
  typeId: NotificationTypeId;
  title: string;
  body: string;
  triggerAtMs?: number;
  tileStyle: "" | "y" | "b" | "r";
  tileText: string;
  route: string;
  category?: string;
  theme: "light" | "dark" | "system";
  ongoing?: boolean;
  onlyAlertOnce?: boolean;
  chronometerWhen?: number;
  actions: NotificationActionSpec[];
  data: Record<string, unknown>;
};

export type NotificationMetaState = {
  pausedTypes: Record<string, number>;
  everyOtherDay: boolean;
  ignoredNoticePending: boolean;
};

export type PendingQuestionAnswer = {
  problemId: string;
  category: string;
  level: number;
  prompt: string;
  expectedDisplay: string;
  userInput: string;
  isCorrect: boolean;
  answeredAt: number;
};

export type NotificationStatsSnapshot = {
  todayAnswered: number;
  dailyGoal: number;
  currentStreak: number;
  daysSinceLastSheet: number | null;
  lastCategoryId: string;
  lastCategoryName: string;
  lastCategoryGlyph: string;
  weekAnswers: number;
  weekAccuracyPct: number;
  weekBestDayName: string;
  weekAvgSec: number;
  weekDelta: number;
  weekDayBars: number[];
  weekBestDayIdx: number;
  theme: "light" | "dark" | "system";
};
