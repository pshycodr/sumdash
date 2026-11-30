import { BarChart3, Home, Settings } from "lucide-react";
import type { ReactNode } from "react";
import { NavLink, useLocation } from "react-router";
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
  const location = useLocation();

  return (
    <div className="mx-auto flex min-h-dvh w-full sm:max-w-[480px] flex-col bg-background text-foreground">
      <main
        key={location.pathname}
        className={cn(
          "animate-page-enter safe-top flex flex-1 flex-col px-3 pt-2.5",
          hideNav ? "safe-bottom pb-2.5" : "pb-22",
        )}
      >
        {children}
      </main>

      {!hideNav && (
        <nav
          aria-label="Primary"
          className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto w-full sm:max-w-[480px] border-t border-border/60 bg-background/90 backdrop-blur-md"
        >
          <div className="grid grid-cols-3 px-2 py-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === "/"}
                className={({ isActive }) =>
                  cn(
                    "flex min-h-13 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-medium transition-all duration-150 active:scale-95",
                    isActive ? "text-primary" : "text-muted-foreground active:text-foreground",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <div
                      className={cn(
                        "flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-150",
                        isActive ? "bg-primary/15" : "bg-transparent",
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </div>
                    <span>{label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}
    </div>
  );
}
