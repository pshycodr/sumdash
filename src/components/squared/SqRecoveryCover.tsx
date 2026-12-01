export function SqRecoveryCover({
  open,
  subjectName,
  answeredCount,
  onResume,
  onDiscard,
}: {
  open: boolean;
  subjectName: string;
  answeredCount: number;
  onResume: () => void;
  onDiscard: () => void;
}) {
  if (!open) return null;

  return (
    <div className="cover cover--dialog" data-on="">
      <div>
        <div className="cover__title hand">Unfinished sheet</div>
        <p>
          You have an open <b>{subjectName}</b> sheet ({answeredCount} answered). Pick up where you
          left off?
        </p>
        <button
          type="button"
          className="btn"
          style={{ justifyContent: "center" }}
          onClick={onResume}
        >
          Resume sheet
        </button>
        <button type="button" className="link" onClick={onDiscard}>
          Discard
        </button>
      </div>
    </div>
  );
}
