import { ArrowLeft } from "@phosphor-icons/react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { ReminderGroup } from "@/components/reminders/ReminderGroup";
import { ReminderSwitch } from "@/components/reminders/ReminderSwitch";
import { SqShell } from "@/components/squared/SqShell";
import { useReminderSettings } from "@/stores/reminders";
import { useReminderPermission } from "./useReminderPermission";

const ITEMS = [
  { key: "pinned", title: "Goal progress", hint: "Stays pinned while you practise" },
  { key: "reached", title: "Goal reached", hint: "When you finish the daily goal" },
  { key: "best", title: "Personal best", hint: "When you beat your usual time" },
  { key: "milestone", title: "Milestones", hint: "Streak of 7, 30, 100 and 365" },
  { key: "mastery", title: "Mastery", hint: "When a subject reaches 100%" },
] as const;

export function GoalsPraisePage() {
  const navigate = useNavigate();
  const { setup } = useSearch({ from: "/reminders/progress" });
  const isSetup = Boolean(setup);

  const { hydrated, progress, hydrate, toggleSwitch } = useReminderSettings();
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
    const next = !progress.on;
    toggleSwitch("progress.on");
    void maybeRequestOnEnable(next, isSetup);
  };

  return (
    <SqShell hideNav>
      <header className="bar bar--results">
        <button type="button" className="square" aria-label="Back" onClick={handleBack}>
          <ArrowLeft size={20} weight="bold" />
        </button>
        <div>
          <span>Goals and praise</span>
        </div>
        <ReminderSwitch
          id="progress.on"
          label="Goals and praise"
          checked={progress.on}
          onToggle={handleToggleMain}
        />
      </header>

      <div className="scroll">
        <ReminderGroup id="progress.on" open={progress.on}>
          {ITEMS.map((item) => (
            <div key={item.key} className="rem-rw">
              <span>
                <b>{item.title}</b>
                <small>{item.hint}</small>
              </span>
              <ReminderSwitch
                id={`progress.${item.key}`}
                label={item.title}
                checked={progress[item.key]}
                onToggle={() => toggleSwitch(`progress.${item.key}`)}
              />
            </div>
          ))}
        </ReminderGroup>
      </div>
    </SqShell>
  );
}
