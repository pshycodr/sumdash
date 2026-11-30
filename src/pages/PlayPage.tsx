import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  Square,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { AppShell } from "@/components/AppShell";
import { MathKeypad } from "@/components/MathKeypad";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { completeSession, getLocalDateString, saveAttempt } from "@/db";
import { checkDetailed, formatAnswer, type Problem, type ProblemInput } from "@/engine";
import { cn } from "@/lib/utils";
import { triggerHaptic } from "@/platform/haptics";
import { keepScreenAwake } from "@/platform/keepAwake";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

function formatMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  if (min > 0) {
    return `${min}:${String(sec).padStart(2, "0")}.${tenths}`;
  }
  return `${sec}.${tenths}s`;
}

const CHEER_MESSAGES = [
  "Spot on!",
  "Nailed it!",
  "Sharp!",
  "Boom!",
  "Clean!",
  "Nice!",
  "On fire!",
] as const;

type FeedbackState = null | {
  kind: "correct" | "wrong" | "timeout";
  reason?: string;
  cheer?: string;
  expectedDisplay: string;
};

export function PlayPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();

  const session = useActiveSessionStore((s) => s.session);
  const problems = useActiveSessionStore((s) => s.problems);
  const pullNextEndlessProblem = useActiveSessionStore((s) => s.pullNextEndlessProblem);

  const haptics = useSettingsStore((s) => s.haptics);
  const autoAdvance = useSettingsStore((s) => s.autoAdvance);

  const [index, setIndex] = useState(0);
  const [fieldA, setFieldA] = useState("");
  const [fieldB, setFieldB] = useState("");
  const [activeField, setActiveField] = useState<"a" | "b">("a");
  const [unreadableMsg, setUnreadableMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [combo, setCombo] = useState(0);
  const [paused, setPaused] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  // Performance-now timers excluding paused time
  const sessionActiveMsRef = useRef(0);
  const questionActiveMsRef = useRef(0);
  const lastTickRef = useRef<number>(0);
  const [sessionElapsedMs, setSessionElapsedMs] = useState(0);
  const [questionElapsedMs, setQuestionElapsedMs] = useState(0);

  const currentProblem: Problem | undefined = problems[index];
  const isTwoField =
    currentProblem?.answer.kind === "pair" || currentProblem?.answer.kind === "completeSquare";

  const finishSession = useCallback(async () => {
    if (!sessionId) return;
    await completeSession(sessionId);
    navigate(`/report/${sessionId}`, { replace: true });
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

  const handleTimeout = useCallback(async () => {
    if (!currentProblem || !sessionId || feedback !== null) return;
    const timeMs = Math.round(questionActiveMsRef.current);
    const expectedDisplay = formatAnswer(currentProblem.answer);
    await saveAttempt({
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
    setFeedback({ kind: "timeout", expectedDisplay });
  }, [currentProblem, feedback, haptics, sessionId]);

  // Keep awake
  useEffect(() => {
    void keepScreenAwake(true);
    return () => {
      void keepScreenAwake(false);
    };
  }, []);

  // Auto-pause on background & hardware back button
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) setPaused(true);
    };
    document.addEventListener("visibilitychange", onVisibility);

    let removeState: (() => void) | undefined;
    let removeBack: (() => void) | undefined;
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener("appStateChange", ({ isActive }) => {
        if (!isActive) setPaused(true);
      }).then((h) => {
        removeState = () => void h.remove();
      });
      void CapApp.addListener("backButton", () => {
        setPaused(true);
        setConfirmEndOpen(true);
      }).then((h) => {
        removeBack = () => void h.remove();
      });
    }

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      removeState?.();
      removeBack?.();
    };
  }, []);

  // Stopwatch loop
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

  // Auto-advance on correct
  useEffect(() => {
    if (feedback?.kind !== "correct" || !autoAdvance) return;
    const timer = window.setTimeout(() => {
      void advanceQuestion();
    }, 700);
    return () => window.clearTimeout(timer);
  }, [advanceQuestion, autoAdvance, feedback]);

  if (!session || !currentProblem) {
    return (
      <AppShell hideNav>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <p className="text-sm text-muted-foreground">Session not found in memory.</p>
          <Button type="button" onClick={() => navigate("/")}>
            Back to Home
          </Button>
        </div>
      </AppShell>
    );
  }

  const handleKey = (key: string) => {
    if (feedback !== null || paused) return;
    setUnreadableMsg(null);
    void triggerHaptic("tap", haptics);
    if (isTwoField && activeField === "b") {
      setFieldB((prev) => prev + key);
    } else {
      setFieldA((prev) => prev + key);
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
    if (feedback !== null || paused || !sessionId) return;
    const input: ProblemInput = isTwoField
      ? { kind: "pair", first: fieldA, second: fieldB }
      : { kind: "text", value: fieldA };

    const result = checkDetailed(currentProblem, input);
    if (result.outcome === "unreadable") {
      setUnreadableMsg("Could not read that");
      return;
    }

    const timeMs = Math.round(questionActiveMsRef.current);
    const expectedDisplay = formatAnswer(currentProblem.answer);
    const userInput = isTwoField
      ? currentProblem.answer.kind === "pair"
        ? `x = ${fieldA}, y = ${fieldB}`
        : `p = ${fieldA}, q = ${fieldB}`
      : fieldA;

    await saveAttempt({
      id: crypto.randomUUID(),
      sessionId,
      problemId: currentProblem.id,
      problemType: currentProblem.problemType,
      prompt: currentProblem.prompt,
      expectedDisplay,
      userInput,
      result: result.outcome,
      timeMs,
      answeredAt: Date.now(),
      localDate: getLocalDateString(),
    });

    void triggerHaptic(result.outcome, haptics);
    const nextCombo = result.outcome === "correct" ? combo + 1 : 0;
    setCombo(nextCombo);
    const cheer =
      result.outcome === "correct"
        ? nextCombo >= 5
          ? `${nextCombo}× Streak!`
          : CHEER_MESSAGES[index % CHEER_MESSAGES.length]
        : undefined;
    setFeedback({
      kind: result.outcome,
      reason: result.reason,
      cheer,
      expectedDisplay,
    });
  };

  const handleSkip = async () => {
    if (feedback !== null || paused || !sessionId) return;
    await saveAttempt({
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
    await advanceQuestion();
  };

  const remainingMs = session.timeLimitMs
    ? Math.max(0, session.timeLimitMs - questionElapsedMs)
    : null;

  return (
    <AppShell hideNav>
      <div className="flex flex-1 flex-col justify-between gap-2">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tabular-nums">
              {session.mode === "fixed" && session.targetCount !== null
                ? `${index + 1} of ${session.targetCount}`
                : `#${index + 1}`}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">
              Total {formatMs(sessionElapsedMs)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={paused ? "Resume" : "Pause"}
              className="size-12"
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? <Play className="size-5" /> : <Pause className="size-5" />}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="End session"
              className="size-12"
              onClick={() => {
                setPaused(true);
                setConfirmEndOpen(true);
              }}
            >
              <Square className="size-4" />
            </Button>
          </div>
        </header>

        {/* Prompt + stopwatch */}
        <div className="flex flex-1 flex-col justify-center gap-3">
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {currentProblem.problemType.replaceAll("-", " ")}
              </span>
              {combo >= 2 && (
                <span className="animate-pop-in inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-400 tabular-nums">
                  <Flame className="size-3.5" aria-hidden="true" />
                  {combo}
                </span>
              )}
            </div>
            <span
              className={cn(
                "text-sm font-semibold tabular-nums",
                remainingMs !== null && remainingMs <= 3000
                  ? "text-destructive"
                  : "text-muted-foreground",
              )}
            >
              {remainingMs !== null ? `${formatMs(remainingMs)} left` : formatMs(questionElapsedMs)}
            </span>
          </div>

          <Card>
            <CardContent className="flex min-h-28 items-center justify-center px-4 py-6 text-center">
              {paused ? (
                <div className="flex flex-col items-center gap-2">
                  <span className="text-lg font-semibold">Paused</span>
                  <Button type="button" size="sm" onClick={() => setPaused(false)}>
                    Resume
                  </Button>
                </div>
              ) : (
                <p className="text-3xl font-bold leading-snug tracking-tight tabular-nums break-words">
                  {currentProblem.prompt}
                </p>
              )}
            </CardContent>
          </Card>

          {/* Answer display (read-only, native keyboard suppressed) */}
          {isTwoField ? (
            <div className="grid grid-cols-2 gap-2">
              <div
                onClick={() => setActiveField("a")}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-2 rounded-lg border px-3",
                  activeField === "a" ? "border-primary bg-accent/40" : "border-border bg-card",
                )}
              >
                <span className="text-sm font-medium text-muted-foreground">
                  {currentProblem.answer.kind === "pair" ? "x =" : "p ="}
                </span>
                <input
                  readOnly
                  inputMode="none"
                  value={fieldA}
                  aria-label={currentProblem.answer.kind === "pair" ? "x value" : "p value"}
                  className="w-full bg-transparent text-lg font-semibold tabular-nums outline-none"
                />
              </div>
              <div
                onClick={() => setActiveField("b")}
                className={cn(
                  "flex min-h-14 cursor-pointer items-center gap-2 rounded-lg border px-3",
                  activeField === "b" ? "border-primary bg-accent/40" : "border-border bg-card",
                )}
              >
                <span className="text-sm font-medium text-muted-foreground">
                  {currentProblem.answer.kind === "pair" ? "y =" : "q ="}
                </span>
                <input
                  readOnly
                  inputMode="none"
                  value={fieldB}
                  aria-label={currentProblem.answer.kind === "pair" ? "y value" : "q value"}
                  className="w-full bg-transparent text-lg font-semibold tabular-nums outline-none"
                />
              </div>
            </div>
          ) : (
            <div
              className={cn(
                "flex min-h-14 items-center rounded-xl border-2 bg-card px-4 transition-colors duration-150",
                feedback?.kind === "correct"
                  ? "border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                  : feedback !== null
                    ? "border-destructive bg-destructive/10"
                    : "border-border",
              )}
            >
              <input
                readOnly
                inputMode="none"
                value={fieldA}
                placeholder="Tap keypad to answer"
                aria-label="Answer"
                className="w-full bg-transparent text-center text-2xl font-bold tabular-nums outline-none placeholder:text-sm placeholder:font-normal placeholder:text-muted-foreground"
              />
            </div>
          )}

          {unreadableMsg && (
            <Alert>
              <AlertDescription className="text-center text-sm font-medium">
                {unreadableMsg}
              </AlertDescription>
            </Alert>
          )}

          {feedback && (
            <div
              className={cn(
                "animate-pop-in flex items-center justify-between gap-3 rounded-xl border-2 px-4 py-3",
                feedback.kind === "correct"
                  ? "border-emerald-500/70 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "border-destructive/60 bg-destructive/15 text-foreground",
              )}
            >
              <div className="flex items-center gap-2.5">
                {feedback.kind === "correct" ? (
                  <CheckCircle2 className="size-6 shrink-0 text-emerald-500 dark:text-emerald-400" />
                ) : (
                  <XCircle className="size-6 shrink-0 text-destructive" />
                )}
                <div className="flex flex-col">
                  <span className="flex items-center gap-1.5 text-base font-bold">
                    {feedback.kind === "correct" ? (
                      <>
                        {feedback.cheer ?? "Correct!"}
                        <Sparkles
                          className="size-4 text-emerald-500 dark:text-emerald-400"
                          aria-hidden="true"
                        />
                      </>
                    ) : feedback.kind === "timeout" ? (
                      "Time's up"
                    ) : (
                      (feedback.reason ?? "Wrong")
                    )}
                  </span>
                  {feedback.kind !== "correct" && (
                    <span className="text-xs text-muted-foreground tabular-nums">
                      Answer: {feedback.expectedDisplay}
                    </span>
                  )}
                </div>
              </div>
              <Button
                type="button"
                variant={feedback.kind === "correct" ? "default" : "secondary"}
                className={cn(
                  "min-h-12 px-4 font-semibold",
                  feedback.kind === "correct" && "bg-emerald-600 text-white hover:bg-emerald-500",
                )}
                onClick={() => void advanceQuestion()}
              >
                Next
                <ArrowRight className="size-4" data-icon="inline-end" />
              </Button>
            </div>
          )}
        </div>

        {/* Keypad + Skip */}
        <div className="flex flex-col gap-1.5 pt-1">
          {!feedback && (
            <div className="flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={paused}
                className="min-h-12 px-3 text-xs text-muted-foreground"
                onClick={() => void handleSkip()}
              >
                <SkipForward className="size-4" data-icon="inline-start" />
                Skip
              </Button>
            </div>
          )}
          <MathKeypad
            answerKind={currentProblem.answer.kind}
            disabled={feedback !== null || paused}
            hasSecondField={isTwoField}
            onNextField={() => setActiveField((prev) => (prev === "a" ? "b" : "a"))}
            onKey={handleKey}
            onBackspace={handleBackspace}
            onSubmit={() => void handleSubmit()}
          />
        </div>
      </div>

      {/* Confirm End Session Dialog */}
      <Dialog open={confirmEndOpen} onOpenChange={setConfirmEndOpen}>
        <DialogContent className="max-w-[360px]">
          <DialogHeader>
            <DialogTitle>End session?</DialogTitle>
            <DialogDescription>
              Your answered questions so far are saved and will appear in the session report.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-12 flex-1"
              onClick={() => {
                setConfirmEndOpen(false);
                setPaused(false);
              }}
            >
              Keep playing
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-12 flex-1"
              onClick={() => void finishSession()}
            >
              End &amp; Report
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
