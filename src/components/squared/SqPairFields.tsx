import { showMath } from "./display";
import { pairAnswerLenAttr, type PlayFeedback } from "./playHelpers";
import { Strike } from "./Strike";
import { Tick } from "./Tick";

export function SqPairFields({
  labelA,
  labelB,
  valueA,
  valueB,
  activeField,
  feedback,
  remainingRatio,
  isLow,
  onSelectField,
}: {
  labelA: string;
  labelB: string;
  valueA: string;
  valueB: string;
  activeField: "a" | "b";
  feedback: PlayFeedback;
  remainingRatio: number | null;
  isLow: boolean;
  onSelectField: (field: "a" | "b") => void;
}) {
  const dispA = showMath(valueA);
  const dispB = showMath(valueB);
  const isWrong = feedback?.kind === "wrong" || feedback?.kind === "timeout";

  return (
    <div className="pair">
      <button
        type="button"
        className="field"
        data-on={activeField === "a" && feedback === null ? "" : undefined}
        onClick={() => onSelectField("a")}
        style={{ minHeight: 48 }}
      >
        <em className="hand">{labelA}</em>
        <div className="answer" data-len={pairAnswerLenAttr(dispA)}>
          <span className="hand">
            {dispA}
            {activeField === "a" && feedback === null && (
              <span className="caret" aria-hidden="true" />
            )}
          </span>
          {isWrong && <Strike />}
        </div>
      </button>

      <button
        type="button"
        className="field"
        data-on={activeField === "b" && feedback === null ? "" : undefined}
        onClick={() => onSelectField("b")}
        style={{ minHeight: 48 }}
      >
        <em className="hand">{labelB}</em>
        <div className="answer" data-len={pairAnswerLenAttr(dispB)}>
          <span className="hand">
            {dispB}
            {activeField === "b" && feedback === null && (
              <span className="caret" aria-hidden="true" />
            )}
          </span>
          {isWrong && <Strike />}
        </div>
      </button>

      {feedback?.kind === "correct" && <Tick />}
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
