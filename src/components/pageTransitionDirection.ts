import type { NavigationType } from "react-router";

export type TransitionDirection = "forward" | "back" | "tab" | "none";

const TOP_LEVEL_TABS = new Set(["/", "/stats", "/settings"]);

let pendingDirection: TransitionDirection | null = null;

export function setNextTransitionDirection(dir: TransitionDirection): void {
  pendingDirection = dir;
}

export function isTopLevelTab(pathname: string): boolean {
  return TOP_LEVEL_TABS.has(pathname);
}

export function consumeTransitionDirection(
  fromPath: string,
  toPath: string,
  navType: NavigationType,
): TransitionDirection {
  const explicit = pendingDirection;
  pendingDirection = null;

  if (fromPath === toPath) return "none";
  if (explicit) return explicit;

  const fromTab = isTopLevelTab(fromPath);
  const toTab = isTopLevelTab(toPath);

  if (fromTab && toTab) return "tab";
  if (!fromTab && toTab) return "back";
  if (fromTab && !toTab) return "forward";

  return navType === "POP" ? "back" : "forward";
}
