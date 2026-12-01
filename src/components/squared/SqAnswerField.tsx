import { showMath } from "./display";
import { answerLenAttr, type PlayFeedback } from "./playHelpers";
import { Strike } from "./Strike";
import { Tick } from "./Tick";

export function SqAnswerField({
  value,
  feedback,
  remainingRatio,
  isLow,
}: {
  value: string;
  feedback: PlayFeedback;
  remainingRatio: number | null;
  isLow: boolean;
}) {
  const display = showMath(value);
  const len = answerLenAttr(display);

  return (
    <div className="answer" data-len={len}>
      <span className="hand">
        {display}
        {feedback === null && <span className="caret" aria-hidden="true" />}
      </span>
      {feedback?.kind === "correct" && <Tick />}
      {(feedback?.kind === "wrong" || feedback?.kind === "timeout") && <Strike />}
      {remainingRatio !== null && (
        <div
          className="drain"
          data-low={isLow ? "" : undefined}
          style={{ transform: `scaleX(${Math.max(0, Math.min(1, remainingRatio))})` }}
        />
      )}
    </div>
  );
}
