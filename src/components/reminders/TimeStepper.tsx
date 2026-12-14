import { useState } from "react";
import { formatReminderTime } from "./formatTime";

export function TimeStepper({
  id,
  label,
  minutes,
  variant = "compact",
  stepMinutes = 15,
  onStep,
}: {
  id: string;
  label: string;
  minutes: number;
  variant?: "hero" | "compact";
  stepMinutes?: number;
  onStep: (deltaMins: number) => void;
}) {
  const [announcement, setAnnouncement] = useState("");
  const formatted = formatReminderTime(minutes);

  const handleStep = (delta: number) => {
    const nextMins = (((minutes + delta) % 1440) + 1440) % 1440;
    setAnnouncement(`${label} ${formatReminderTime(nextMins)}`);
    onStep(delta);
  };

  return (
    <div className={variant === "hero" ? "rem-hero__time" : "rem-stp2"} data-stepper={id}>
      <button type="button" aria-label="Earlier" onClick={() => handleStep(-stepMinutes)}>
        −
      </button>
      <span className="hand" data-sv={id}>
        {formatted}
      </span>
      <button type="button" aria-label="Later" onClick={() => handleStep(stepMinutes)}>
        +
      </button>
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>
    </div>
  );
}
