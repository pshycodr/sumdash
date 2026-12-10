import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { ArrowRight, Pause, Play, X } from "@phosphor-icons/react";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { showMath } from "@/components/squared/display";
import {
  CHEER_MESSAGES,
  correctLenAttr,
  formatPlayTime,
  getExtraRows,
  type PlayFeedback,
  promptLenAttr,
} from "@/components/squared/playHelpers";
import { SqAnswerField } from "@/components/squared/SqAnswerField";
import { SqKeypad } from "@/components/squared/SqKeypad";
import { SqMissingSession } from "@/components/squared/SqMissingSession";
import { SqPairFields } from "@/components/squared/SqPairFields";
import { SqPauseCover } from "@/components/squared/SqPauseCover";
import { SqShell } from "@/components/squared/SqShell";
import { PenRing } from "@/components/squared/PenRing";
import { Tick } from "@/components/squared/Tick";
import {
  type AttemptRecord,
  completeSessionWithAttempts,
  getAllAttempts,
  getLocalDateString,
} from "@/db";
import { groupAnsweredByDate } from "@/db/stats";
import { updateGoalProgressNotification } from "@/notifications/scheduler";
import {
  checkDetailed,
  formatAnswer,
  getCategoryMeta,
  type Problem,
  type ProblemInput,
} from "@/engine";
import { getWorkedSteps } from "@/engine/steps";
import { useAndroidBack } from "@/platform/backHandler";
import { triggerHaptic } from "@/platform/haptics";
import { keepScreenAwake } from "@/platform/keepAwake";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

type MarkKind = "correct" | "wrong" | "timeout" | "skipped";

