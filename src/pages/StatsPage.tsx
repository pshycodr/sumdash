import { BarChart3, Flame, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Progress } from "@/components/ui/progress";
import { type AttemptRecord, db, getLocalDateString, type SessionRecord } from "@/db";
import {
  buildHeatmap,
  type CategoryLevelStat,
  computeCategoryLevelStats,
  computeStreaks,
  type HeatmapDay,
} from "@/db/stats";
import { CATEGORIES, getCategoryMeta } from "@/engine";
import { cn } from "@/lib/utils";
import { useSettingsStore } from "@/stores/settings";

function formatSec(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function StatsPage() {
  const navigate = useNavigate();
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);

  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      const [s, a] = await Promise.all([db.sessions.toArray(), db.attempts.toArray()]);
      if (!active) return;
      setSessions(s);
      setAttempts(a);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <AppShell>
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Loading stats…
        </div>
      </AppShell>
    );
  }

  const today = getLocalDateString();
  const streaks = computeStreaks(attempts, dailyGoal, today);
  const heatmap = buildHeatmap(attempts, dailyGoal, today, 84);
  const catLevelStats = computeCategoryLevelStats(sessions, attempts);

  const totalAnswered = attempts.filter((a) => a.result !== "skipped").length;
  const totalCorrect = attempts.filter((a) => a.result === "correct").length;
  const overallAcc = attempts.length > 0 ? Math.round((totalCorrect / attempts.length) * 100) : 0;
  const completedSessions = sessions.filter((s) => s.status === "completed").length;

  // Group heatmap into 12 columns of 7 days
  const weeks: HeatmapDay[][] = [];
  for (let i = 0; i < heatmap.length; i += 7) {
    weeks.push(heatmap.slice(i, i + 7));
  }

  // Day drawer breakdown
  const dayBreakdown = selectedDay
    ? (() => {
        const byKey = new Map<
          string,
          { category: string; level: number; attempts: AttemptRecord[] }
        >();
        for (const a of selectedDay.attempts) {
          const [cat, lvlStr] = a.problemId.split(":");
          const lvl = Number(lvlStr) || 1;
          const key = `${cat}:${lvl}`;
          const entry = byKey.get(key) ?? {
            category: cat ?? "tables",
            level: lvl,
            attempts: [],
          };
          entry.attempts.push(a);
          byKey.set(key, entry);
        }
        return Array.from(byKey.values());
      })()
    : [];

  return (
    <AppShell>
      <div className="flex flex-col gap-4 pb-4">
        <header className="pt-1">
          <h1 className="text-xl font-bold tracking-tight">Stats</h1>
          <p className="text-xs text-muted-foreground">
            Streaks, 12-week activity, and per-level accuracy
          </p>
        </header>

        {attempts.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
              <BarChart3 className="size-10 text-muted-foreground" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold">No practice yet</p>
                <p className="text-xs text-muted-foreground">
                  Finish a session to see your streak, heatmap, and speed breakdown.
                </p>
              </div>
              <Button type="button" className="min-h-12" onClick={() => navigate("/")}>
                Start practicing
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Streak & Daily goal */}
            <div className="grid grid-cols-2 gap-2.5">
              <Card>
                <CardContent className="flex items-center gap-3 py-3.5">
                  <Flame className="size-6 shrink-0 text-primary" />
                  <div>
                    <p className="text-xl font-bold tabular-nums">{streaks.currentStreak}d</p>
                    <p className="text-xs text-muted-foreground">Current streak</p>
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="flex items-center gap-3 py-3.5">
                  <Trophy className="size-6 shrink-0 text-primary" />
                  <div>
                    <p className="text-xl font-bold tabular-nums">{streaks.longestStreak}d</p>
                    <p className="text-xs text-muted-foreground">Longest streak</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardContent className="flex flex-col gap-2 py-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Today&apos;s goal</span>
                  <span className="tabular-nums text-muted-foreground">
                    {streaks.todayAnswered} / {dailyGoal} answered
                  </span>
                </div>
                <Progress
                  value={Math.min(
                    100,
                    dailyGoal > 0 ? (streaks.todayAnswered / dailyGoal) * 100 : 0,
                  )}
                />
              </CardContent>
            </Card>

            {/* 12-week heatmap */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">Last 12 Weeks</CardTitle>
                <CardDescription className="text-xs">
                  Tap any day to inspect details
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-12 gap-1.5">
                  {weeks.map((week, wi) => (
                    <div key={wi} className="flex flex-col gap-1.5">
                      {week.map((day) => {
                        const intensity =
                          day.answered === 0
                            ? "bg-muted/50"
                            : day.qualifies
                              ? "bg-primary"
                              : "bg-primary/40";
                        return (
                          <button
                            key={day.localDate}
                            type="button"
                            aria-label={`${day.localDate}: ${day.answered} answered`}
                            onClick={() => setSelectedDay(day)}
                            className={cn(
                              "aspect-square w-full rounded-[3px] transition-opacity active:opacity-75",
                              intensity,
                            )}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* All-time totals */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">All-Time</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-lg font-bold tabular-nums">{completedSessions}</p>
                  <p className="text-[11px] text-muted-foreground">Sessions</p>
                </div>
                <div>
                  <p className="text-lg font-bold tabular-nums">{totalAnswered}</p>
                  <p className="text-[11px] text-muted-foreground">Answered</p>
                </div>
                <div>
                  <p className="text-lg font-bold tabular-nums">{overallAcc}%</p>
                  <p className="text-[11px] text-muted-foreground">Accuracy</p>
                </div>
              </CardContent>
            </Card>

            {/* Per category & level */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold">By Category &amp; Level</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-2.5">
                {catLevelStats.map((stat: CategoryLevelStat) => {
                  const cat = CATEGORIES.find((c) => c.id === stat.category);
                  const lvlLabel =
                    cat?.levels.find((l) => l.level === stat.level)?.label ?? `Level ${stat.level}`;
                  return (
                    <div
                      key={`${stat.category}:${stat.level}`}
                      className="flex items-center justify-between border-b border-border/50 pb-2 text-sm last:border-0 last:pb-0"
                    >
                      <div className="flex flex-col">
                        <span className="font-medium">
                          {cat?.name ?? stat.category} · {lvlLabel}
                        </span>
                        <span className="text-xs text-muted-foreground tabular-nums">
                          Median {formatSec(stat.medianTimeMs)}
                          {stat.bestSessionAccuracy !== null
                            ? ` · Best ${Math.round(stat.bestSessionAccuracy * 100)}%`
                            : ""}
                        </span>
                      </div>
                      <Badge variant="outline" className="tabular-nums">
                        {Math.round(stat.accuracy * 100)}% ({stat.total})
                      </Badge>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Day detail drawer */}
      <Drawer
        open={selectedDay !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedDay(null);
        }}
      >
        <DrawerContent className="mx-auto max-w-[430px]">
          <DrawerHeader>
            <DrawerTitle>{selectedDay?.localDate}</DrawerTitle>
            <DrawerDescription>
              {selectedDay?.answered ?? 0} answered ·{" "}
              {Math.round((selectedDay?.accuracy ?? 0) * 100)}% accuracy · avg{" "}
              {formatSec(selectedDay?.avgTimeMs ?? 0)}
            </DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-2 px-4 pb-6">
            {dayBreakdown.length === 0 ? (
              <p className="text-sm text-muted-foreground">No questions practiced on this day.</p>
            ) : (
              dayBreakdown.map((item) => {
                const meta = getCategoryMeta(item.category as (typeof CATEGORIES)[number]["id"]);
                const lvlLabel =
                  meta.levels.find((l) => l.level === item.level)?.label ?? `Level ${item.level}`;
                const c = item.attempts.filter((a) => a.result === "correct").length;
                const avg = item.attempts.reduce((s, a) => s + a.timeMs, 0) / item.attempts.length;
                return (
                  <div
                    key={`${item.category}:${item.level}`}
                    className="flex items-center justify-between rounded-md border border-border p-3 text-sm"
                  >
                    <span>
                      {meta.name} · {lvlLabel}
                    </span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {c}/{item.attempts.length} · {formatSec(avg)}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </DrawerContent>
      </Drawer>
    </AppShell>
  );
}
