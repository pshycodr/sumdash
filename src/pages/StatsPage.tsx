import { ArrowRight } from "@phosphor-icons/react";
import { type CSSProperties, useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { SqShell } from "@/components/squared/SqShell";
import {
  type AttemptRecord,
  getAllAttempts,
  getAllSessions,
  getLocalDateString,
  type SessionRecord,
} from "@/db";
import { computeTableFacts, computeWeeklyMedians } from "@/db/facts";
import {
  buildHeatmap,
  computeCategoryLevelStats,
  computeStreaks,
  type HeatmapDay,
} from "@/db/stats";
import { type CategoryId, getCategoryMeta } from "@/engine";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

function formatSec(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function intensityLevel(answeredCount: number, dailyGoal: number): "1" | "2" | "3" | undefined {
  if (answeredCount <= 0) return undefined;
  if (answeredCount >= dailyGoal) return "3";
  if (answeredCount >= Math.max(1, Math.ceil(dailyGoal / 2))) return "2";
  return "1";
}

export function StatsPage() {
  const navigate = useNavigate();
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);
  const startWeakDrill = useActiveSessionStore((s) => s.startWeakDrill);

  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [selectedDay, setSelectedDay] = useState<HeatmapDay | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [s, a] = await Promise.all([getAllSessions(), getAllAttempts()]);
        if (!active) return;
        setSessions(s);
        setAttempts(a);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <SqShell>
        <div className="scroll">
          <h1 className="h1">Progress</h1>
          <div className="blank">
            <p className="hand">Loading progress…</p>
          </div>
        </div>
      </SqShell>
    );
  }

  const today = getLocalDateString();
  const streaks = computeStreaks(attempts, dailyGoal, today);
  const heatmap = buildHeatmap(attempts, dailyGoal, today, 84);
  const catLevelStats = computeCategoryLevelStats(sessions, attempts);
  const { weakFacts } = computeTableFacts(attempts);
  const weeklyMedians = computeWeeklyMedians(attempts, today, 12);
  const activeWeeks = weeklyMedians.filter((w) => w.medianMs !== null);
  const maxWeekMs = Math.max(2000, ...activeWeeks.map((w) => w.medianMs ?? 0));
  const chartPath = activeWeeks
    .map((w, idx) => {
      const x = 36 + (w.weekIndex / 11) * 268;
      const y = 92 - ((w.medianMs ?? 0) / maxWeekMs) * 74;
      return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");

  const totalAnswered = attempts.filter((a) => a.result !== "skipped").length;
  const totalCorrect = attempts.filter((a) => a.result === "correct").length;
  const overallAcc = attempts.length > 0 ? Math.round((totalCorrect / attempts.length) * 100) : 0;
  const completedSessions = sessions.filter((s) => s.status === "completed").length;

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
        return Array.from(byKey.values()).map((entry) => {
          const correct = entry.attempts.filter((a) => a.result === "correct").length;
          const acc = Math.round((correct / entry.attempts.length) * 100);
          let catName = entry.category;
          let lvlName = `L${entry.level}`;
          try {
            const meta = getCategoryMeta(entry.category as CategoryId);
            catName = meta.name;
            lvlName = meta.levels[entry.level - 1]?.label ?? `L${entry.level}`;
          } catch {
            // fallback
          }
          return {
            key: `${entry.category}:${entry.level}`,
            catName,
            lvlName,
            total: entry.attempts.length,
            correct,
            acc,
          };
        });
      })()
    : [];

  return (
    <SqShell>
      <div className="scroll">
        <h1 className="h1">Progress</h1>

        <div className="figures">
          <span>
            <b className="hand">{streaks.currentStreak}</b>Current
          </span>
          <span>
            <b className="hand">{streaks.longestStreak}</b>Best
          </span>
          <span>
            <b className="hand">{completedSessions}</b>Sheets
          </span>
        </div>

        <div
          className="goal"
          style={
            {
              "--p": Math.min(1, streaks.todayAnswered / Math.max(1, dailyGoal)),
            } as CSSProperties
          }
        >
          <div>
            <span>Today&apos;s goal</span>
            <span>
              <b className="hand">{streaks.todayAnswered}</b> / {dailyGoal}
            </span>
          </div>
          <i />
        </div>

        <div className="figures figures--two">
          <span>
            <b className="hand">{totalAnswered}</b>Sums answered
          </span>
          <span>
            <b className="hand">{overallAcc}%</b>Accuracy
          </span>
        </div>

        <h2 className="h2">Last 12 weeks</h2>
        <p className="tip">Tap any square for that day&apos;s breakdown.</p>

        <div className="calendar" role="group" aria-label="12-week practice calendar">
          {heatmap.map((day) => {
            const v = intensityLevel(day.answered, dailyGoal);
            const selected = selectedDay?.localDate === day.localDate;
            return (
              <button
                key={day.localDate}
                type="button"
                data-v={v}
                aria-pressed={selected}
                aria-label={`${day.localDate}: ${day.answered} answered`}
                onClick={() =>
                  setSelectedDay((prev) => (prev?.localDate === day.localDate ? null : day))
                }
              />
            );
          })}
        </div>

        {selectedDay && (
          <>
            <div className="daynote hand">
              {selectedDay.localDate} · {selectedDay.answered} answered ({selectedDay.correct}{" "}
              right)
            </div>
            {dayBreakdown.length > 0 && (
              <ul className="rows rows--day">
                {dayBreakdown.map((item) => (
                  <li key={item.key}>
                    <span>
                      {item.catName} · {item.lvlName}
                    </span>
                    <b className="hand">
                      {item.correct}/{item.total} ({item.acc}%)
                    </b>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {attempts.length === 0 ? (
          <div className="blank">
            <p className="hand">No marked sheets yet.</p>
            <p>Finish a sheet from Practise and your progress will appear here.</p>
            <button
              type="button"
              className="btn"
              style={{ justifyContent: "center" }}
              onClick={() => void navigate({ to: "/" })}
            >
              Open Practise
            </button>
          </div>
        ) : (
          <>
            {activeWeeks.length > 0 && (
              <>
                <h2 className="h2">12-week median speed</h2>
                <svg className="chart" viewBox="0 0 320 110" aria-label="12-week median speed">
                  <line x1="36" y1="18" x2="304" y2="18" />
                  <line x1="36" y1="55" x2="304" y2="55" />
                  <line x1="36" y1="92" x2="304" y2="92" />
                  <text x="30" y="22">
                    {formatSec(maxWeekMs)}
                  </text>
                  <text x="30" y="59">
                    {formatSec(Math.round(maxWeekMs / 2))}
                  </text>
                  <text x="30" y="96">
                    0s
                  </text>
                  {activeWeeks.length > 1 && <path d={chartPath} pathLength={1} />}
                  {activeWeeks.map((w, idx) => {
                    const x = 36 + (w.weekIndex / 11) * 268;
                    const y = 92 - ((w.medianMs ?? 0) / maxWeekMs) * 74;
                    return (
                      <circle
                        key={w.weekStart}
                        cx={x}
                        cy={y}
                        r={4.5}
                        style={{ "--i": idx } as CSSProperties}
                      />
                    );
                  })}
                </svg>
              </>
            )}

            {weakFacts.length > 0 && (
              <>
                <h2 className="h2">Weak facts</h2>
                <ul className="rows rows--weak">
                  {weakFacts.map((wf) => (
                    <li key={wf.key}>
                      <span className="hand">
                        {wf.a} × {wf.b}
                      </span>
                      <b className="hand">
                        {wf.medianMs !== null ? formatSec(wf.medianMs) : `${wf.wrongCount} wrong`}
                      </b>
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    void startWeakDrill(weakFacts.map((w) => w.problemId)).then((id) =>
                      navigate({ to: "/play/$sessionId", params: { sessionId: id } }),
                    );
                  }}
                >
                  <span>Practise weak sums (3×)</span>
                  <ArrowRight size={20} weight="bold" />
                </button>
              </>
            )}

            {catLevelStats.length > 0 && (
              <>
                <h2 className="h2">By subject and level</h2>
                <ul className="rows rows--levels">
                  {catLevelStats.map((row) => {
                    const meta = getCategoryMeta(row.category);
                    const lvlLabel = meta.levels[row.level - 1]?.label ?? `L${row.level}`;
                    return (
                      <li key={`${row.category}:${row.level}`}>
                        <div>
                          <strong>{meta.name}</strong>
                          <small>
                            {lvlLabel} · {row.total} sums
                          </small>
                        </div>
                        <span className="hand">
                          {formatSec(row.medianTimeMs)} · <b>{Math.round(row.accuracy * 100)}%</b>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </SqShell>
  );
}
