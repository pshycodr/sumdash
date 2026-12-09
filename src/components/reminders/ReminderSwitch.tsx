export function ReminderSwitch({
  id,
  label,
  checked,
  onToggle,
}: {
  id: string;
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="rem-tg"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-id={id}
      onClick={onToggle}
    >
      <span className="rem-tg__track" aria-hidden="true">
        <i />
      </span>
    </button>
  );
}
