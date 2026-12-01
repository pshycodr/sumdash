import type { ReactNode } from "react";

export function Choice<T extends string | number>({
  items,
  value,
  onPick,
  label,
  name,
}: {
  items: readonly T[];
  value: T;
  onPick: (v: T) => void;
  label: (v: T) => ReactNode;
  name: string;
}) {
  return (
    <div className="choice" role="group" aria-label={name}>
      {items.map((v) => (
        <button
          key={String(v)}
          type="button"
          data-id={`${name}-${v}`}
          aria-pressed={v === value}
          onClick={() => onPick(v)}
        >
          <span>{label(v)}</span>
        </button>
      ))}
    </div>
  );
}
