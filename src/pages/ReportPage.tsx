import { ArrowLeft, ArrowRight, ShareNetwork, X } from "@phosphor-icons/react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { toast } from "sonner";
import { Choice } from "@/components/squared/Choice";
import { handleSheetFinishedNotifications } from "@/notifications/scheduler";
import { showMath } from "@/components/squared/display";
import { PenRing } from "@/components/squared/PenRing";
import {
  formatReportDuration,
  formatReportSec,
  getMarginNote,
} from "@/components/squared/reportHelpers";
import { SqMissingSession } from "@/components/squared/SqMissingSession";
import { SqShell } from "@/components/squared/SqShell";
import { Tick } from "@/components/squared/Tick";
import { type SessionRecord, getSessionWithAttempts } from "@/db";
import { computeSessionReport } from "@/db/stats";
import { getCategoryMeta } from "@/engine";
import { shareText } from "@/platform/share";
import {
  configFromSession,
  getReviewMeta,
  getSessionConfig,
  mergeReviewAttempts,
  type MergedAttempt,
} from "@/stores/reviewMeta";
import { useActiveSessionStore } from "@/stores/session";

type SheetFilter = "all" | "mistakes";

export function ReportPage() {
  const { sessionId } = useParams({ from: "/report/$sessionId" });
  const navigate = useNavigate();
  const startNewSession = useActiveSessionStore((s) => s.startNewSession);
  const startReviewSession = useActiveSessionStore((s) => s.startReviewSession);

  const [session, setSession] = useState<SessionRecord | undefined>();
  const [attempts, setAttempts] = useState<MergedAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<SheetFilter>("all");
  const notifiedSessionRef = useRef<string | null>(null);

  useEffect(() => {
    if (loading || !session || attempts.length === 0) return;
    if (notifiedSessionRef.current !== session.id) {
      notifiedSessionRef.current = session.id;
      void handleSheetFinishedNotifications(session, attempts);
    }
  }, [loading, session, attempts]);

  useEffect(() => {
    if (!sessionId) return;
    let active = true;
    void (async () => {
      const data = await getSessionWithAttempts(sessionId);
      if (!active) return;
      const reviewMeta = getReviewMeta(sessionId);
      if (reviewMeta && data.session) {
        const [parentData, ...priorReviews] = await Promise.all([
          getSessionWithAttempts(reviewMeta.parentSessionId),
          ...reviewMeta.reviewSessionIds
            .filter((id) => id !== sessionId)
            .map((id) => getSessionWithAttempts(id)),
        ]);
        if (!active) return;
        if (parentData.session && parentData.attempts.length > 0) {
          setSession(data.session);
          setAttempts(
            mergeReviewAttempts(parentData.attempts, [
              ...priorReviews.map((r) => r.attempts),
              data.attempts,
            ]),
          );
          setLoading(false);
          return;
        }
      }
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
      <SqShell hideNav>
        <div className="cover" data-on="">
          <div>
            <div className="cover__title hand">Marking sheet…</div>
            <p>Adding up your answers.</p>
          </div>
        </div>
      </SqShell>
    );
  }

  if (!session) {
    return (
      <SqShell hideNav>
        <SqMissingSession
          title="Sheet not found"
          description="This marked sheet is no longer saved on this device."
          onBack={() => void navigate({ to: "/" })}
        />
      </SqShell>
    );
  }

  const report = computeSessionReport(session, attempts);
  const meta = getCategoryMeta(session.category);
  const accuracyPct = Math.round(report.accuracy * 100);
  const mistakeCount = report.wrongAttempts.length;

  const visibleAttempts =
    filter === "mistakes"
      ? attempts.filter((a) => a.result === "wrong" || a.result === "timeout")
      : attempts;

  const maxBarMs = Math.max(1000, ...report.perQuestion.map((q) => q.timeMs));

  const handlePlayAgain = async () => {
    const config =
      getReviewMeta(session.id)?.originalConfig ??
      getSessionConfig(session.id) ??
      configFromSession(session);
    const id = await startNewSession(config);
    void navigate({ to: "/play/$sessionId", params: { sessionId: id }, replace: true });
  };

  const handleReviewMistakes = async () => {
    if (report.wrongAttempts.length === 0) return;
    const ids = report.wrongAttempts.map((a) => a.problemId);
    const id = await startReviewSession(session, ids);
    void navigate({ to: "/play/$sessionId", params: { sessionId: id }, replace: true });
  };

  const handleShare = async () => {
    const summary = [
      `Sumdash — ${meta.name}`,
      `Accuracy: ${accuracyPct}% (${report.correct}/${report.totalPresented})`,
      `Answered: ${report.totalAnswered} · Wrong: ${report.wrong} · Skipped: ${report.skipped}`,
      `Avg time: ${formatReportSec(report.avgTimeMs)} · Median: ${formatReportSec(report.medianTimeMs)}`,
      `Duration: ${formatReportDuration(report.durationMs)}`,
    ].join("\n");
    const ok = await shareText("Sumdash Session Report", summary);
    if (ok) toast.success("Summary ready to share");
  };

  return (
    <SqShell hideNav>
      <header className="bar bar--results">
        <button
          type="button"
          className="square"
          aria-label="Back to Practise"
          onClick={() => void navigate({ to: "/" })}
        >
          <ArrowLeft size={20} weight="bold" />
        </button>

        <div>
          <span>Marked sheet</span>
          <small>
            {meta.name} · {formatReportDuration(report.durationMs)}
          </small>
        </div>

        <button
          type="button"
          className="square"
          aria-label="Share"
          onClick={() => void handleShare()}
        >
          <ShareNetwork size={20} weight="bold" />
        </button>
      </header>

      <div className="scroll scroll--sheet">
        {attempts.length === 0 ? (
          <div className="blank">
            <p className="hand">Nothing marked yet</p>
            <p>No questions were answered on this sheet.</p>
          </div>
        ) : (
          <>
            <div className="score">
              <div className="hand">
                <PenRing />
                <span>
                  {report.correct}/{report.totalPresented}
                </span>
              </div>
              <p>
                <span>
                  <b className="hand">{accuracyPct}%</b> accuracy
                </span>
                <span>
                  <b className="hand">{formatReportSec(report.medianTimeMs)}</b> median
                </span>
              </p>
            </div>

            <div className="note hand">
              {getMarginNote(accuracyPct, report.correct, report.totalPresented)}
            </div>

            {mistakeCount > 0 && (
              <Choice
                name="sheet-filter"
                items={["all", "mistakes"] as const}
                value={filter}
                onPick={setFilter}
                label={(v) => (v === "all" ? `All ${attempts.length}` : `Mistakes ${mistakeCount}`)}
              />
            )}

            <ul className="marked">
              {visibleAttempts.map((a, i) => (
                <li
                  key={a.id}
                  data-corrected={a.correctedOnRetry ? "" : undefined}
                  style={{ "--i": i } as CSSProperties}
                >
                  <span className="hand">
                    {showMath(a.prompt)}
                    {a.correctedOnRetry ? (
                      <>
                        {a.initialUserInput && (
                          <>
                            {" "}
                            <s>{showMath(a.initialUserInput)}</s>
                          </>
                        )}
                        <em>{showMath(a.expectedDisplay)}</em>
                        <span className="marked__retry">Corrected on retry</span>
                      </>
                    ) : a.result === "correct" ? (
                      <> = {showMath(a.expectedDisplay)}</>
                    ) : (
                      <>
                        {a.userInput ? (
                          <>
                            {" "}
                            <s>{showMath(a.userInput)}</s>
                          </>
                        ) : a.result === "timeout" ? (
                          <>
                            {" "}
                            <s>time&apos;s up</s>
                          </>
                        ) : (
                          <>
                            {" "}
                            <s>skipped</s>
                          </>
                        )}
                        <em>{showMath(a.expectedDisplay)}</em>
                      </>
                    )}
                  </span>
                  <small className="hand">{formatReportSec(a.timeMs)}</small>
                  {a.result === "correct" ? <Tick /> : <X size={18} weight="bold" />}
                </li>
              ))}
            </ul>

            <h2 className="h2">Answers</h2>
            <div className="figures figures--four">
              <span>
                <b className="hand">{report.totalAnswered}</b>Answered
              </span>
              <span>
                <b className="hand">{report.correct}</b>Correct
              </span>
              <span>
                <b className="hand">{report.wrong}</b>Wrong
              </span>
              <span>
                <b className="hand">{report.skipped}</b>Skipped
              </span>
            </div>

            {report.perQuestion.length > 0 && (
              <>
                <h2 className="h2">Time per question</h2>
                <div className="bars" data-many={report.perQuestion.length > 20 ? "" : undefined}>
                  {report.perQuestion.map((q) => (
                    <i
                      key={q.index}
                      data-miss={q.isWrong ? "" : undefined}
                      style={{
                        height: `${Math.max(8, Math.round((q.timeMs / maxBarMs) * 100))}%`,
                      }}
                      title={`#${q.index}: ${formatReportSec(q.timeMs)}`}
                    />
                  ))}
                </div>
                <p className="bars__key">Red bars mark mistakes or timeouts</p>
              </>
            )}

            <h2 className="h2">Timing</h2>
            <div className="figures">
              <span>
                <b className="hand">{formatReportSec(report.avgTimeMs)}</b>Average
              </span>
              <span>
                <b className="hand">{formatReportSec(report.medianTimeMs)}</b>Median
              </span>
              <span>
                <b className="hand">{formatReportDuration(report.durationMs)}</b>Duration
              </span>
              <span>
                <b className="hand">{formatReportSec(report.fastestTimeMs)}</b>Fastest
              </span>
              <span>
                <b className="hand">{formatReportSec(report.slowestTimeMs)}</b>Slowest
              </span>
              <span>
                <b className="hand">
                  {formatReportSec(report.avgCorrectTimeMs)} /{" "}
                  {formatReportSec(report.avgWrongTimeMs)}
                </b>
                Right / Wrong
              </span>
            </div>

            {report.typeBreakdown.length > 0 && (
              <>
                <h2 className="h2">By question type</h2>
                <ul className="rows">
                  {report.typeBreakdown.map((row) => (
                    <li key={row.problemType}>
                      <span>{row.problemType}</span>
                      <span className="hand">
                        {formatReportSec(row.avgTimeMs)} ·{" "}
                        <b>
                          {Math.round(row.accuracy * 100)}% ({row.correct}/{row.total})
                        </b>
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </div>

      <footer className="actions">
        {mistakeCount > 0 ? (
          <>
            <button type="button" className="btn" onClick={() => void handleReviewMistakes()}>
              <span>
                Review {mistakeCount} mistake{mistakeCount === 1 ? "" : "s"}
              </span>
              <ArrowRight size={20} weight="bold" />
            </button>
            <button type="button" className="link" onClick={() => void handlePlayAgain()}>
              New sheet, same settings
            </button>
          </>
        ) : (
          <button type="button" className="btn" onClick={() => void handlePlayAgain()}>
            <span>New sheet, same settings</span>
            <ArrowRight size={20} weight="bold" />
          </button>
        )}
      </footer>
    </SqShell>
  );
}
