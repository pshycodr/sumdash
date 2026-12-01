export function SqPauseCover({
  mode,
  onResume,
  onOpenEnd,
  onConfirmEnd,
  onCancelEnd,
}: {
  mode: "paused" | "confirm-end" | null;
  onResume: () => void;
  onOpenEnd: () => void;
  onConfirmEnd: () => void;
  onCancelEnd: () => void;
}) {
  const isEnd = mode === "confirm-end";
  const isOn = mode !== null;

  return (
    <div className="cover" data-on={isOn ? "" : undefined} aria-hidden={!isOn}>
      <div>
        <div className="cover__title hand">{isEnd ? "End this sheet?" : "Paused"}</div>
        <p>
          {isEnd
            ? "Questions you've marked so far stay on your report."
            : "Sheet timer is stopped. Take a breather."}
        </p>
        {isEnd ? (
          <>
            <button
              type="button"
              className="btn"
              style={{ justifyContent: "center" }}
              onClick={onConfirmEnd}
            >
              End sheet
            </button>
            <button type="button" className="link" onClick={onCancelEnd}>
              Keep going
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn"
              style={{ justifyContent: "center" }}
              onClick={onResume}
            >
              Keep going
            </button>
            <button type="button" className="link" onClick={onOpenEnd}>
              End this sheet
            </button>
          </>
        )}
      </div>
    </div>
  );
}