export function PlayPage() {
  const { sessionId } = useParams({ from: "/play/$sessionId" });
  const navigate = useNavigate();

  const session = useActiveSessionStore((s) => s.session);
  const problems = useActiveSessionStore((s) => s.problems);
  const pullNextEndlessProblem = useActiveSessionStore((s) => s.pullNextEndlessProblem);

  const haptics = useSettingsStore((s) => s.haptics);
  const autoAdvance = useSettingsStore((s) => s.autoAdvance);
  const instantCheck = useSettingsStore((s) => s.instantCheck);
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);
  const priorTodayCountRef = useRef<number | null>(null);

  const [index, setIndex] = useState(0);
  const [fieldA, setFieldA] = useState("");
  const [fieldB, setFieldB] = useState("");
  const [activeField, setActiveField] = useState<"a" | "b">("a");
  const [unreadableMsg, setUnreadableMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<PlayFeedback>(null);
  const [marks, setMarks] = useState<Record<number, MarkKind>>({});
  const [combo, setCombo] = useState(0);
  const [paused, setPaused] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const sessionActiveMsRef = useRef(0);
  const questionActiveMsRef = useRef(0);
  const lastTickRef = useRef<number>(0);
  const pendingAttemptsRef = useRef<AttemptRecord[]>([]);
  const finishingRef = useRef(false);
  const [sessionElapsedMs, setSessionElapsedMs] = useState(0);
  const [questionElapsedMs, setQuestionElapsedMs] = useState(0);

  const currentProblem: Problem | undefined = problems[index];
  const isTwoField =
    currentProblem?.answer.kind === "pair" || currentProblem?.answer.kind === "completeSquare";

  const answeredInSession = Object.keys(marks).length;
  useEffect(() => {
    if (answeredInSession === 0) return;
    let active = true;
    void (async () => {
      if (priorTodayCountRef.current === null) {
        const all = await getAllAttempts();
        const byDate = groupAnsweredByDate(all);
        priorTodayCountRef.current = byDate.get(getLocalDateString()) ?? 0;
      }
      if (!active) return;
      void updateGoalProgressNotification(
        priorTodayCountRef.current + answeredInSession,
        dailyGoal,
      );
    })();
    return () => {
      active = false;
    };
  }, [answeredInSession, dailyGoal]);

  const finishSession = useCallback(async () => {
    if (!sessionId || finishingRef.current) return;
    finishingRef.current = true;
    const batch = pendingAttemptsRef.current;
    pendingAttemptsRef.current = [];
    await completeSessionWithAttempts(sessionId, batch);
    void navigate({ to: "/report/$sessionId", params: { sessionId }, replace: true });
  }, [navigate, sessionId]);

  const advanceQuestion = useCallback(async () => {
    if (!session) return;
    const nextIdx = index + 1;
    if (session.mode === "fixed" && session.targetCount !== null) {
      if (nextIdx >= session.targetCount) {
        await finishSession();
        return;
      }
    } else if (nextIdx >= problems.length) {
      pullNextEndlessProblem();
    }
    setIndex(nextIdx);
    setFieldA("");
    setFieldB("");
    setActiveField("a");
    setUnreadableMsg(null);
    setFeedback(null);
    questionActiveMsRef.current = 0;
    setQuestionElapsedMs(0);
    lastTickRef.current = performance.now();
  }, [finishSession, index, problems.length, pullNextEndlessProblem, session]);

  const handleTimeout = useCallback(() => {
    if (!currentProblem || !sessionId || feedback !== null) return;
    const timeMs = Math.round(questionActiveMsRef.current);
    const expectedDisplay = formatAnswer(currentProblem.answer);
    pendingAttemptsRef.current.push({
      id: crypto.randomUUID(),
      sessionId,
      problemId: currentProblem.id,
      problemType: currentProblem.problemType,
      prompt: currentProblem.prompt,
      expectedDisplay,
      userInput: "",
      result: "timeout",
      timeMs,
      answeredAt: Date.now(),
      localDate: getLocalDateString(),
    });
    void triggerHaptic("wrong", haptics);
    setCombo(0);
    setMarks((prev) => ({ ...prev, [index]: "timeout" }));
    setFeedback({ kind: "timeout", expectedDisplay });
  }, [currentProblem, feedback, haptics, index, sessionId]);

  useEffect(() => {
    void keepScreenAwake(true);
    return () => {
      void keepScreenAwake(false);
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", onVisibility);

    let removeState: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) setPaused(true);
      }).then((h) => {
        removeState = () => void h.remove();
      });
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      removeState?.();
    };
  }, []);

  useAndroidBack(
    useCallback(() => {
      if (confirmEndOpen) {
        setConfirmEndOpen(false);
        setPaused(false);
        return true;
      }
      if (paused) {
        setPaused(false);
        return true;
      }
      setPaused(true);
      setConfirmEndOpen(true);
      return true;
    }, [confirmEndOpen, paused]),
  );

  useEffect(() => {
    if (paused || feedback !== null) return;
    lastTickRef.current = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      sessionActiveMsRef.current += delta;
      questionActiveMsRef.current += delta;
      setSessionElapsedMs(sessionActiveMsRef.current);
      setQuestionElapsedMs(questionActiveMsRef.current);

      if (session?.timeLimitMs && questionActiveMsRef.current >= session.timeLimitMs) {
        void handleTimeout();
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [feedback, handleTimeout, paused, session?.timeLimitMs]);

  useEffect(() => {
    if (feedback?.kind !== "correct" || !autoAdvance) return;
    const timer = window.setTimeout(() => {
      void advanceQuestion();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [advanceQuestion, autoAdvance, feedback]);

  if (!session || !currentProblem) {
    return (
      <SqShell hideNav>
        <SqMissingSession onBack={() => void navigate({ to: "/" })} />
      </SqShell>
    );
  }

  const commitOutcome = (outcome: "correct" | "wrong", userInput: string, reason?: string) => {
    if (!sessionId) return;
    const timeMs = Math.round(questionActiveMsRef.current);
    const expectedDisplay = formatAnswer(currentProblem.answer);
    pendingAttemptsRef.current.push({
      id: crypto.randomUUID(),
      sessionId,
      problemId: currentProblem.id,
      problemType: currentProblem.problemType,
      prompt: currentProblem.prompt,
      expectedDisplay,
      userInput,
      result: outcome,
      timeMs,
      answeredAt: Date.now(),
      localDate: getLocalDateString(),
    });

    void triggerHaptic(outcome, haptics);
    const nextCombo = outcome === "correct" ? combo + 1 : 0;
    setCombo(nextCombo);
    setMarks((prev) => ({ ...prev, [index]: outcome }));
    const cheer =
      outcome === "correct"
        ? nextCombo >= 5
          ? `${nextCombo}× Streak!`
          : CHEER_MESSAGES[index % CHEER_MESSAGES.length]
        : undefined;
    setFeedback({
      kind: outcome,
      reason,
      cheer,
      expectedDisplay,
    });
  };

  const handleKey = (key: string) => {
    if (feedback !== null || paused) return;
    setUnreadableMsg(null);
    void triggerHaptic("tap", haptics);
    if (isTwoField && activeField === "b") {
      setFieldB((prev) => prev + key);
      return;
    }
    const nextVal = fieldA + key;
    setFieldA(nextVal);

    if (instantCheck && currentProblem.answer.kind === "number") {
      const checkRes = checkDetailed(currentProblem, { kind: "text", value: nextVal });
      if (checkRes.outcome === "correct") {
        void commitOutcome("correct", nextVal);
      }
    }
  };

  const handleBackspace = () => {
    if (feedback !== null || paused) return;
    setUnreadableMsg(null);
    void triggerHaptic("tap", haptics);
    if (isTwoField && activeField === "b") {
      setFieldB((prev) => prev.slice(0, -1));
    } else {
      setFieldA((prev) => prev.slice(0, -1));
    }
  };

  const handleSubmit = async () => {
    if (paused || !sessionId) return;
    if (feedback !== null) {
      await advanceQuestion();
      return;
    }

    const input: ProblemInput = isTwoField
      ? { kind: "pair", first: fieldA, second: fieldB }
      : { kind: "text", value: fieldA };

    const result = checkDetailed(currentProblem, input);
    if (result.outcome === "unreadable") {
      setUnreadableMsg("Could not read that. Check your answer.");
      return;
    }

    const userInput = isTwoField
      ? currentProblem.answer.kind === "pair"
        ? `x = ${fieldA}, y = ${fieldB}`
        : `p = ${fieldA}, q = ${fieldB}`
      : fieldA;

    const outcome: "correct" | "wrong" = result.outcome;
    await commitOutcome(outcome, userInput, result.reason);
  };

  const handleSkip = async () => {
    if (feedback !== null || paused || !sessionId) return;
    pendingAttemptsRef.current.push({
      id: crypto.randomUUID(),
      sessionId,
      problemId: currentProblem.id,
      problemType: currentProblem.problemType,
      prompt: currentProblem.prompt,
      expectedDisplay: formatAnswer(currentProblem.answer),
      userInput: "",
      result: "skipped",
      timeMs: Math.round(questionActiveMsRef.current),
      answeredAt: Date.now(),
      localDate: getLocalDateString(),
    });
    setCombo(0);
    setMarks((prev) => ({ ...prev, [index]: "skipped" }));
    await advanceQuestion();
  };

  const remainingMs = session.timeLimitMs
    ? Math.max(0, session.timeLimitMs - questionElapsedMs)
    : null;
  const remainingRatio =
    remainingMs !== null && session.timeLimitMs ? remainingMs / session.timeLimitMs : null;
  const isLow = remainingMs !== null && remainingMs <= 3000;

  const extraRows = getExtraRows(currentProblem.answer.kind);
  const promptText = showMath(currentProblem.prompt);
  const expectedText = feedback ? showMath(feedback.expectedDisplay) : "";
  const categoryLabel = getCategoryMeta(currentProblem.category).name;

  const blockStart = Math.floor(index / 10) * 10;
  const markCount =
    session.mode === "fixed" && session.targetCount !== null
      ? Math.min(10, Math.max(1, session.targetCount - blockStart))
      : 10;

  const isLastFixed =
    session.mode === "fixed" && session.targetCount !== null && index + 1 >= session.targetCount;

  const kindText =
    feedback?.kind === "correct"
      ? (feedback.cheer ?? "Correct")
      : feedback?.kind === "wrong"
        ? (feedback.reason ?? "Not quite")
        : feedback?.kind === "timeout"
          ? "Time's up"
          : categoryLabel;

  return (
    <SqShell hideNav pageClassName="play" dataPad={extraRows.length > 0}>
      <header className="bar">
        <button
          type="button"
          className="square"
          aria-label={paused ? "Resume" : "Pause"}
          onClick={() => setPaused((p) => !p)}
        >
          {paused ? <Play size={20} weight="bold" /> : <Pause size={20} weight="bold" />}
        </button>

        <div>
          <span>
            <b>{index + 1}</b>
            {session.mode === "fixed" && session.targetCount !== null
              ? ` / ${session.targetCount}`
              : " · endless"}
          </span>
          <small>
            Total <b>{formatPlayTime(sessionElapsedMs)}</b>
          </small>
        </div>

        <button
          type="button"
          className="square"
          aria-label="End sheet"
          onClick={() => {
            setPaused(true);
            setConfirmEndOpen(true);
          }}
        >
          <X size={20} weight="bold" />
        </button>
      </header>

      <div className="marks" aria-hidden="true">
        {Array.from({ length: markCount }, (_, offset) => {
          const qIdx = blockStart + offset;
          const m = marks[qIdx];
          return (
            <i key={qIdx} data-now={qIdx === index ? "" : undefined}>
              {m === "correct" && <Tick />}
              {(m === "wrong" || m === "timeout") && "×"}
              {m === "skipped" && "−"}
            </i>
          );
        })}
      </div>

      <main key={index} className="work">
        <div
          className="kind"
          data-tone={feedback ? (feedback.kind === "correct" ? "ok" : "bad") : undefined}
        >
          <span>{kindText}</span>
          {combo >= 2 && <em className="hand">{combo} in a row</em>}
        </div>

        <div className="question hand" data-len={promptLenAttr(promptText)}>
          {promptText}
        </div>

        {isTwoField ? (
          <SqPairFields
            labelA={currentProblem.answer.kind === "completeSquare" ? "p =" : "x ="}
            labelB={currentProblem.answer.kind === "completeSquare" ? "q =" : "y ="}
            valueA={fieldA}
            valueB={fieldB}
            activeField={activeField}
            feedback={feedback}
            remainingRatio={remainingRatio}
            isLow={isLow}
            onSelectField={(f) => {
              if (feedback === null && !paused) setActiveField(f);
            }}
          />
        ) : (
          <SqAnswerField
            value={fieldA}
            feedback={feedback}
            remainingRatio={remainingRatio}
            isLow={isLow}
          />
        )}

        <div className="after">
          {unreadableMsg ? (
            <p className="unread" role="status">
              {unreadableMsg}
            </p>
          ) : feedback?.kind === "wrong" || feedback?.kind === "timeout" ? (
            <div className="fix">
              <div className="correct hand" data-len={correctLenAttr(expectedText)}>
                <PenRing />
                <span>{expectedText}</span>
              </div>
              {getWorkedSteps(currentProblem).length > 0 && (
                <p className="hand">
                  {getWorkedSteps(currentProblem).map((line, i) => (
                    <span key={i} style={{ "--i": i } as CSSProperties}>
                      {showMath(line)}
                    </span>
                  ))}
                </p>
              )}
            </div>
          ) : feedback === null ? (
            <div className="clock hand" data-low={isLow ? "" : undefined}>
              {remainingMs !== null ? (
                <>
                  {(remainingMs / 1000).toFixed(1)}
                  <small>s left</small>
                </>
              ) : (
                <>
                  {(questionElapsedMs / 1000).toFixed(1)}
                  <small>s</small>
                </>
              )}
            </div>
          ) : null}
        </div>
      </main>

      <div className="skip">
        {feedback === null ? (
          <button type="button" onClick={() => void handleSkip()}>
            Skip <ArrowRight size={16} weight="bold" />
          </button>
        ) : (
          <button type="button" onClick={() => void advanceQuestion()}>
            {isLastFixed ? "See marked sheet" : "Next"} <ArrowRight size={16} weight="bold" />
          </button>
        )}
      </div>

      <SqKeypad
        answerKind={currentProblem.answer.kind}
        disabled={paused}
        hasSecondField={isTwoField}
        onKey={handleKey}
        onBackspace={handleBackspace}
        onSubmit={() => void handleSubmit()}
        onNextField={
          isTwoField
            ? () => {
                if (feedback === null && !paused) {
                  setActiveField((f) => (f === "a" ? "b" : "a"));
                }
              }
            : undefined
        }
      />

      <SqPauseCover
        mode={confirmEndOpen ? "confirm-end" : paused ? "paused" : null}
        onResume={() => setPaused(false)}
        onOpenEnd={() => setConfirmEndOpen(true)}
        onConfirmEnd={() => void finishSession()}
        onCancelEnd={() => {
          setConfirmEndOpen(false);
          setPaused(false);
        }}
      />
    </SqShell>
  );
}
