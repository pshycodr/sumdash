import { Tick } from "./Tick";

export function SqSwitch({
  on,
  label,
  hint,
  onClick,
  name,
}: {
  on: boolean;
  label: string;
  hint: string;
  onClick: () => void;
  name: string;
}) {
  return (
    <button
      type="button"
      className="row"
      role="switch"
      aria-checked={on}
      data-id={name}
      onClick={onClick}
    >
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <i className="box">
        <Tick />
      </i>
    </button>
  );
}
