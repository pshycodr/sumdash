import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useNavigate,
} from "@tanstack/react-router";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { useEffect, useRef } from "react";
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
      <button type="button" onClick={() => void navigate({ to: "/stats" })}>
        To Stats
      </button>
      <button type="button" onClick={() => void navigate({ to: "/settings" })}>
        To Settings
      </button>
      <button
        type="button"
        onClick={() => void navigate({ to: "/play/$sessionId", params: { sessionId: "1" } })}
      >
        To Play
      </button>
      <button
        type="button"
        onClick={() =>
          void navigate({ to: "/report/$sessionId", params: { sessionId: "1" }, replace: true })
        }
      >
        To Report
      </button>
      <button type="button" onClick={() => void navigate({ to: "/" })}>
        To Home
      </button>
    </div>
  );
}

function buildTestRouter(initialPath = "/", mounts?: { home?: () => void; play?: () => void }) {
  const rootRoute = createRootRoute({
    component: () => (
      <PageTransition>
        <Outlet />
      </PageTransition>
    ),
  });
  const homeRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => <NavPage label="Home" onMount={mounts?.home} />,
  });
  const statsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/stats",
    component: () => <NavPage label="Stats" />,
  });
  const settingsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/settings",
    component: () => <NavPage label="Settings" />,
  });
  const playRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/play/$sessionId",
    component: () => <NavPage label="Play" onMount={mounts?.play} />,
  });
  const reportRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: "/report/$sessionId",
    component: () => <NavPage label="Report" />,
  });

  const tree = rootRoute.addChildren([
    homeRoute,
    statsRoute,
    settingsRoute,
    playRoute,
    reportRoute,
  ]);

  return createRouter({
    routeTree: tree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  });
}

describe("PageTransition (TanStack Router)", () => {
  const origAnimate = HTMLElement.prototype.animate;
  const origMatchMedia = window.matchMedia;

  afterEach(() => {
    cleanup();
    HTMLElement.prototype.animate = origAnimate;
    window.matchMedia = origMatchMedia;
  });

  it("navigates immediately when element.animate is undefined (jsdom)", async () => {
    // @ts-expect-error testing missing WAAPI in jsdom
    HTMLElement.prototype.animate = undefined;
    const playMount = vi.fn();

    const router = buildTestRouter("/", { play: playMount });
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(screen.getByText("Home")).toBeInTheDocument());

    act(() => {
      screen.getByRole("button", { name: "To Play" }).click();
    });

    await waitFor(() => expect(screen.getByText("Play")).toBeInTheDocument());
    expect(screen.queryByText("Home")).not.toBeInTheDocument();
    expect(playMount).toHaveBeenCalledTimes(1);

    act(() => {
      screen.getByRole("button", { name: "To Report" }).click();
    });
    await waitFor(() => expect(screen.getByText("Report")).toBeInTheDocument());
    expect(screen.queryByText("Play")).not.toBeInTheDocument();

    act(() => {
      screen.getByRole("button", { name: "To Home" }).click();
    });
    await waitFor(() => expect(screen.getByText("Home")).toBeInTheDocument());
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
    const router = buildTestRouter("/", { play: playMount });
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(screen.getByText("Home")).toBeInTheDocument());

    // Tab switch Home -> Stats: 150ms opacity crossfade
    act(() => {
      screen.getByRole("button", { name: "To Stats" }).click();
    });
    await waitFor(() => expect(animateCalls).toHaveLength(2));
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
    await waitFor(() => expect(animateCalls).toHaveLength(2));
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
    await waitFor(() => expect(animateCalls).toHaveLength(3));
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
    await waitFor(() => expect(animateCalls).toHaveLength(3));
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

  it("navigates instantly when prefers-reduced-motion is reduce", async () => {
    const animateSpy = vi.fn();
    HTMLElement.prototype.animate = animateSpy as unknown as typeof HTMLElement.prototype.animate;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    const router = buildTestRouter("/");
    render(<RouterProvider router={router} />);
    await waitFor(() => expect(screen.getByText("Home")).toBeInTheDocument());

    act(() => {
      screen.getByRole("button", { name: "To Play" }).click();
    });

    await waitFor(() => expect(screen.getByText("Play")).toBeInTheDocument());
    expect(animateSpy).not.toHaveBeenCalled();
    expect(screen.queryByText("Home")).not.toBeInTheDocument();
  });
});
