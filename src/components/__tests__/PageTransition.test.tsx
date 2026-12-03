import { act, cleanup, render, screen } from "@testing-library/react";
import { useEffect, useRef } from "react";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PageTransition } from "../PageTransition";

function NavPage({ label, onMount }: { label: string; onMount?: () => void }) {
  const navigate = useNavigate();
  const mountedRef = useRef(false);

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
    }
    onMount?.();
  }, [onMount]);

  return (
    <div>
      <span>{label}</span>
      <button type="button" onClick={() => navigate("/stats")}>
        To Stats
      </button>
      <button type="button" onClick={() => navigate("/settings")}>
        To Settings
      </button>
      <button type="button" onClick={() => navigate("/play/1")}>
        To Play
      </button>
      <button type="button" onClick={() => navigate("/report/1", { replace: true })}>
        To Report
      </button>
      <button type="button" onClick={() => navigate("/")}>
        To Home
      </button>
    </div>
  );
}

function renderWithTransition(
  initialPath = "/",
  mounts?: { home?: () => void; play?: () => void },
) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <PageTransition>
        {(loc) => (
          <Routes location={loc}>
            <Route path="/" element={<NavPage label="Home" onMount={mounts?.home} />} />
            <Route path="/stats" element={<NavPage label="Stats" />} />
            <Route path="/settings" element={<NavPage label="Settings" />} />
            <Route path="/play/:id" element={<NavPage label="Play" onMount={mounts?.play} />} />
            <Route path="/report/:id" element={<NavPage label="Report" />} />
          </Routes>
        )}
      </PageTransition>
    </MemoryRouter>,
  );
}

describe("PageTransition", () => {
  const origAnimate = HTMLElement.prototype.animate;
  const origMatchMedia = window.matchMedia;

  afterEach(() => {
    cleanup();
    HTMLElement.prototype.animate = origAnimate;
    window.matchMedia = origMatchMedia;
  });

  it("navigates immediately when element.animate is undefined (jsdom)", () => {
    // @ts-expect-error testing missing WAAPI in jsdom
    HTMLElement.prototype.animate = undefined;
    const playMount = vi.fn();

    renderWithTransition("/", { play: playMount });
    expect(screen.getByText("Home")).toBeInTheDocument();

    act(() => {
      screen.getByRole("button", { name: "To Play" }).click();
    });

    expect(screen.getByText("Play")).toBeInTheDocument();
    expect(screen.queryByText("Home")).not.toBeInTheDocument();
    expect(playMount).toHaveBeenCalledTimes(1);

    act(() => {
      screen.getByRole("button", { name: "To Report" }).click();
    });
    expect(screen.getByText("Report")).toBeInTheDocument();
    expect(screen.queryByText("Play")).not.toBeInTheDocument();

    act(() => {
      screen.getByRole("button", { name: "To Home" }).click();
    });
    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.queryByText("Report")).not.toBeInTheDocument();
  });

  it("crossfades tabs (150ms opacity, no slide), animates forward (480ms) and back (420ms) with WAAPI", async () => {
    const resolvers: Array<() => void> = [];
    const animateCalls: Array<{
      keyframes: Keyframe[] | PropertyIndexedKeyframes | null;
      options?: number | KeyframeAnimationOptions;
      cancel: ReturnType<typeof vi.fn>;
    }> = [];

    HTMLElement.prototype.animate = vi.fn(function (
      keyframes: Keyframe[] | PropertyIndexedKeyframes | null,
      options?: number | KeyframeAnimationOptions,
    ) {
      let resolveFinished!: () => void;
      const finished = new Promise<Animation>((res) => {
        resolveFinished = () => res({} as Animation);
      });
      resolvers.push(resolveFinished);
      const cancel = vi.fn();
      animateCalls.push({ keyframes, options, cancel });
      return { finished, cancel } as unknown as Animation;
    }) as typeof HTMLElement.prototype.animate;

    const playMount = vi.fn();
    renderWithTransition("/", { play: playMount });

    // Tab switch Home -> Stats: 150ms opacity crossfade, no translateX slide
    act(() => {
      screen.getByRole("button", { name: "To Stats" }).click();
    });
    expect(animateCalls).toHaveLength(2);
    expect(animateCalls[0]?.keyframes).toEqual({ opacity: [0, 1] });
    expect(animateCalls[0]?.options).toMatchObject({
      duration: 150,
      easing: "ease-out",
      fill: "both",
    });
    expect(animateCalls[1]?.keyframes).toEqual({ opacity: [1, 0] });
    expect(animateCalls[1]?.options).toMatchObject({
      duration: 150,
      easing: "ease-in",
      fill: "both",
    });

    await act(async () => {
      resolvers.splice(0).forEach((r) => r());
      await Promise.resolve();
    });
    expect(screen.getByText("Stats")).toBeInTheDocument();
    expect(screen.queryByText("Home")).not.toBeInTheDocument();

    // Tab switch Stats -> Settings: 150ms opacity crossfade
    animateCalls.length = 0;
    act(() => {
      screen.getByRole("button", { name: "To Settings" }).click();
    });
    expect(animateCalls).toHaveLength(2);
    expect(animateCalls[0]?.options).toMatchObject({ duration: 150 });
    await act(async () => {
      resolvers.splice(0).forEach((r) => r());
      await Promise.resolve();
    });
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.queryByText("Stats")).not.toBeInTheDocument();

    // Forward push: Settings -> Play (480ms)
    animateCalls.length = 0;
    act(() => {
      screen.getByRole("button", { name: "To Play" }).click();
    });
    expect(animateCalls).toHaveLength(3);
    expect(animateCalls[0]?.options).toMatchObject({
      duration: 480,
      easing: "cubic-bezier(.3,.75,.1,1)",
      fill: "both",
    });
    expect(screen.getByText("Play")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(playMount).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolvers.splice(0).forEach((r) => r());
      await Promise.resolve();
    });

    // Outgoing unmounted, incoming still mounted once without re-running effect
    expect(screen.getByText("Play")).toBeInTheDocument();
    expect(screen.queryByText("Settings")).not.toBeInTheDocument();
    expect(playMount).toHaveBeenCalledTimes(1);
    for (const call of animateCalls) {
      expect(call.cancel).toHaveBeenCalledTimes(1);
    }

    // Back push: Play -> Home (420ms)
    animateCalls.length = 0;
    act(() => {
      screen.getByRole("button", { name: "To Home" }).click();
    });
    expect(animateCalls).toHaveLength(3);
    expect(animateCalls[0]?.options).toMatchObject({
      duration: 420,
      easing: "cubic-bezier(.3,.75,.1,1)",
      fill: "both",
    });

    await act(async () => {
      resolvers.splice(0).forEach((r) => r());
      await Promise.resolve();
    });

    expect(screen.getByText("Home")).toBeInTheDocument();
    expect(screen.queryByText("Play")).not.toBeInTheDocument();
  });

  it("navigates instantly when prefers-reduced-motion is reduce", () => {
    const animateSpy = vi.fn();
    HTMLElement.prototype.animate = animateSpy as unknown as typeof HTMLElement.prototype.animate;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    renderWithTransition("/");
    act(() => {
      screen.getByRole("button", { name: "To Play" }).click();
    });

    expect(animateSpy).not.toHaveBeenCalled();
    expect(screen.getByText("Play")).toBeInTheDocument();
    expect(screen.queryByText("Home")).not.toBeInTheDocument();
  });
});
