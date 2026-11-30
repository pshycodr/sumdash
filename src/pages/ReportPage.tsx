import { Home, RotateCcw, Share2, Wrench } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Bar, BarChart, CartesianGrid, Cell, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { type AttemptRecord, getSessionWithAttempts, type SessionRecord } from "@/db";
import { computeSessionReport } from "@/db/stats";
import { getCategoryMeta } from "@/engine";
import { shareText } from "@/platform/share";
import { useActiveSessionStore } from "@/stores/session";
import type { SessionConfig } from "@/stores/settings";

function formatDuration(ms: number): string {
  const sec = Math.round(ms / 1000);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function formatSec(ms: number | null): string {
  if (ms === null) return "—";
  return `${(ms / 1000).toFixed(1)}s`;
}

const chartConfig: ChartConfig = {
  timeSec: {
    label: "Time (s)",
    color: "var(--chart-1)",
  },
};

export function ReportPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const startNewSession = useActiveSessionStore((s) => s.startNewSession);
  const startReviewSession = useActiveSessionStore((s) => s.startReviewSession);

  const [session, setSession] = useState<SessionRecord | undefined>();
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    void (async () => {
      const data = await getSessionWithAttempts(sessionId);
      if (!active) return;
      setSession(data.session);
      setAttempts(data.attempts);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [sessionId]);

  if (loading) {
    return (
      <AppShell hideNav>
        <div className="flex flex-1 items-center justify-center text-sm text-muted-foreground">
          Loading report…
        </div>
      </AppShell>
    );
  }

  if (!session) {
    return (
      <AppShell hideNav>
        <div className="flex flex-1 flex-col items-center justify-center gap-4">
          <p className="text-sm text-muted-foreground">Session not found.</p>
          <Button type="button" onClick={() => navigate("/")}>
            Home
          </Button>
        </div>
      </AppShell>
    );
  }

  const report = computeSessionReport(session, attempts);
  const meta = getCategoryMeta(session.category);
  const accuracyPct = Math.round(report.accuracy * 100);

  const chartData = report.perQuestion.map((q) => ({
    q: `#${q.index}`,
    timeSec: Number((q.timeMs / 1000).toFixed(2)),
    isWrong: q.isWrong,
  }));

  const handlePlayAgain = async () => {
    const maxLevel = Math.max(...session.levels, 1);
    const config: SessionConfig = {
      category: session.category,
      level: maxLevel,
      levelMode: session.levels.length > 1 ? "upTo" : "single",
      mode: session.mode,
      targetCount: session.targetCount ?? 25,
      timeLimitMs: session.timeLimitMs,
    };
    const id = await startNewSession(config);
    navigate(`/play/${id}`, { replace: true });
  };

  const handleReviewMistakes = async () => {
    if (report.wrongAttempts.length === 0) return;
    const ids = report.wrongAttempts.map((a) => a.problemId);
    const id = await startReviewSession(session, ids);
    navigate(`/play/${id}`, { replace: true });
  };

  const handleShare = async () => {
    const summary = [
      `Sumdash — ${meta.name}`,
      `Accuracy: ${accuracyPct}% (${report.correct}/${report.totalPresented})`,
      `Answered: ${report.totalAnswered} · Wrong: ${report.wrong} · Skipped: ${report.skipped}`,
      `Avg time: ${formatSec(report.avgTimeMs)} · Median: ${formatSec(report.medianTimeMs)}`,
      `Duration: ${formatDuration(report.durationMs)}`,
    ].join("\n");
    const ok = await shareText("Sumdash Session Report", summary);
    if (ok) toast.success("Summary ready to share");
  };

  return (
    <AppShell hideNav>
      <div className="flex flex-col gap-4 pb-6">
        <header className="flex items-center justify-between pt-1">
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              {accuracyPct >= 90
                ? "Unstoppable!"
                : accuracyPct >= 70
                  ? "Solid Run!"
                  : "Session Report"}
            </h1>
            <p className="text-xs text-muted-foreground">
              {meta.name} · {formatDuration(report.durationMs)}
            </p>
          </div>
          <Badge
            variant={accuracyPct >= 70 ? "default" : "secondary"}
            className="text-base font-bold tabular-nums"
          >
            {accuracyPct}%
          </Badge>
        </header>

        {/* Core counts */}
        <div className="grid grid-cols-4 gap-2">
          <Card>
            <CardContent className="flex flex-col items-center py-3 px-1">
              <span className="text-lg font-bold tabular-nums">{report.totalAnswered}</span>
              <span className="text-[11px] text-muted-foreground">Answered</span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center py-3 px-1">
              <span className="text-lg font-bold text-primary tabular-nums">{report.correct}</span>
              <span className="text-[11px] text-muted-foreground">Correct</span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center py-3 px-1">
              <span className="text-lg font-bold text-destructive tabular-nums">
                {report.wrong}
              </span>
              <span className="text-[11px] text-muted-foreground">Wrong</span>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="flex flex-col items-center py-3 px-1">
              <span className="text-lg font-bold tabular-nums">{report.skipped}</span>
              <span className="text-[11px] text-muted-foreground">Skipped</span>
            </CardContent>
          </Card>
        </div>

        {/* Timing stats */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Timing</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-y-3 gap-x-2 text-center">
            <div>
              <p className="text-sm font-semibold tabular-nums">{formatSec(report.avgTimeMs)}</p>
              <p className="text-[11px] text-muted-foreground">Average</p>
            </div>
            <div>
              <p className="text-sm font-semibold tabular-nums">{formatSec(report.medianTimeMs)}</p>
              <p className="text-[11px] text-muted-foreground">Median</p>
            </div>
            <div>
              <p className="text-sm font-semibold tabular-nums">
                {formatDuration(report.durationMs)}
              </p>
              <p className="text-[11px] text-muted-foreground">Duration</p>
            </div>
            <div>
              <p className="text-sm font-semibold tabular-nums">
                {formatSec(report.fastestTimeMs)}
              </p>
              <p className="text-[11px] text-muted-foreground">Fastest</p>
            </div>
            <div>
              <p className="text-sm font-semibold tabular-nums">
                {formatSec(report.slowestTimeMs)}
              </p>
              <p className="text-[11px] text-muted-foreground">Slowest</p>
            </div>
            <div>
              <p className="text-sm font-semibold tabular-nums">
                {formatSec(report.avgCorrectTimeMs)} / {formatSec(report.avgWrongTimeMs)}
              </p>
              <p className="text-[11px] text-muted-foreground">Right / Wrong</p>
            </div>
          </CardContent>
        </Card>

        {/* Time per question chart */}
        {chartData.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Time per Question</CardTitle>
              <CardDescription className="text-xs">
                Wrong and timed-out questions highlighted
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={chartConfig} className="h-44 w-full">
                <BarChart data={chartData}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="q" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} width={30} unit="s" />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="timeSec" radius={[4, 4, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.q}
                        fill={entry.isWrong ? "var(--destructive)" : "var(--chart-1)"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        )}

        {/* Breakdown by problem type */}
        {report.typeBreakdown.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">By Problem Type</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              {report.typeBreakdown.map((item) => (
                <div
                  key={item.problemType}
                  className="flex items-center justify-between border-b border-border/50 pb-2 last:border-0 last:pb-0"
                >
                  <span className="text-sm capitalize">
                    {item.problemType.replaceAll("-", " ")}
                  </span>
                  <div className="flex items-center gap-3 text-xs tabular-nums">
                    <span className="text-muted-foreground">{formatSec(item.avgTimeMs)}</span>
                    <Badge variant="outline">
                      {Math.round(item.accuracy * 100)}% ({item.correct}/{item.total})
                    </Badge>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Wrong questions */}
        {report.wrongAttempts.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">
                Mistakes ({report.wrongAttempts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2.5">
              {report.wrongAttempts.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-1 rounded-md border border-border/60 p-2.5 text-sm"
                >
                  <span className="font-medium tabular-nums">{a.prompt}</span>
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-destructive">
                      Yours: {a.result === "timeout" ? "Timed out" : a.userInput || "—"}
                    </span>
                    <span className="text-primary">Answer: {a.expectedDisplay}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button type="button" className="min-h-12" onClick={() => void handlePlayAgain()}>
            <RotateCcw className="size-4" data-icon="inline-start" />
            Play again
          </Button>
          {report.wrongAttempts.length > 0 ? (
            <Button
              type="button"
              variant="secondary"
              className="min-h-12"
              onClick={() => void handleReviewMistakes()}
            >
              <Wrench className="size-4" data-icon="inline-start" />
              Review mistakes
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              className="min-h-12"
              onClick={() => void handleShare()}
            >
              <Share2 className="size-4" data-icon="inline-start" />
              Share
            </Button>
          )}
          {report.wrongAttempts.length > 0 && (
            <Button
              type="button"
              variant="outline"
              className="min-h-12"
              onClick={() => void handleShare()}
            >
              <Share2 className="size-4" data-icon="inline-start" />
              Share
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className={report.wrongAttempts.length > 0 ? "min-h-12" : "col-span-2 min-h-12"}
            onClick={() => navigate("/")}
          >
            <Home className="size-4" data-icon="inline-start" />
            Home
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
