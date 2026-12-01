import type { CSSProperties } from "react";

export function Tally({ n }: { n: number }) {
  const shown = Math.min(n, 20);
  const width = Math.max(1, Math.ceil(shown / 5)) * 30 - 6;
  return (
    <svg className="tally" width={width} height="26" viewBox={`0 0 ${width} 26`} aria-hidden>
      {Array.from({ length: shown }, (_, i) => {
        const k = i % 5;
        const x = Math.floor(i / 5) * 30;
        const d =
          k < 4
            ? `M${x + 3 + k * 6} 3 q ${k % 2 ? 1.5 : -1} 10 0 20`
            : `M${x - 1} 19 Q ${x + 12} 12 ${x + 25} 6`;
        return <path key={i} d={d} pathLength={1} style={{ "--i": i } as CSSProperties} />;
      })}
    </svg>
  );
}
