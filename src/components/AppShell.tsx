import type { ReactNode } from "react";
import { SqShell } from "./squared/SqShell";

export function AppShell({
  children,
  hideNav = false,
  enter = false,
}: {
  children: ReactNode;
  hideNav?: boolean;
  enter?: boolean;
}) {
  return (
    <SqShell hideNav={hideNav} enter={enter}>
      <div className="scroll">{children}</div>
    </SqShell>
  );
}
