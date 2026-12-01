import { type CSSProperties, useRef, useState } from "react";
import { getDecadeNumbers, TABLE_DECADES, TABLE_MULTIPLIERS } from "./homeHelpers";

export type FactStat = {
  level: "none" | "1" | "2" | "3" | "4";
  medianMs: number | null;
  weak?: boolean;
};

type HoldInfo = {
  a: number;
  b: number;
  stat: FactStat;
};

export function SqTableGrid({
  decade,
  selectedTables,
  factStats,
  onSelectDecade,
  onToggleTable,
  onToggleAllInDecade,
}: {
  decade: number;
  selectedTables: number[];
  factStats: Map<string, FactStat>;
  onSelectDecade: (level: number) => void;
  onToggleTable: (n: number) => void;
  onToggleAllInDecade: () => void;
}) {
  const [holdInfo, setHoldInfo] = useState<HoldInfo | null>(null);
  const holdTimerRef = useRef<number | null>(null);
  const holdTriggeredRef = useRef(false);

  const cols = getDecadeNumbers(decade);
  const allSelected = cols.every((n) => selectedTables.includes(n));

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const startHold = (a: number, b: number, stat: FactStat) => {
    clearHoldTimer();
    holdTriggeredRef.current = false;
    holdTimerRef.current = window.setTimeout(() => {
      holdTriggeredRef.current = true;
      setHoldInfo({ a, b, stat });
    }, 450);
  };

  const endHold = () => {
    clearHoldTimer();
  };

  return (
    <>
      <div className="ranges" role="tablist" aria-label="Number ranges">
        {TABLE_DECADES.map((d) => (
          <button
            key={d.level}
            type="button"
            role="tab"
            aria-selected={decade === d.level}
            onClick={() => {
              setHoldInfo(null);
              onSelectDecade(d.level);
            }}
          >
            <span>{d.label}</span>
          </button>
        ))}
      </div>

      <div className="hint">
        <span>Tap columns to pick · Hold cell for speed</span>
        <button type="button" onClick={onToggleAllInDecade}>
          {allSelected ? "Clear" : "All"}
        </button>
      </div>

      <div className="facts">
        <div className="facts__rows" aria-hidden="true">
          <b>×</b>
          {TABLE_MULTIPLIERS.map((m) => (
            <b key={m}>{m}</b>
          ))}
        </div>

        {cols.map((n) => {
          const isSelected = selectedTables.includes(n);
          return (
            <button
              key={n}
              type="button"
              className="facts__col"
              aria-pressed={isSelected}
              aria-label={`Table of ${n}`}
              onClick={() => {
                if (holdTriggeredRef.current) {
                  holdTriggeredRef.current = false;
                  return;
                }
                onToggleTable(n);
              }}
              onPointerUp={endHold}
              onPointerCancel={endHold}
              onPointerLeave={endHold}
            >
              <b>{n}</b>
              {TABLE_MULTIPLIERS.map((m, idx) => {
                const stat = factStats.get(`${n}x${m}`) ?? { level: "none", medianMs: null };
                const isCur = holdInfo?.a === n && holdInfo?.b === m;
                return (
                  <i
                    key={m}
                    data-l={stat.level}
                    data-weak={stat.weak ? "" : undefined}
                    data-cur={isCur ? "" : undefined}
                    style={{ "--i": idx } as CSSProperties}
                    onPointerDown={() => startHold(n, m, stat)}
                  />
                );
              })}
            </button>
          );
        })}
      </div>

      {holdInfo && (
        <div className="readout" role="status">
          <div>
            <small>Fact</small>
            <strong className="hand">
              {holdInfo.a} × {holdInfo.b} = {holdInfo.a * holdInfo.b}
            </strong>
          </div>
          <em className="hand">
            {holdInfo.stat.medianMs !== null
              ? `${(holdInfo.stat.medianMs / 1000).toFixed(1)}s median`
              : "Not tried yet"}
          </em>
        </div>
      )}
    </>
  );
}
