import { type ReactNode, type TransitionEvent, useState } from "react";

export function ReminderGroup({
  id,
  open,
  children,
}: {
  id: string;
  open: boolean;
  children: ReactNode;
}) {
  const [settledClosed, setSettledClosed] = useState(!open);

  const handleTransitionEnd = (e: TransitionEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget && !open) {
      setSettledClosed(true);
    }
  };

  const hidden = !open && settledClosed;

  return (
    <div
      className="rem-xo"
      data-xo={id}
      data-open={open ? "" : undefined}
      onTransitionEnd={handleTransitionEnd}
    >
      <div>
        <div
          className="rem-xo__in"
          inert={!open || undefined}
          style={hidden ? { visibility: "hidden" } : undefined}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
