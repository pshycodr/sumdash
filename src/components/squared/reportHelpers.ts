export function formatReportDuration(ms: number): string {
  const sec = Math.round(ms / 1000);
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

export function formatReportSec(ms: number | null): string {
  if (ms === null) return "—";
  return `${(ms / 1000).toFixed(1)}s`;
}

export function getMarginNote(accuracyPct: number, correct: number, total: number): string {
  if (total === 0) return "";
  if (correct === total) return "Clean sweep!";
  if (accuracyPct >= 90) return "Unstoppable!";
  if (accuracyPct >= 70) return "Solid Run!";
  return "Keep at it!";
}
