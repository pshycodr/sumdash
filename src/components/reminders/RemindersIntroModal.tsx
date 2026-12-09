import { Bell, Check } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";

export function RemindersIntroModal({
  open,
  onSetup,
  onLater,
}: {
  open: boolean;
  onSetup: () => void;
  onLater: () => void;
}) {
  const setupBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setupBtnRef.current?.focus();
  }, [open]);

  if (!open) return null;

  return (
    <div className="rem-modal" role="presentation">
      <div
        className="rem-modal__card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rem-intro-title"
        aria-describedby="rem-intro-desc"
      >
        <div className="rem-modal__logo" aria-hidden="true">
          <Bell size={34} weight="fill" />
        </div>
        <h3 id="rem-intro-title">Keep your streak going</h3>
        <p id="rem-intro-desc">Reminders help you practise a little every day.</p>
        <ul>
          <li>
            <i aria-hidden="true">
              <Check size={14} weight="bold" />
            </i>
            A nudge when you have not practised
          </li>
          <li>
            <i aria-hidden="true">
              <Check size={14} weight="bold" />
            </i>
            A note when you reach your goal
          </li>
          <li>
            <i aria-hidden="true">
              <Check size={14} weight="bold" />
            </i>
            You choose which ones you get
          </li>
        </ul>
        <div className="rem-modal__btns">
          <button ref={setupBtnRef} type="button" className="btn" onClick={onSetup}>
            Set up reminders
          </button>
          <button type="button" className="rem-obtn" onClick={onLater}>
            Set up later
          </button>
        </div>
      </div>
    </div>
  );
}
