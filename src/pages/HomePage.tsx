import { ArrowRight, GearSix } from "@phosphor-icons/react";
import { type CSSProperties, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { RemindersIntroModal } from "@/components/reminders/RemindersIntroModal";
import { RemindersPointer } from "@/components/reminders/RemindersPointer";
import { Choice } from "@/components/squared/Choice";
import { showMath } from "@/components/squared/display";
import { getDecadeNumbers, getLevelExample, SUBJECT_TABS } from "@/components/squared/homeHelpers";
import { SqOnboardingCover } from "@/components/squared/SqOnboardingCover";
import { SqRecoveryCover } from "@/components/squared/SqRecoveryCover";
import { SqShell } from "@/components/squared/SqShell";
import { SqSheetOptions } from "@/components/squared/SqSheetOptions";
import { type FactStat, SqTableGrid } from "@/components/squared/SqTableGrid";
import { Tally } from "@/components/squared/Tally";
import {
  abandonSession,
  getActiveSession,
  getAllAttempts,
  getLocalDateString,
  type SessionRecord,
} from "@/db";
import { computeTableFacts } from "@/db/facts";
import { computeStreaks } from "@/db/stats";
import { type CategoryId, getCategoryMeta } from "@/engine";
import { isAndroid12OrOlder } from "@/platform/notifications";
import { useReminderSettings } from "@/stores/reminders";
import { useActiveSessionStore } from "@/stores/session";
import { type SessionConfig, useSettingsStore } from "@/stores/settings";

export function HomePage() {
  const navigate = useNavigate();

  const dailyGoal = useSettingsStore((s) => s.dailyGoal);
  const onboardingDone = useSettingsStore((s) => s.onboardingDone);
  const setOnboardingDone = useSettingsStore((s) => s.setOnboardingDone);
  const lastConfig = useSettingsStore((s) => s.lastConfig);
  const setLastConfig = useSettingsStore((s) => s.setLastConfig);
  const levelByCategory = useSettingsStore((s) => s.levelByCategory);
  const setCategoryLevel = useSettingsStore((s) => s.setCategoryLevel);
  const selectedTables = useSettingsStore((s) => s.selectedTables);
  const setSelectedTables = useSettingsStore((s) => s.setSelectedTables);

  const remindersHydrated = useReminderSettings().hydrated;
  const introDone = useReminderSettings().introDone;
  const pointerVisible = useReminderSettings().pointerVisible;
  const markIntroDone = useReminderSettings().markIntroDone;
  const setPointerVisible = useReminderSettings().setPointerVisible;

  const startNewSession = useActiveSessionStore((s) => s.startNewSession);

  const [category, setCategory] = useState<CategoryId>(lastConfig?.category ?? "tables");
  const [levelMode, setLevelMode] = useState<"single" | "upTo">(lastConfig?.levelMode ?? "single");
  const [mode, setMode] = useState<"fixed" | "endless">(lastConfig?.mode ?? "fixed");
  const [targetCount, setTargetCount] = useState<number>(lastConfig?.targetCount ?? 25);
  const [timeLimitMs, setTimeLimitMs] = useState<number | null>(lastConfig?.timeLimitMs ?? null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [starting, setStarting] = useState(false);

  const [streak, setStreak] = useState(0);
  const [todayCount, setTodayCount] = useState(0);
  const [factStats, setFactStats] = useState<Map<string, FactStat>>(new Map());
  const [interrupted, setInterrupted] = useState<{
    session: SessionRecord;
    answeredCount: number;
  } | null>(null);

  const currentLevel =
    levelByCategory[category] ?? (lastConfig?.category === category ? lastConfig.level : 1);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [allAttempts, activeSession] = await Promise.all([
        getAllAttempts(),
        getActiveSession(),
      ]);
      if (!active) return;
      const streaks = computeStreaks(allAttempts, dailyGoal, getLocalDateString());
      setStreak(streaks.currentStreak);
      setTodayCount(streaks.todayAnswered);

      const { factMap } = computeTableFacts(allAttempts);
      setFactStats(factMap);

      if (activeSession) {
        setInterrupted({
          session: activeSession.session,
          answeredCount: activeSession.attemptCount,
        });
      } else {
        setInterrupted(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [dailyGoal]);

  const meta = getCategoryMeta(category);
  const decadeCols = getDecadeNumbers(currentLevel);
  const activeTablesInDecade = selectedTables.filter((n) => decadeCols.includes(n));

  const handleToggleTable = (n: number) => {
    const next = selectedTables.includes(n)
      ? selectedTables.filter((x) => x !== n)
      : [...selectedTables, n].sort((a, b) => a - b);
    setSelectedTables(next);
  };

  const handleToggleAllInDecade = () => {
    const allIn = decadeCols.every((n) => selectedTables.includes(n));
    if (allIn) {
      setSelectedTables(selectedTables.filter((n) => !decadeCols.includes(n)));
    } else {
      const merged = Array.from(new Set([...selectedTables, ...decadeCols])).sort((a, b) => a - b);
      setSelectedTables(merged);
    }
  };

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    const config: SessionConfig = {
      category,
      level: currentLevel,
      levelMode: category === "tables" ? "single" : levelMode,
      mode,
      targetCount,
      timeLimitMs,
      tables: category === "tables" && selectedTables.length > 0 ? selectedTables : undefined,
    };
    setLastConfig(config);
    try {
      const id = await startNewSession(config);
      void navigate({ to: "/play/$sessionId", params: { sessionId: id } });
    } finally {
      setStarting(false);
    }
  };

  const handleResumeInterrupted = async () => {
    if (!interrupted) return;
    const s = interrupted.session;
    const id = await startNewSession({
      category: s.category,
      level: Math.max(...s.levels, 1),
      levelMode: s.levels.length > 1 ? "upTo" : "single",
      mode: s.mode,
      targetCount: s.targetCount ?? 25,
      timeLimitMs: s.timeLimitMs,
    });
    await abandonSession(s.id);
    void navigate({ to: "/play/$sessionId", params: { sessionId: id } });
  };

  const handleDiscardInterrupted = async () => {
    if (!interrupted) return;
    await abandonSession(interrupted.session.id);
    setInterrupted(null);
  };

  const goalProgress = Math.min(1, todayCount / Math.max(1, dailyGoal));
  const tablesSummary =
    activeTablesInDecade.length > 0
      ? `${activeTablesInDecade.length} table${activeTablesInDecade.length === 1 ? "" : "s"}`
      : (meta.levels[currentLevel - 1]?.label ?? "11–19");

  return (
    <SqShell>
      <header className="top">
        <div>
          <h1 className="word">Sumdash</h1>
          <div className="today" style={{ "--p": goalProgress } as CSSProperties}>
            <span>
              <b className="hand">{todayCount}</b> of {dailyGoal}
            </span>{" "}
            today
          </div>
        </div>
        <div className="streak" aria-label={`${streak} day streak`}>
          <Tally n={streak} />
          <span>
            <b className="hand">{streak}</b> day streak
          </span>
        </div>
        <button
          type="button"
          className="rem-gear"
          aria-label="Settings"
          onClick={() => {
            void setPointerVisible(false);
            void navigate({ to: "/settings" });
          }}
        >
          <GearSix size={24} weight="bold" aria-hidden="true" />
          {pointerVisible && onboardingDone && <i className="rem-ring" aria-hidden="true" />}
        </button>
      </header>
      <RemindersPointer visible={pointerVisible && onboardingDone && remindersHydrated} />

      <nav className="subjects" role="tablist" aria-label="Subjects">
        {SUBJECT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={category === tab.id}
            onClick={() => setCategory(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <div key={category} className="body">
        {category === "tables" ? (
          <SqTableGrid
            decade={currentLevel}
            selectedTables={selectedTables}
            factStats={factStats}
            onSelectDecade={(lvl) => setCategoryLevel("tables", lvl)}
            onToggleTable={handleToggleTable}
            onToggleAllInDecade={handleToggleAllInDecade}
          />
        ) : (
          <div className="levels">
            <p>{meta.description}</p>
            {meta.levels.map((lvl) => (
              <button
                key={lvl.level}
                type="button"
                aria-pressed={currentLevel === lvl.level}
                onClick={() => setCategoryLevel(category, lvl.level)}
              >
                <strong>{lvl.label}</strong>
                <span className="hand">{showMath(getLevelExample(category, lvl.level))}</span>
              </button>
            ))}

            {currentLevel > 1 && (
              <div className="upto">
                <Choice
                  name="level-mode"
                  items={["single", "upTo"] as const}
                  value={levelMode}
                  onPick={setLevelMode}
                  label={(v) => (v === "single" ? "This level only" : "Up to this level")}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="start">
        <button type="button" className="plan" onClick={() => setDrawerOpen(true)}>
          <span>
            <b className="hand">{mode === "fixed" ? `${targetCount} sums` : "Endless"}</b> ·{" "}
            {timeLimitMs ? `${timeLimitMs / 1000}s each` : "No timer"}
            {category === "tables" ? ` · ${tablesSummary}` : ""}
          </span>
          <em>This sheet</em>
        </button>

        <button
          type="button"
          className="btn"
          disabled={starting}
          onClick={() => void handleStart()}
        >
          <span>{starting ? "Opening sheet…" : "Start sheet"}</span>
          <ArrowRight size={20} weight="bold" />
        </button>
      </div>

      <SqSheetOptions
        open={drawerOpen}
        mode={mode}
        targetCount={targetCount}
        timeLimitMs={timeLimitMs}
        onClose={() => setDrawerOpen(false)}
        onChangeMode={setMode}
        onChangeCount={setTargetCount}
        onChangeTimeLimit={setTimeLimitMs}
      />

      <SqOnboardingCover open={!onboardingDone} onDone={() => setOnboardingDone(true)} />

      <RemindersIntroModal
        open={onboardingDone && remindersHydrated && !introDone}
        onSetup={() => {
          void markIntroDone();
          setNextTransitionDirection("forward");
          void navigate({ to: "/reminders", search: { setup: true } });
        }}
        onLater={() => {
          void (async () => {
            await markIntroDone();
            const skip = await isAndroid12OrOlder();
            await setPointerVisible(!skip);
          })();
        }}
      />

      <SqRecoveryCover
        open={onboardingDone && interrupted !== null}
        subjectName={interrupted ? getCategoryMeta(interrupted.session.category).name : ""}
        answeredCount={interrupted?.answeredCount ?? 0}
        onResume={() => void handleResumeInterrupted()}
        onDiscard={() => void handleDiscardInterrupted()}
      />
    </SqShell>
  );
}
