import {
  ArrowRight,
  Flame,
  Grid3x3,
  Layers,
  Play,
  Rocket,
  RotateCcw,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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

const CATEGORY_STYLE: Record<CategoryId, { icon: typeof Grid3x3; badgeClass: string }> = {
  tables: {
    icon: Grid3x3,
    badgeClass: "bg-amber-500/15 text-amber-500 dark:text-amber-400",
  },
  mixed: {
    icon: Zap,
    badgeClass: "bg-sky-500/15 text-sky-500 dark:text-sky-400",
  },
  big: {
    icon: Rocket,
    badgeClass: "bg-violet-500/15 text-violet-500 dark:text-violet-400",
  },
  bodmas: {
    icon: Layers,
    badgeClass: "bg-rose-500/15 text-rose-500 dark:text-rose-400",
  },
  algebra: {
    icon: Sparkles,
    badgeClass: "bg-emerald-500/15 text-emerald-500 dark:text-emerald-400",
  },
};
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

function ProgressRing({ current, goal }: { current: number; goal: number }) {
  const size = 64;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(1, goal > 0 ? current / goal : 0);
  const offset = circumference * (1 - pct);

  return (
    <div className="relative flex size-16 items-center justify-center">
      <svg className="size-16 -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted"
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
          className="text-primary transition-all duration-200"
        />
      </svg>
      <span className="absolute text-xs font-semibold tabular-nums">
        {current}/{goal}
      </span>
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

  return (
    <AppShell>
      <div className="flex flex-col gap-4">
        <header className="flex items-center justify-between pt-1">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{APP_NAME}</h1>
            <p className="text-xs text-muted-foreground">
              Offline mental math &amp; algebra practice
            </p>
          </div>
          <Badge variant={streakInfo.todayQualified ? "default" : "secondary"}>
            {streakInfo.todayQualified ? "Goal met" : "In progress"}
          </Badge>
        </header>

        <Card>
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <div className="flex size-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400">
                <Flame className="size-6" aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold leading-none tabular-nums">
                  {streakInfo.currentStreak}{" "}
                  <span className="text-sm font-normal text-muted-foreground">
                    {streakInfo.currentStreak === 1 ? "day" : "days"}
                  </span>
                </span>
                <span className="mt-1 text-xs text-muted-foreground">
                  {streakInfo.todayQualified
                    ? "Daily goal complete"
                    : `${Math.max(0, dailyGoal - streakInfo.todayAnswered)} more today to keep streak`}
                </span>
              </div>
            </div>
            <ProgressRing current={streakInfo.todayAnswered} goal={dailyGoal} />
          </CardContent>
        </Card>

        {lastConfig && lastMeta && (
          <Button
            type="button"
            size="lg"
            className="h-14 justify-between px-4"
            onClick={() => void handlePlayAgain()}
          >
            <div className="flex items-center gap-3 text-left">
              <RotateCcw className="size-5 shrink-0" aria-hidden="true" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold">Play again</span>
                <span className="text-xs opacity-80">
                  {lastMeta.name} ·{" "}
                  {lastMeta.levels[lastConfig.level - 1]?.label ?? `Level ${lastConfig.level}`} ·{" "}
                  {lastConfig.mode === "endless" ? "Endless" : `${lastConfig.targetCount} Qs`}
                </span>
              </div>
            </div>
            <Play className="size-4 shrink-0" aria-hidden="true" />
          </Button>
        )}

        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm font-semibold text-muted-foreground">Categories</h2>
          <div className="grid grid-cols-1 gap-2.5">
            {CATEGORIES.map((cat) => {
              const style = CATEGORY_STYLE[cat.id];
              const Icon = style.icon;
              return (
                <Card
                  key={cat.id}
                  className="cursor-pointer transition-colors duration-150 active:bg-accent/50"
                  onClick={() => navigate(`/setup/${cat.id}`)}
                >
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 py-3.5">
                    <div className="flex items-center gap-3 pr-2">
                      <div
                        className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${style.badgeClass}`}
                      >
                        <Icon className="size-5" aria-hidden="true" />
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <CardTitle className="text-base">{cat.name}</CardTitle>
                        <CardDescription className="text-xs">{cat.description}</CardDescription>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Badge variant="outline" className="tabular-nums">
                        {cat.levels.length} {cat.levels.length === 1 ? "level" : "levels"}
                      </Badge>
                      <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                    </div>
                  </CardHeader>
                </Card>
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
