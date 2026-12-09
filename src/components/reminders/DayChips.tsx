import type { DayFlags } from "@/stores/reminders";
import { DAY_FULL_NAMES, DAY_SHORT_LABELS, DAY_SHORT_NAMES } from "./formatTime";

export function DailyDayChips({
  days,
  onToggleDay,
}: {
  days: DayFlags;
  onToggleDay: (index: number) => void;
}) {
  return (
    <div className="rem-dd" role="group" aria-label="Days">
      {DAY_SHORT_LABELS.map((shortLabel, index) => (
        <button
          key={DAY_FULL_NAMES[index]}
          type="button"
          aria-pressed={days[index] === 1}
          aria-label={DAY_FULL_NAMES[index]}
          data-xd={index}
          onClick={() => onToggleDay(index)}
        >
          {shortLabel}
        </button>
      ))}
    </div>
  );
}

export function WeekDayChips({
  selectedDay,
  onSelectDay,
}: {
  selectedDay: number;
  onSelectDay: (index: number) => void;
}) {
  return (
    <div className="rem-chs" role="group" aria-label="Day">
      {DAY_SHORT_NAMES.map((shortName, index) => (
        <button
          key={DAY_FULL_NAMES[index]}
          type="button"
          aria-pressed={selectedDay === index}
          aria-label={DAY_FULL_NAMES[index]}
          data-xw={index}
          onClick={() => onSelectDay(index)}
        >
          {shortName}
        </button>
      ))}
    </div>
  );
}
