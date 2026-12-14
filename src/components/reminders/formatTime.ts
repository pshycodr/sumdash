import type { DayFlags } from "@/stores/reminders";

export const DAY_SHORT_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;
export const DAY_SHORT_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export const DAY_FULL_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export function formatReminderTime(mins: number): string {
  const normalized = ((Math.round(mins) % 1440) + 1440) % 1440;
  const hour24 = Math.floor(normalized / 60);
  const minute = normalized % 60;
  const hour12 = ((hour24 + 11) % 12) + 1;
  const period = hour24 >= 12 ? "pm" : "am";
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

export function formatDaysLabel(days: DayFlags): string {
  const count = days.reduce<number>((acc, d) => acc + d, 0);
  if (count === 7) return "every day";
  if (count === 5 && days[5] === 0 && days[6] === 0) return "weekdays";
  return `${count} ${count === 1 ? "day" : "days"} a week`;
}
