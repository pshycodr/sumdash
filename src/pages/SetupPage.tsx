import { ArrowLeft, ArrowRight } from "@phosphor-icons/react";
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { Choice } from "@/components/squared/Choice";
import { showMath } from "@/components/squared/display";
import { getLevelExample } from "@/components/squared/homeHelpers";
import { SqShell } from "@/components/squared/SqShell";
import { type CategoryId, getCategoryMeta } from "@/engine";
import { useActiveSessionStore } from "@/stores/session";
import { type SessionConfig, useSettingsStore } from "@/stores/settings";

const COUNT_PRESETS = [10, 25, 50, 100] as const;
const TIME_LIMITS: Array<{ label: string; value: number | null }> = [
  { label: "Off", value: null },
  { label: "10s", value: 10_000 },
  { label: "20s", value: 20_000 },
  { label: "30s", value: 30_000 },
  { label: "60s", value: 60_000 },
];

export function SetupPage() {
  const { categoryId } = useParams({ from: "/setup/$categoryId" });
  const navigate = useNavigate();
  const meta = getCategoryMeta(categoryId as CategoryId);

  const lastConfig = useSettingsStore((s) => s.lastConfig);
  const setLastConfig = useSettingsStore((s) => s.setLastConfig);
  const startNewSession = useActiveSessionStore((s) => s.startNewSession);

  const matchingLast = lastConfig?.category === meta.id ? lastConfig : null;

  const [level, setLevel] = useState<number>(matchingLast?.level ?? 1);
  const [levelMode, setLevelMode] = useState<"single" | "upTo">(
    matchingLast?.levelMode ?? "single",
  );
  const [mode, setMode] = useState<"fixed" | "endless">(matchingLast?.mode ?? "fixed");
  const [targetCount, setTargetCount] = useState<number>(matchingLast?.targetCount ?? 25);
  const [customCount, setCustomCount] = useState<string>(
    matchingLast &&
      !COUNT_PRESETS.includes(matchingLast.targetCount as (typeof COUNT_PRESETS)[number])
      ? String(matchingLast.targetCount)
      : "",
  );
  const [timeLimitMs, setTimeLimitMs] = useState<number | null>(matchingLast?.timeLimitMs ?? null);
  const [starting, setStarting] = useState(false);

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    const parsedCustom = Number.parseInt(customCount, 10);
    const finalCount =
      customCount && Number.isFinite(parsedCustom) && parsedCustom > 0
        ? Math.min(500, parsedCustom)
        : targetCount;

    const config: SessionConfig = {
      category: meta.id,
      level,
      levelMode,
      mode,
      targetCount: finalCount,
      timeLimitMs,
    };
    setLastConfig(config);
    const sessionId = await startNewSession(config);
    void navigate({ to: "/play/$sessionId", params: { sessionId }, replace: true });
  };

  const activeTimeLabel = TIME_LIMITS.find((o) => o.value === timeLimitMs)?.label ?? "Off";

  return (
    <SqShell hideNav>
      <header className="bar bar--results">
        <button
          type="button"
          className="square"
          aria-label="Back to home"
          onClick={() => {
            setNextTransitionDirection("back");
            void navigate({ to: "/" });
          }}
        >
          <ArrowLeft size={20} weight="bold" />
        </button>

        <div>
          <h1 style={{ fontSize: 20, fontWeight: 850, letterSpacing: "-0.02em" }}>{meta.name}</h1>
          <small>{meta.description}</small>
        </div>
      </header>

      <div className="scroll">
        <h2 className="h2">Level</h2>
        {meta.id === "tables" ? (
          <div className="setup-grid" role="group" aria-label="Level">
            {meta.levels.map((lvl) => (
              <button
                key={lvl.level}
                type="button"
                className="hand"
                aria-pressed={level === lvl.level}
                onClick={() => setLevel(lvl.level)}
              >
                {lvl.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="levels">
            {meta.levels.map((lvl) => (
              <button
                key={lvl.level}
                type="button"
                aria-pressed={level === lvl.level}
                onClick={() => setLevel(lvl.level)}
              >
                <strong>{lvl.label}</strong>
                <span className="hand">{showMath(getLevelExample(meta.id, lvl.level))}</span>
              </button>
            ))}
          </div>
        )}

        {level > 1 && (
          <div className="upto">
            <Choice
              name="level-mode"
              items={["single", "upTo"] as const}
              value={levelMode}
              onPick={setLevelMode}
              label={(v) => (v === "single" ? "Only this level" : "Up to this level")}
            />
          </div>
        )}

        <h2 className="h2">Session mode</h2>
        <div className="panel">
          <Choice
            name="session-mode"
            items={["fixed", "endless"] as const}
            value={mode}
            onPick={setMode}
            label={(v) => (v === "fixed" ? "Fixed count" : "Endless")}
          />

          {mode === "fixed" && (
            <div className="setup-panel-pad">
              <Choice
                name="question-count"
                items={COUNT_PRESETS}
                value={customCount ? -1 : targetCount}
                onPick={(n) => {
                  setTargetCount(n);
                  setCustomCount("");
                }}
                label={(n) => <b className="hand">{n}</b>}
              />
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                placeholder="Custom count (1–500)"
                aria-label="Custom count"
                value={customCount}
                onChange={(e) => setCustomCount(e.target.value)}
                className="setup-input"
              />
            </div>
          )}
        </div>

        <h2 className="h2">Per-question time limit</h2>
        <div className="panel">
          <Choice
            name="time-limit"
            items={TIME_LIMITS.map((o) => o.label)}
            value={activeTimeLabel}
            onPick={(lbl) => {
              const found = TIME_LIMITS.find((o) => o.label === lbl);
              if (found) setTimeLimitMs(found.value);
            }}
            label={(lbl) => <b className="hand">{lbl}</b>}
          />
        </div>
      </div>

      <footer className="actions">
        <button
          type="button"
          className="btn"
          disabled={starting}
          onClick={() => void handleStart()}
        >
          <span>{starting ? "Opening sheet…" : "Start Practice"}</span>
          <ArrowRight size={20} weight="bold" />
        </button>
      </footer>
    </SqShell>
  );
}
