export function SqMissingSession({
  title = "No open sheet",
  description = "Start a new sheet from Practise.",
  onBack,
}: {
  title?: string;
  description?: string;
  onBack: () => void;
}) {
  return (
    <div className="cover" data-on="">
      <div>
        <div className="cover__title hand">{title}</div>
        <p>{description}</p>
        <button type="button" className="btn" style={{ justifyContent: "center" }} onClick={onBack}>
          Back to Practise
        </button>
      </div>
    </div>
  );
}
