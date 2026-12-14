export function RemindersPointer({ visible }: { visible: boolean }) {
  if (!visible) return null;

  return (
    <div className="rem-coach" role="note">
      <b>Reminders are off</b>
      <span>Turn them on any time. Tap Settings, then Reminders.</span>
    </div>
  );
}
