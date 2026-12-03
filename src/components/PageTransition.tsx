import { useLocation, useRouter } from "@tanstack/react-router";
import { type ReactNode, useEffect, useLayoutEffect, useRef } from "react";
import { consumeTransitionDirection, type TransitionDirection } from "./pageTransitionDirection";

const PUSH_EASE = "cubic-bezier(.3,.75,.1,1)";
const PUSH_SHADOW = "-14px 0 30px rgb(0 0 0 / .28)";
const VEIL_COLOR = "#050818";

type PendingTransition = {
  id: number;
  dir: Exclude<TransitionDirection, "none">;
  clone: HTMLElement;
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function canUseWaapi(el: HTMLElement | null): el is HTMLElement {
  return el !== null && typeof el.animate === "function";
}

function clearLayerStyles(el: HTMLElement | null): void {
  if (!el) return;
  el.style.transform = "";
  el.style.boxShadow = "";
  el.style.willChange = "";
  el.style.pointerEvents = "";
  el.style.opacity = "";
}

function cloneWithScroll(source: HTMLElement): HTMLElement {
  const clone = source.cloneNode(true) as HTMLElement;
  const srcScrolls = source.querySelectorAll(".scroll");
  const dstScrolls = clone.querySelectorAll(".scroll");
  srcScrolls.forEach((s, idx) => {
    const d = dstScrolls[idx];
    if (d) d.scrollTop = s.scrollTop;
  });
  return clone;
}

export function PageTransition({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = useLocation({ select: (l) => l.pathname });

  const activeRef = useRef<HTMLDivElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const runningAnimsRef = useRef<Animation[]>([]);
  const pendingRef = useRef<PendingTransition | null>(null);
  const transitionIdRef = useRef(0);

  const cleanupTransition = () => {
    for (const anim of runningAnimsRef.current) {
      try {
        anim.cancel();
      } catch {
        // ignore if already finished
      }
    }
    runningAnimsRef.current = [];
    clearLayerStyles(activeRef.current);
    clearLayerStyles(outgoingRef.current);
    clearLayerStyles(veilRef.current);
    if (outgoingRef.current) {
      outgoingRef.current.innerHTML = "";
      outgoingRef.current.style.display = "none";
    }
    if (veilRef.current) {
      veilRef.current.style.display = "none";
    }
  };

  useEffect(() => {
    return router.subscribe("onBeforeNavigate", ({ fromLocation, toLocation, pathChanged }) => {
      if (!pathChanged || !fromLocation || fromLocation.pathname === toLocation.pathname) return;

      cleanupTransition();
      const dir = consumeTransitionDirection(fromLocation.pathname, toLocation.pathname);
      const activeEl = activeRef.current;

      if (dir === "none" || prefersReducedMotion() || !canUseWaapi(activeEl)) {
        pendingRef.current = null;
        return;
      }

      pendingRef.current = {
        id: ++transitionIdRef.current,
        dir,
        clone: cloneWithScroll(activeEl),
      };
    });
  }, [router]);

  useLayoutEffect(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    if (!pending) return;

    const incomingEl = activeRef.current;
    const outgoingEl = outgoingRef.current;
    const veilEl = veilRef.current;
    const isTab = pending.dir === "tab";
    const isForward = pending.dir === "forward";

    if (!canUseWaapi(incomingEl) || !canUseWaapi(outgoingEl) || (!isTab && !canUseWaapi(veilEl))) {
      cleanupTransition();
      return;
    }

    outgoingEl.innerHTML = "";
    outgoingEl.appendChild(pending.clone);
    outgoingEl.style.display = "";
    outgoingEl.style.zIndex = isTab || isForward ? "1" : "3";
    incomingEl.style.zIndex = isTab || isForward ? "3" : "1";

    if (veilEl) {
      veilEl.style.display = isTab ? "none" : "";
    }

    const duration = isTab ? 150 : isForward ? 480 : 420;
    const timing: KeyframeAnimationOptions = { duration, easing: PUSH_EASE, fill: "both" };

    incomingEl.style.pointerEvents = "none";
    outgoingEl.style.pointerEvents = "none";
    if (!isTab) {
      incomingEl.style.willChange = "transform";
      outgoingEl.style.willChange = "transform";
    }

    const anims: Animation[] = isTab
      ? [
          incomingEl.animate(
            { opacity: [0, 1] },
            { duration: 150, easing: "ease-out", fill: "both" },
          ),
          outgoingEl.animate(
            { opacity: [1, 0] },
            { duration: 150, easing: "ease-in", fill: "both" },
          ),
        ]
      : isForward
        ? [
            incomingEl.animate(
              {
                transform: ["translateX(100%)", "translateX(0)"],
                boxShadow: [PUSH_SHADOW, PUSH_SHADOW],
              },
              timing,
            ),
            outgoingEl.animate({ transform: ["translateX(0)", "translateX(-24%)"] }, timing),
            veilEl!.animate({ opacity: [0, 0.28] }, timing),
          ]
        : [
            outgoingEl.animate(
              {
                transform: ["translateX(0)", "translateX(100%)"],
                boxShadow: [PUSH_SHADOW, PUSH_SHADOW],
              },
              timing,
            ),
            incomingEl.animate({ transform: ["translateX(-24%)", "translateX(0)"] }, timing),
            veilEl!.animate({ opacity: [0.28, 0] }, timing),
          ];

    runningAnimsRef.current = anims;

    void Promise.all(anims.map((a) => a.finished))
      .catch(() => undefined)
      .then(() => {
        if (transitionIdRef.current !== pending.id) return;
        cleanupTransition();
        if (activeRef.current) activeRef.current.style.zIndex = "1";
      });
  }, [pathname]);

  return (
    <div data-testid="page-transition" style={{ position: "fixed", inset: 0, overflow: "hidden" }}>
      <div
        ref={activeRef}
        data-layer="active"
        style={{ position: "absolute", inset: 0, zIndex: 1 }}
      >
        {children}
      </div>

      <div
        ref={veilRef}
        data-layer="veil"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 2,
          backgroundColor: VEIL_COLOR,
          pointerEvents: "none",
          display: "none",
        }}
      />

      <div
        ref={outgoingRef}
        data-layer="outgoing"
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: 1,
          display: "none",
        }}
      />
    </div>
  );
}
