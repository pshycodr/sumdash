import { ChartLine, Notebook, SlidersHorizontal } from "@phosphor-icons/react";
import { useLocation, useNavigate } from "@tanstack/react-router";

const NAV_ITEMS = [
  { to: "/", id: "home", label: "Practise", Icon: Notebook },
  { to: "/stats", id: "stats", label: "Progress", Icon: ChartLine },
  { to: "/settings", id: "settings", label: "Settings", Icon: SlidersHorizontal },
] as const;

export function SqNav() {
  const pathname = useLocation({ select: (l) => l.pathname });
  const navigate = useNavigate();

  return (
    <nav className="nav" aria-label="Primary">
      {NAV_ITEMS.map(({ to, id, label, Icon }) => {
        const active = to === "/" ? pathname === "/" : pathname.startsWith(to);
        return (
          <button
            key={id}
            type="button"
            data-id={`tab-${id}`}
            aria-current={active ? "page" : undefined}
            onClick={() => void navigate({ to })}
          >
            <Icon size={22} weight="fill" aria-hidden />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
