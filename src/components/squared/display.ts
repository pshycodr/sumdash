/**
 * Formats ASCII expressions and prompts for Squared handwriting display.
 * Never pass the output of this function to checkDetailed() or the database.
 */
export function showMath(t: string): string {
  return t
    .replace(/\)\s*\*\s*\(/g, ")(")
    .replace(/(\d)\s*\*\s*(?=[a-z(])/g, "$1")
    .replace(/\*/g, "×")
    .replace(/\^2/g, "²")
    .replace(/-/g, "−");
}
