import type { CSSProperties } from "react";
import type { PadKeySpec } from "./playHelpers";

export function SqExtraPad({
  rows,
  disabled,
  onKey,
}: {
  rows: PadKeySpec[][];
  disabled: boolean;
  onKey: (value: string) => void;
}) {
  if (rows.length === 0) return null;

  return (
    <>
      {rows.map((row, rowIdx) => (
        <div key={rowIdx} className="pad-extra" style={{ "--n": row.length } as CSSProperties}>
          {row.map((k) => (
            <button
              key={k.label}
              type="button"
              className="hand"
              data-id={k.dataId}
              aria-label={k.ariaLabel ?? k.label}
              disabled={disabled}
              onClick={() => onKey(k.value)}
            >
              {k.label}
            </button>
          ))}
        </div>
      ))}
    </>
  );
}
