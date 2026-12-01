import { Minus, Plus } from "@phosphor-icons/react";
import { Choice } from "./Choice";

const COUNT_PRESETS = [10, 25, 50, 100] as const;
const TIME_LIMITS = [0, 10_000, 20_000, 30_000, 60_000] as const;

export function SqSheetOptions({
  open,
  mode,
  targetCount,
  timeLimitMs,
  onClose,
  onChangeMode,
  onChangeCount,
  onChangeTimeLimit,
}: {
  open: boolean;
  mode: "fixed" | "endless";
  targetCount: number;
  timeLimitMs: number | null;
  onClose: () => void;
  onChangeMode: (mode: "fixed" | "endless") => void;
  onChangeCount: (count: number) => void;
  onChangeTimeLimit: (ms: number | null) => void;
}) {
  return (
    <div className="drawer" data-on={open ? "" : undefined} aria-hidden={!open}>
      <button
        type="button"
        className="drawer__scrim"
        aria-label="Close sheet options"
        onClick={onClose}
      />
      <div className="drawer__card" role="dialog" aria-label="This sheet">
        <h2 className="h1 h1--small">This sheet</h2>

        <h3 className="h2">Questions</h3>
        <Choice
          name="sheet-count"
          items={COUNT_PRESETS}
          value={
            mode === "fixed" &&
            COUNT_PRESETS.includes(targetCount as (typeof COUNT_PRESETS)[number])
              ? targetCount
              : -1
          }
          onPick={(v) => {
            onChangeMode("fixed");
            onChangeCount(v);
          }}
          label={(v) => <b className="hand">{v}</b>}
        />

        <div className="custom">
          <button
            type="button"
            className="chip"
            aria-pressed={mode === "endless"}
            onClick={() => onChangeMode(mode === "endless" ? "fixed" : "endless")}
          >
            Endless
          </button>

          <div className="stepper">
            <button
              type="button"
              aria-label="Fewer questions"
              onClick={() => {
                onChangeMode("fixed");
                onChangeCount(Math.max(1, targetCount - 5));
              }}
            >
              <Minus size={18} weight="bold" />
            </button>
            <input
              type="number"
              className="hand"
              min={1}
              max={500}
              aria-label="Custom question count"
              value={mode === "endless" ? "" : targetCount}
              placeholder="∞"
              onChange={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                if (Number.isFinite(n)) {
                  onChangeMode("fixed");
                  onChangeCount(Math.max(1, Math.min(500, n)));
                }
              }}
            />
            <button
              type="button"
              aria-label="More questions"
              onClick={() => {
                onChangeMode("fixed");
                onChangeCount(Math.min(500, targetCount + 5));
              }}
            >
              <Plus size={18} weight="bold" />
            </button>
          </div>
        </div>

        <h3 className="h2">Time per sum</h3>
        <Choice
          name="sheet-limit"
          items={TIME_LIMITS}
          value={timeLimitMs ?? 0}
          onPick={(v) => onChangeTimeLimit(v === 0 ? null : v)}
          label={(v) => (v === 0 ? "Off" : `${v / 1000}s`)}
        />

        <button
          type="button"
          className="btn"
          style={{ justifyContent: "center" }}
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </div>
  );
}
