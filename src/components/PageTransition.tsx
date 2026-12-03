import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { type Location, useLocation, useNavigationType } from "react-router";
import { consumeTransitionDirection, type TransitionDirection } from "./pageTransitionDirection";

const PUSH_EASE = "cubic-bezier(.3,.75,.1,1)";
const PUSH_SHADOW = "-14px 0 30px rgb(0 0 0 / .28)";
const VEIL_COLOR = "#050818";

type LayerEntry = {
  key: string;
  location: Location;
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

export function PageTransition({ children }: { children: (location: Location) => ReactNode }) {
  const location = useLocation();
  const navType = useNavigationType();

  const [active, setActive] = useState<LayerEntry>(() => ({
    key: location.pathname,
    location,
  }));
  const [outgoing, setOutgoing] = useState<LayerEntry | null>(null);
  const [direction, setDirection] = useState<TransitionDirection>("none");

  const activeRef = useRef<HTMLDivElement>(null);
  const outgoingRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const runningAnimsRef = useRef<Animation[]>([]);
  const transitionIdRef = useRef(0);

  const cancelRunning = () => {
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
  };

  useEffect(() => {
    if (location.pathname === active.key) {
      if (location.key !== active.location.key || location.search !== active.location.search) {
        setActive({ key: location.pathname, location });
      }
      return;
    }

    cancelRunning();
    const dir = consumeTransitionDirection(active.key, location.pathname, navType);

    if (dir === "none" || prefersReducedMotion()) {
      setOutgoing(null);
      setDirection("none");
      setActive({ key: location.pathname, location });
      return;
    }

    setOutgoing(active);
    setDirection(dir);
    setActive({ key: location.pathname, location });
  }, [active, location, navType]);

  useLayoutEffect(() => {
    if (!outgoing || direction === "none") return;

    const incomingEl = activeRef.current;
    const outgoingEl = outgoingRef.current;
    const veilEl = veilRef.current;

    if (
      !canUseWaapi(incomingEl) ||
      !canUseWaapi(outgoingEl) ||
      (direction !== "tab" && !canUseWaapi(veilEl)) ||
      prefersReducedMotion()
    ) {
      setOutgoing(null);
      setDirection("none");
      return;
    }

    const id = ++transitionIdRef.current;
    const isTab = direction === "tab";
    const isForward = direction === "forward";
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
        if (transitionIdRef.current !== id) return;
        cancelRunning();
        setOutgoing(null);
        setDirection("none");
      });
  }, [outgoing, direction]);

  const isAnimating = outgoing !== null && direction !== "none";
  const isTab = direction === "tab";
  const isForward = direction === "forward";

  return (
    <div data-testid="page-transition" style={{ position: "fixed", inset: 0, overflow: "hidden" }}>
      <div
        key={active.key}
        ref={activeRef}
        data-layer="active"
        style={{
          position: "absolute",
          inset: 0,
          zIndex: isAnimating ? (isTab || isForward ? 3 : 1) : 1,
        }}
      >
        {children(active.location)}
      </div>

      {isAnimating && !isTab && (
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
          }}
        />
      )}

      {isAnimating && outgoing && (
        <div
          key={outgoing.key}
          ref={outgoingRef}
          data-layer="outgoing"
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            zIndex: isTab || isForward ? 1 : 3,
          }}
        >
          {children(outgoing.location)}
        </div>
      )}
    </div>
  );
}
