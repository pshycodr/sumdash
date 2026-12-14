import { ArrowLeft } from "@phosphor-icons/react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { WeekDayChips } from "@/components/reminders/DayChips";
import { ReminderGroup } from "@/components/reminders/ReminderGroup";
import { ReminderSwitch } from "@/components/reminders/ReminderSwitch";
import { TimeStepper } from "@/components/reminders/TimeStepper";
import { SqShell } from "@/components/squared/SqShell";
import { useReminderSettings } from "@/stores/reminders";
import { useReminderPermission } from "./useReminderPermission";

export function WeeklySummaryPage() {
  const navigate = useNavigate();
  const { setup } = useSearch({ from: "/reminders/week" });
  const isSetup = Boolean(setup);

  const { hydrated, week, hydrate, toggleSwitch, stepTime, setWeekDay } = useReminderSettings();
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
    const next = !week.on;
    toggleSwitch("week.on");
    void maybeRequestOnEnable(next, isSetup);
  };

  return (
    <SqShell hideNav>
      <header className="bar bar--results">
        <button type="button" className="square" aria-label="Back" onClick={handleBack}>
          <ArrowLeft size={20} weight="bold" />
        </button>
        <div>
          <span>Weekly summary</span>
        </div>
        <ReminderSwitch
          id="week.on"
          label="Weekly summary"
          checked={week.on}
          onToggle={handleToggleMain}
        />
      </header>

      <div className="scroll">
        <ReminderGroup id="week.on" open={week.on}>
          <div className="rem-hero">
            <div className="rem-hero__lab">Send on</div>
          </div>
          <WeekDayChips selectedDay={week.day} onSelectDay={setWeekDay} />
          <div className="rem-hero">
            <div className="rem-hero__lab">At</div>
          </div>
          <div className="rem-pad" style={{ border: 0 }}>
            <TimeStepper
              id="week.mins"
              label="Weekly summary time"
              minutes={week.mins}
              variant="compact"
              onStep={(delta) => stepTime("week.mins", delta)}
            />
          </div>
        </ReminderGroup>

        <p className="rem-quiet">Skipped if the week had no practice.</p>
      </div>
    </SqShell>
  );
}
