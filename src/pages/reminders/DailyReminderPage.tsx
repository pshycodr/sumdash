import { ArrowLeft } from "@phosphor-icons/react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { DailyDayChips } from "@/components/reminders/DayChips";
import { ReminderGroup } from "@/components/reminders/ReminderGroup";
import { ReminderSwitch } from "@/components/reminders/ReminderSwitch";
import { TimeStepper } from "@/components/reminders/TimeStepper";
import { SqShell } from "@/components/squared/SqShell";
import { useReminderSettings } from "@/stores/reminders";
import { useReminderPermission } from "./useReminderPermission";

export function DailyReminderPage() {
  const navigate = useNavigate();
  const { setup } = useSearch({ from: "/reminders/daily" });
  const isSetup = Boolean(setup);

  const { hydrated, daily, hydrate, toggleSwitch, stepTime, toggleDailyDay } =
    useReminderSettings();
  const { maybeRequestOnEnable } = useReminderPermission();

  useEffect(() => {
    if (!hydrated) {
      void hydrate();
    }
  }, [hydrated, hydrate]);

  const handleBack = () => {
    setNextTransitionDirection("back");
    void navigate({ to: "/reminders", search: isSetup ? { setup: true } : {} });
  };

  const handleToggleMain = () => {
    const next = !daily.on;
    toggleSwitch("daily.on");
    void maybeRequestOnEnable(next, isSetup);
  };

  return (
    <SqShell hideNav>
      <header className="bar bar--results">
        <button type="button" className="square" aria-label="Back" onClick={handleBack}>
          <ArrowLeft size={20} weight="bold" />
        </button>
        <div>
          <span>Daily reminder</span>
        </div>
        <ReminderSwitch
          id="daily.on"
          label="Daily reminder"
          checked={daily.on}
          onToggle={handleToggleMain}
        />
      </header>

      <div className="scroll">
        <ReminderGroup id="daily.on" open={daily.on}>
          <div className="rem-hero">
            <div className="rem-hero__lab">Remind me at</div>
            <TimeStepper
              id="daily.mins"
              label="Remind me at"
              minutes={daily.mins}
              variant="hero"
              onStep={(delta) => stepTime("daily.mins", delta)}
            />
          </div>

          <DailyDayChips days={daily.days} onToggleDay={toggleDailyDay} />

          <div className="rem-rw">
            <span>
              <b>Streak alert</b>
              <small>Only with a streak of 3 or more</small>
            </span>
            <ReminderSwitch
              id="daily.streak"
              label="Streak alert"
              checked={daily.streak}
              onToggle={() => toggleSwitch("daily.streak")}
            />
          </div>

          <ReminderGroup id="daily.streak" open={daily.streak}>
            <div className="rem-pad">
              <TimeStepper
                id="daily.smins"
                label="Streak alert time"
                minutes={daily.smins}
                variant="compact"
                onStep={(delta) => stepTime("daily.smins", delta)}
              />
            </div>
          </ReminderGroup>

          <div className="rem-rw">
            <span>
              <b>Question of the day</b>
              <small>Answer right without opening the app</small>
            </span>
            <ReminderSwitch
              id="daily.question"
              label="Question of the day"
              checked={daily.question}
              onToggle={() => toggleSwitch("daily.question")}
            />
          </div>
        </ReminderGroup>

        <p className="rem-quiet">Only sent if you have not finished your goal.</p>
      </div>
    </SqShell>
  );
}
