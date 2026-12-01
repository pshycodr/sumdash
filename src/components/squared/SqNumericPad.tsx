import { Backspace, Check } from "@phosphor-icons/react";
import type { Answer } from "@/engine";

export function SqNumericPad({
  answerKind,
  disabled,
  hasSecondField,
  onKey,
  onBackspace,
  onSubmit,
  onNextField,
}: {
  answerKind: Answer["kind"];
  disabled: boolean;
  hasSecondField: boolean;
  onKey: (value: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  onNextField?: () => void;
}) {
  const isExpression = answerKind === "expression";
  const showNext = hasSecondField && Boolean(onNextField);

  return (
    <div className="pad" data-next={showNext ? "" : undefined}>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("1")}>
        1
      </button>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("2")}>
        2
      </button>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("3")}>
        3
      </button>
      <button
        type="button"
        className="pad__aux"
        aria-label="Backspace"
        disabled={disabled}
        onClick={onBackspace}
      >
        <Backspace size={26} weight="bold" />
      </button>

      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("4")}>
        4
      </button>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("5")}>
        5
      </button>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("6")}>
        6
      </button>
      {isExpression ? (
        <button
          type="button"
          className="hand pad__aux"
          disabled={disabled}
          onClick={() => onKey("b")}
        >
          b
        </button>
      ) : (
        <button
          type="button"
          className="hand pad__aux"
          aria-label="Minus"
          disabled={disabled}
          onClick={() => onKey("−")}
        >
          −
        </button>
      )}

      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("7")}>
        7
      </button>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("8")}>
        8
      </button>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("9")}>
        9
      </button>

      {showNext ? (
        <button type="button" className="pad__next" disabled={disabled} onClick={onNextField}>
          Next
        </button>
      ) : (
        <button
          type="button"
          className="pad__go"
          aria-label="Submit"
          disabled={disabled}
          onClick={onSubmit}
        >
          <Check size={28} weight="bold" />
        </button>
      )}

      <button type="button" className="hand" disabled={disabled} onClick={() => onKey(".")}>
        .
      </button>
      <button type="button" className="hand" disabled={disabled} onClick={() => onKey("0")}>
        0
      </button>
      {isExpression ? (
        <button type="button" className="hand" disabled={disabled} onClick={() => onKey("a")}>
          a
        </button>
      ) : (
        <button type="button" className="hand" disabled={disabled} onClick={() => onKey("/")}>
          /
        </button>
      )}

      {showNext && (
        <button
          type="button"
          className="pad__go"
          aria-label="Submit"
          disabled={disabled}
          onClick={onSubmit}
        >
          <Check size={28} weight="bold" />
        </button>
      )}
    </div>
  );
}
