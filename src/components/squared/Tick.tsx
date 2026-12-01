export function Tick({ className = "" }: { className?: string }) {
  return (
    <svg className={`tick ${className}`} viewBox="0 0 60 50" aria-hidden>
      <path d="M5 27 C12 30 18 37 22 44 C30 28 42 14 56 5" pathLength={1} />
    </svg>
  );
}
