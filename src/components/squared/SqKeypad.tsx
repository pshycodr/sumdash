import type { Answer } from "@/engine";
import { getExtraRows } from "./playHelpers";
import { SqExtraPad } from "./SqExtraPad";
import { SqNumericPad } from "./SqNumericPad";

export function SqKeypad({
  answerKind,
  disabled = false,
  hasSecondField = false,
  onKey,
  onBackspace,
  onSubmit,
  onNextField,
}: {
  answerKind: Answer["kind"];
  disabled?: boolean;
  hasSecondField?: boolean;
  onKey: (value: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  onNextField?: () => void;
}) {
  const extraRows = getExtraRows(answerKind);

  return (
    <>
      <SqExtraPad rows={extraRows} disabled={disabled} onKey={onKey} />
      <SqNumericPad
        answerKind={answerKind}
        disabled={disabled}
        hasSecondField={hasSecondField}
        onKey={onKey}
        onBackspace={onBackspace}
        onSubmit={onSubmit}
        onNextField={onNextField}
      />
    </>
  );
}
