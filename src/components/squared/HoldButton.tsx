import { type ReactNode, useEffect, useRef, useState } from "react";
import { HOLD_MS } from "@/constants/squared";

export function HoldButton({ onDone, children }: { onDone: () => void; children: ReactNode }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef(0);

  const start = () => {
    if (holding) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      setHolding(false);
      onDone();
    }, HOLD_MS);
  };

  const stop = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };

  useEffect(() => stop, []);

  return (
    <button
      type="button"
      className="erase"
      data-id="erase"
      data-holding={holding || undefined}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={stop}
    >
      <i />
      <span>{children}</span>
    </button>
  );
}
