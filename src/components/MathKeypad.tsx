import { Check, Delete } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Answer } from "@/engine";
import { cn } from "@/lib/utils";

type MathKeypadProps = {
  answerKind: Answer["kind"];
  disabled?: boolean;
  onKey: (key: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  onNextField?: () => void;
  hasSecondField?: boolean;
};

function KeyBtn({
  label,
  onPress,
  disabled,
  variant = "secondary",
  className,
  ariaLabel,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: "secondary" | "outline" | "default";
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <Button
      type="button"
      variant={variant}
      disabled={disabled}
      aria-label={ariaLabel ?? label}
      onClick={onPress}
      className={cn(
        "h-15 min-h-13 rounded-xl text-xl font-semibold tabular-nums transition-transform duration-100 active:scale-[0.96]",
        className,
      )}
    >
      {label}
    </Button>
  );
}

export function MathKeypad({
  answerKind,
  disabled = false,
  onKey,
  onBackspace,
  onSubmit,
  onNextField,
  hasSecondField = false,
}: MathKeypadProps) {
  if (answerKind === "expression") {
    const algebraRow = ["x", "y", "²", "(", ")", "^"];
    const opsRow = ["+", "−", "×", "÷", "/"];
    const numRows = [
      ["1", "2", "3"],
      ["4", "5", "6"],
      ["7", "8", "9"],
    ];

    return (
      <div className="flex flex-col gap-2 select-none">
        <div className="grid grid-cols-6 gap-1.5">
          {algebraRow.map((k) => (
            <KeyBtn
              key={k}
              label={k}
              variant="outline"
              disabled={disabled}
              onPress={() => onKey(k)}
              className="h-12 text-lg"
            />
          ))}
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {opsRow.map((k) => (
            <KeyBtn
              key={k}
              label={k}
              variant="outline"
              disabled={disabled}
              onPress={() => onKey(k)}
              className="h-12 text-lg"
            />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2">
          <div className="col-span-3 grid grid-cols-3 gap-2">
            {numRows.flat().map((k) => (
              <KeyBtn
                key={k}
                label={k}
                disabled={disabled}
                onPress={() => onKey(k)}
                className="h-14"
              />
            ))}
            <KeyBtn label="." disabled={disabled} onPress={() => onKey(".")} className="h-14" />
            <KeyBtn label="0" disabled={disabled} onPress={() => onKey("0")} className="h-14" />
            <KeyBtn label="a" disabled={disabled} onPress={() => onKey("a")} className="h-14" />
          </div>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={disabled}
              aria-label="Backspace"
              onClick={onBackspace}
              className="h-14 min-h-12 rounded-xl"
            >
              <Delete className="size-6" />
            </Button>
            <KeyBtn
              label="b"
              variant="outline"
              disabled={disabled}
              onPress={() => onKey("b")}
              className="h-14"
            />
            <Button
              type="button"
              disabled={disabled}
              aria-label="Submit"
              onClick={onSubmit}
              className="h-28 min-h-14 flex-1 rounded-xl text-lg font-semibold"
            >
              <Check className="size-7" />
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (answerKind === "inequality") {
    const ineqKeys = ["<", ">", "≤", "≥", "x"];
    return (
      <div className="flex flex-col gap-2 select-none">
        <div className="grid grid-cols-5 gap-2">
          {ineqKeys.map((k) => (
            <KeyBtn
              key={k}
              label={k}
              variant="outline"
              disabled={disabled}
              onPress={() => onKey(k)}
              className="h-13 text-lg"
            />
          ))}
        </div>
        <NumericGrid
          disabled={disabled}
          onKey={onKey}
          onBackspace={onBackspace}
          onSubmit={onSubmit}
          extraLeftKey="."
        />
      </div>
    );
  }

  if (answerKind === "roots") {
    return (
      <div className="flex flex-col gap-2 select-none">
        <div className="grid grid-cols-2 gap-2">
          <KeyBtn
            label=","
            ariaLabel="Comma"
            variant="outline"
            disabled={disabled}
            onPress={() => onKey(", ")}
            className="h-13"
          />
          <KeyBtn
            label="±"
            ariaLabel="Plus or minus"
            variant="outline"
            disabled={disabled}
            onPress={() => onKey("±")}
            className="h-13"
          />
        </div>
        <NumericGrid
          disabled={disabled}
          onKey={onKey}
          onBackspace={onBackspace}
          onSubmit={onSubmit}
          extraLeftKey="."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 select-none">
      <NumericGrid
        disabled={disabled}
        onKey={onKey}
        onBackspace={onBackspace}
        onSubmit={onSubmit}
        extraLeftKey="."
        onNextField={hasSecondField ? onNextField : undefined}
      />
    </div>
  );
}

function NumericGrid({
  disabled,
  onKey,
  onBackspace,
  onSubmit,
  extraLeftKey,
  onNextField,
}: {
  disabled: boolean;
  onKey: (key: string) => void;
  onBackspace: () => void;
  onSubmit: () => void;
  extraLeftKey: string;
  onNextField?: () => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      <div className="col-span-3 grid grid-cols-3 gap-2">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((k) => (
          <KeyBtn key={k} label={k} disabled={disabled} onPress={() => onKey(k)} />
        ))}
        <KeyBtn label={extraLeftKey} disabled={disabled} onPress={() => onKey(extraLeftKey)} />
        <KeyBtn label="0" disabled={disabled} onPress={() => onKey("0")} />
        <KeyBtn label="/" disabled={disabled} onPress={() => onKey("/")} />
      </div>
      <div className="flex flex-col gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label="Backspace"
          onClick={onBackspace}
          className="h-15 min-h-13 rounded-xl"
        >
          <Delete className="size-6" />
        </Button>
        <KeyBtn
          label="−"
          ariaLabel="Minus"
          variant="outline"
          disabled={disabled}
          onPress={() => onKey("−")}
        />
        {onNextField ? (
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={onNextField}
            className="h-15 min-h-13 rounded-xl text-sm font-semibold"
          >
            Next
          </Button>
        ) : (
          <div className="hidden" />
        )}
        <Button
          type="button"
          disabled={disabled}
          aria-label="Submit"
          onClick={onSubmit}
          className={cn(
            "min-h-15 rounded-xl text-lg font-semibold",
            onNextField ? "h-15" : "flex-1",
          )}
        >
          <Check className="size-7" />
        </Button>
      </div>
    </div>
  );
}
