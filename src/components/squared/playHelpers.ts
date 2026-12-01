import type { Answer } from "@/engine";

export const CHEER_MESSAGES = [
  "Spot on!",
  "Nailed it!",
  "Sharp!",
  "Boom!",
  "Clean!",
  "Nice!",
  "On fire!",
] as const;

export type PlayFeedback = null | {
  kind: "correct" | "wrong" | "timeout";
  reason?: string;
  cheer?: string;
  expectedDisplay: string;
};

export type PadKeySpec = {
  label: string;
  value: string;
  ariaLabel?: string;
  dataId?: string;
};

export function formatPlayTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  const tenths = Math.floor((ms % 1000) / 100);
  if (min > 0) {
    return `${min}:${String(sec).padStart(2, "0")}.${tenths}`;
  }
  return `${sec}.${tenths}s`;
}

export function promptLenAttr(text: string): "m" | "l" | "xl" | undefined {
  if (text.length > 20) return "xl";
  if (text.length > 13) return "l";
  if (text.length > 8) return "m";
  return undefined;
}

export function answerLenAttr(text: string): "m" | "l" | undefined {
  if (text.length > 11) return "l";
  if (text.length > 6) return "m";
  return undefined;
}

export function pairAnswerLenAttr(text: string): "m" | "l" | undefined {
  if (text.length > 8) return "l";
  if (text.length > 4) return "m";
  return undefined;
}

export function correctLenAttr(text: string): "m" | "l" | undefined {
  if (text.length > 12) return "l";
  if (text.length > 7) return "m";
  return undefined;
}

export function getExtraRows(kind: Answer["kind"]): PadKeySpec[][] {
  if (kind === "expression") {
    return [
      [
        { label: "x", value: "x" },
        { label: "y", value: "y" },
        { label: "²", value: "²", ariaLabel: "Squared", dataId: "k²" },
        { label: "(", value: "(", ariaLabel: "Open parenthesis" },
        { label: ")", value: ")", ariaLabel: "Close parenthesis" },
        { label: "^", value: "^", ariaLabel: "Power", dataId: "k^" },
      ],
      [
        { label: "+", value: "+", ariaLabel: "Plus" },
        { label: "−", value: "−", ariaLabel: "Minus" },
        { label: "×", value: "×", ariaLabel: "Multiply" },
        { label: "÷", value: "÷", ariaLabel: "Divide" },
        { label: "/", value: "/", ariaLabel: "Slash" },
      ],
    ];
  }
  if (kind === "inequality") {
    return [
      [
        { label: "<", value: "<", ariaLabel: "Less than" },
        { label: ">", value: ">", ariaLabel: "Greater than" },
        { label: "≤", value: "≤", ariaLabel: "Less than or equal" },
        { label: "≥", value: "≥", ariaLabel: "Greater than or equal" },
        { label: "x", value: "x" },
      ],
    ];
  }
  if (kind === "roots") {
    return [
      [
        { label: ",", value: ", ", ariaLabel: "Comma" },
        { label: "±", value: "±", ariaLabel: "Plus or minus" },
      ],
    ];
  }
  return [];
}
