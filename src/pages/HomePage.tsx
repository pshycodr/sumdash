import { ChevronRight, Flame, Play, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { APP_NAME } from "@/constants/app";
import { abandonSession, db, getActiveSession, getLocalDateString, type SessionRecord } from "@/db";
import { computeStreaks } from "@/db/stats";
import { CATEGORIES, type CategoryId, getCategoryMeta } from "@/engine";
import { cn } from "@/lib/utils";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

type TileMeta = {
  glyph: string;
  subtitle: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  wide?: boolean;
};

const TILE_META: Record<CategoryId, TileMeta> = {
  tables: {
    glyph: "×",
    subtitle: "11–99 · Quick drills",
    accentBg: "bg-amber-500/15",
    accentText: "text-amber-500 dark:text-amber-400",
    accentBorder: "border-amber-500/25",
    wide: true,
  },
  mixed: {
    glyph: "+ −",
    subtitle: "Up to 99",
    accentBg: "bg-sky-500/15",
    accentText: "text-sky-500 dark:text-sky-400",
    accentBorder: "border-sky-500/25",
  },
  big: {
    glyph: "101+",
    subtitle: "101–150",
    accentBg: "bg-violet-500/15",
    accentText: "text-violet-500 dark:text-violet-400",
    accentBorder: "border-violet-500/25",
  },
  bodmas: {
    glyph: "( )²",
    subtitle: "4 stages",
    accentBg: "bg-rose-500/15",
    accentText: "text-rose-500 dark:text-rose-400",
    accentBorder: "border-rose-500/25",
  },
  algebra: {
    glyph: "x²",
    subtitle: "Simple–Tough",
    accentBg: "bg-emerald-500/15",
    accentText: "text-emerald-500 dark:text-emerald-400",
    accentBorder: "border-emerald-500/25",
  },
};

function ProgressRing({ current, goal }: { current: number; goal: number }) {
  const size = 68;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, goal > 0 ? current / goal : 0);
  const offset = circumference * (1 - pct);

  return (
    <div className="relative flex size-[68px] shrink-0 items-center justify-center">
      <svg className="size-[68px] -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted/60"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="text-primary transition-all duration-300"
        />
      </svg>
      <div className="absolute flex flex-col items-center leading-none">
        <span className="text-xs font-bold tabular-nums">{current}</span>
        <span className="text-[10px] text-muted-foreground tabular-nums">/{goal}</span>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const hydrated = useSettingsStore((s) => s.hydrated);
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);
  const lastConfig = useSettingsStore((s) => s.lastConfig);
  const onboardingDone = useSettingsStore((s) => s.onboardingDone);
  const setOnboardingDone = useSettingsStore((s) => s.setOnboardingDone);
  const startNewSession = useActiveSessionStore((s) => s.startNewSession);

  const [streakInfo, setStreakInfo] = useState({
    currentStreak: 0,
    todayAnswered: 0,
    todayQualified: false,
  });
  const [interrupted, setInterrupted] = useState<{
    session: SessionRecord;
    attemptCount: number;
  } | null>(null);
  const [onboardStep, setOnboardStep] = useState(0);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [attempts, activeSess] = await Promise.all([db.attempts.toArray(), getActiveSession()]);
      if (!active) return;
      const s = computeStreaks(attempts, dailyGoal, getLocalDateString());
      setStreakInfo({
        currentStreak: s.currentStreak,
        todayAnswered: s.todayAnswered,
        todayQualified: s.todayQualified,
      });
      setInterrupted(activeSess);
    })();
    return () => {
      active = false;
    };
  }, [dailyGoal]);

  const handlePlayAgain = async () => {
    if (!lastConfig) return;
    const id = await startNewSession(lastConfig);
    navigate(`/play/${id}`);
  };

  const handleViewPartial = async () => {
    if (!interrupted) return;
    await abandonSession(interrupted.session.id);
    const id = interrupted.session.id;
    setInterrupted(null);
    navigate(`/report/${id}`);
  };

  const handleDiscardInterrupted = async () => {
    if (!interrupted) return;
    await abandonSession(interrupted.session.id);
    setInterrupted(null);
  };

  const lastMeta = lastConfig ? getCategoryMeta(lastConfig.category) : null;
  const remainingToday = Math.max(0, dailyGoal - streakInfo.todayAnswered);

  return (
    <AppShell>
      <div className="flex flex-col gap-4">
        <header className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-sm font-black text-primary-foreground">
              Σ
            </div>
            <h1 className="text-xl font-bold tracking-tight">{APP_NAME}</h1>
          </div>
          <Badge
            variant={streakInfo.todayQualified ? "default" : "secondary"}
            className="gap-1 px-2.5 py-1 text-xs font-semibold"
          >
            {streakInfo.todayQualified && <Sparkles className="size-3" aria-hidden="true" />}
            {streakInfo.todayQualified ? "Goal met" : `${remainingToday} left today`}
          </Badge>
        </header>

        {/* Hero Streak + Quick Resume */}
        <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-card via-card to-primary/10 p-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="flex size-13 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-500 dark:text-amber-400">
                <Flame className="size-7" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-extrabold leading-none tracking-tight tabular-nums">
                    {streakInfo.currentStreak}
                  </span>
                  <span className="text-sm font-semibold text-muted-foreground">day streak</span>
                </div>
                <span className="mt-1 text-xs text-muted-foreground">
                  {streakInfo.todayQualified
                    ? "Daily target locked in!"
                    : streakInfo.todayAnswered > 0
                      ? "Keep going — almost there"
                      : "Start a quick round to build momentum"}
                </span>
              </div>
            </div>
            <ProgressRing current={streakInfo.todayAnswered} goal={dailyGoal} />
          </div>

          {lastConfig && lastMeta && (
            <button
              type="button"
              onClick={() => void handlePlayAgain()}
              className="mt-4 flex min-h-13 w-full items-center justify-between rounded-xl bg-primary px-4 py-2.5 text-primary-foreground transition-transform duration-100 active:scale-[0.98]"
            >
              <div className="flex items-center gap-2.5 text-left">
                <RotateCcw className="size-4 shrink-0" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="text-sm font-bold leading-tight">Play again</span>
                  <span className="text-[11px] opacity-85">
                    {lastMeta.name} ·{" "}
                    {lastMeta.levels[lastConfig.level - 1]?.label ?? `Level ${lastConfig.level}`} ·{" "}
                    {lastConfig.mode === "endless" ? "Endless" : `${lastConfig.targetCount} Qs`}
                  </span>
                </div>
              </div>
              <Play className="size-4 shrink-0 fill-current" aria-hidden="true" />
            </button>
          )}
        </section>

        {/* Bento Category Grid */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Choose Mode
            </h2>
            <span className="text-xs text-muted-foreground">5 tracks</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {CATEGORIES.map((cat, idx) => {
              const tile = TILE_META[cat.id];
              return (
                <button
                  key={cat.id}
                  type="button"
                  style={{ animationDelay: `${idx * 35}ms` }}
                  onClick={() => navigate(`/setup/${cat.id}`)}
                  className={cn(
                    "animate-stagger-in group flex flex-col justify-between rounded-2xl border bg-card p-3.5 text-left transition-all duration-150 active:scale-[0.97] active:bg-accent/50",
                    tile.accentBorder,
                    tile.wide ? "col-span-2 min-h-24" : "min-h-32",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex h-10 min-w-10 items-center justify-center rounded-xl px-2.5 text-base font-extrabold tracking-tight tabular-nums",
                        tile.accentBg,
                        tile.accentText,
                      )}
                    >
                      {tile.glyph}
                    </span>
                    <ChevronRight
                      className="size-4 text-muted-foreground/70 transition-transform duration-150 group-active:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="text-base font-bold leading-tight">{cat.name}</span>
                      <span className="mt-0.5 text-xs text-muted-foreground">{tile.subtitle}</span>
                    </div>
                    {tile.wide && (
                      <Badge variant="secondary" className="text-[11px] tabular-nums">
                        {cat.levels.length} levels
                      </Badge>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* Crash recovery dialog */}
      <Dialog open={interrupted !== null} onOpenChange={() => {}}>
        <DialogContent className="max-w-[360px]">
          <DialogHeader>
            <DialogTitle>Unfinished session</DialogTitle>
            <DialogDescription>
              A previous session was interrupted after {interrupted?.attemptCount ?? 0}{" "}
              {interrupted?.attemptCount === 1 ? "question" : "questions"}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row gap-2 sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="min-h-12 flex-1"
              onClick={() => void handleDiscardInterrupted()}
            >
              Discard
            </Button>
            <Button
              type="button"
              className="min-h-12 flex-1"
              onClick={() => void handleViewPartial()}
            >
              View report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* First-launch 2-screen onboarding */}
      <Dialog
        open={hydrated && !onboardingDone}
        onOpenChange={(open) => {
          if (!open) setOnboardingDone(true);
        }}
      >
        <DialogContent className="max-w-[360px]">
          {onboardStep === 0 ? (
            <>
              <DialogHeader>
                <DialogTitle>Welcome to {APP_NAME}</DialogTitle>
                <DialogDescription>
                  Fast, offline math practice. Pick a category, use the built-in keypad, and get
                  instant feedback on every answer.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" className="min-h-12 w-full" onClick={() => setOnboardStep(1)}>
                  Next
                </Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>100% Private &amp; Offline</DialogTitle>
                <DialogDescription>
                  Your practice history, streaks, and settings stay on your device. Use Settings
                  anytime to export a JSON backup.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button
                  type="button"
                  className="min-h-12 w-full"
                  onClick={() => setOnboardingDone(true)}
                >
                  Get started
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
