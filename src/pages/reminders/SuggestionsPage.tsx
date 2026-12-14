import { ArrowLeft } from "@phosphor-icons/react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { ReminderGroup } from "@/components/reminders/ReminderGroup";
import { ReminderSwitch } from "@/components/reminders/ReminderSwitch";
import { TimeStepper } from "@/components/reminders/TimeStepper";
import { SqShell } from "@/components/squared/SqShell";
import { useReminderSettings } from "@/stores/reminders";
import { useReminderPermission } from "./useReminderPermission";

export function SuggestionsPage() {
  const navigate = useNavigate();
  const { setup } = useSearch({ from: "/reminders/suggestions" });
  const isSetup = Boolean(setup);

  const { hydrated, sugg, hydrate, toggleSwitch, stepTime } = useReminderSettings();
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
    const next = !sugg.on;
    toggleSwitch("sugg.on");
    void maybeRequestOnEnable(next, isSetup);
  };

  return (
    <SqShell hideNav>
      <header className="bar bar--results">
        <button type="button" className="square" aria-label="Back" onClick={handleBack}>
          <ArrowLeft size={20} weight="bold" />
        </button>
        <div>
          <span>Suggestions</span>
        </div>
        <ReminderSwitch
          id="sugg.on"
          label="Suggestions"
          checked={sugg.on}
          onToggle={handleToggleMain}
        />
      </header>

      <div className="scroll">
        <ReminderGroup id="sugg.on" open={sugg.on}>
          <div className="rem-rw">
            <span>
              <b>Level suggestions</b>
              <small>At most one a week</small>
            </span>
            <ReminderSwitch
              id="sugg.level"
              label="Level suggestions"
              checked={sugg.level}
              onToggle={() => toggleSwitch("sugg.level")}
            />
          </div>

          <div className="rem-rw">
            <span>
              <b>Trick of the day</b>
              <small>A short mental math trick</small>
            </span>
            <ReminderSwitch
              id="sugg.trick"
              label="Trick of the day"
              checked={sugg.trick}
              onToggle={() => toggleSwitch("sugg.trick")}
            />
          </div>

          <ReminderGroup id="sugg.trick" open={sugg.trick}>
            <div className="rem-pad">
              <TimeStepper
                id="sugg.tmins"
                label="Trick time"
                minutes={sugg.tmins}
                variant="compact"
                onStep={(delta) => stepTime("sugg.tmins", delta)}
              />
            </div>
          </ReminderGroup>
        </ReminderGroup>
      </div>
    </SqShell>
  );
}
