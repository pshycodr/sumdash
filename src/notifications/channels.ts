import type { NotificationTypeId } from "./types";

const TYPE_INDEX: Record<NotificationTypeId, number> = {
  reminder: 1,
  streak: 2,
  question: 3,
  goal: 4,
  done: 5,
  milestone: 6,
  best: 7,
  week: 8,
  back: 9,
  level: 10,
  trick: 11,
  master: 12,
};

export const GOAL_PROGRESS_NOTIFICATION_ID = 400001;

export function stableNotificationId(typeId: NotificationTypeId, dateKey: string): number {
  const digits = dateKey.replaceAll("-", "");
  const dayNum = Number.parseInt(digits.slice(-6), 10) || 0;
  return TYPE_INDEX[typeId] * 1_000_000 + dayNum;
}

export const CHANNEL_IMPORTANCE: Record<NotificationTypeId, "high" | "default_silent" | "low"> = {
  reminder: "high",
  streak: "high",
  question: "high",
  goal: "low",
  done: "default_silent",
  milestone: "default_silent",
  best: "default_silent",
  week: "default_silent",
  back: "default_silent",
  level: "default_silent",
  trick: "default_silent",
  master: "default_silent",
};

export const TILE_STYLE: Record<NotificationTypeId, "" | "y" | "b" | "r"> = {
  reminder: "y",
  streak: "b",
  question: "",
  goal: "",
  done: "y",
  milestone: "b",
  best: "y",
  week: "",
  back: "",
  level: "y",
  trick: "",
  master: "b",
};
