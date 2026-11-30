import { BarChart3, Home, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "Home", icon: Home },
  { to: "/stats", label: "Stats", icon: BarChart3 },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({
  children,
  hideNav = false,
}: {
  children: ReactNode;
  hideNav?: boolean;
}) {
  return (
    <div className="mx-auto flex min-h-dvh w-full sm:max-w-[480px] flex-col bg-background text-foreground">
      <main
        className={cn(
          "safe-top flex flex-1 flex-col px-3 pt-2.5",
          hideNav ? "safe-bottom pb-2.5" : "pb-20",
        )}
      >
        {children}
      </main>

      {!hideNav && (
        <nav
          aria-label="Primary"
          className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto w-full sm:max-w-[480px] border-t border-border bg-background/95 backdrop-blur-sm"
        >
          <div className="grid grid-cols-3">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-14 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors duration-150",
                    isActive ? "text-primary" : "text-muted-foreground active:text-foreground",
                  )
                }
              >
                <Icon className="size-5" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
