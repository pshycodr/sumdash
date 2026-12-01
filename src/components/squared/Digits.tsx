export function Digits({ v }: { v: string }) {
  return (
    <span className="digits" aria-label={v}>
      {[...v].map((c, i) => (
        <i key={i} data-dot={c === "." || undefined} aria-hidden>
          {c}
        </i>
      ))}
    </span>
  );
}
