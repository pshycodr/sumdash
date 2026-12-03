import { useLocation } from "@tanstack/react-router";
import { type ReactNode, useEffect, useState } from "react";
import { useSettingsStore } from "@/stores/settings";
import { SqNav } from "./SqNav";

function resolveIsDark(theme: "dark" | "light" | "system"): boolean {
  if (theme === "dark") return true;
  if (theme === "light") return false;
  if (typeof window === "undefined") return true;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? true;
}

export function SqShell({
  children,
  hideNav = false,
  enter = false,
  pageClassName,
  dataPad = false,
}: {
  children: ReactNode;
  hideNav?: boolean;
  enter?: boolean;
  pageClassName?: string;
  dataPad?: boolean;
}) {
  const theme = useSettingsStore((s) => s.theme);
  const location = useLocation();
  const [systemDark, setSystemDark] = useState(() => resolveIsDark("system"));

  useEffect(() => {
    if (theme !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => setSystemDark(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [theme]);

  const isDark = theme === "system" ? systemDark : theme === "dark";

  return (
    <div className="sq" data-theme={isDark ? "dark" : "light"}>
      <div
        key={enter ? location.pathname : "tab"}
        className="screen"
        data-enter={enter ? "" : undefined}
      >
        <div
          className={pageClassName ? `page ${pageClassName}` : "page"}
          data-pad={dataPad ? "" : undefined}
        >
          {children}
          {!hideNav && <SqNav />}
        </div>
      </div>
    </div>
  );
}
