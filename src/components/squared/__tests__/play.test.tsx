import fs from "node:fs";
import path from "node:path";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { fraction } from "mathjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Problem } from "@/engine";
import { createAppRouter } from "@/router";
import { useActiveSessionStore } from "@/stores/session";
import { useSettingsStore } from "@/stores/settings";

const completeSessionWithAttemptsMock = vi.fn().mockResolvedValue(undefined);

vi.mock("@/db", async (importOriginal) => {
  const orig = await importOriginal<typeof import("@/db")>();
  return {
    ...orig,
    completeSessionWithAttempts: (...args: unknown[]) => completeSessionWithAttemptsMock(...args),
  };
});

function makeProblem(overrides: Partial<Problem> & { answer: Problem["answer"] }): Problem {
  return {
    id: `p-${Math.random()}`,
    category: "algebra",
    level: 1,
    problemType: "linear",
    prompt: "Solve x + 2 = 5",
    ...overrides,
  };
}

function seedActiveSession(problems: Problem[], timeLimitMs: number | null = null) {
  useSettingsStore.setState({ haptics: false, autoAdvance: false });
  useActiveSessionStore.setState({
    session: {
      id: "sess-1",
      startedAt: Date.now(),
      endedAt: null,
      status: "active",
      category: problems[0]?.category ?? "tables",
      levels: [1],
      mode: "fixed",
      targetCount: problems.length,
      timeLimitMs,
    },
    problems,
    bank: problems,
  });
}

async function renderPlay() {
  const router = createAppRouter(createMemoryHistory({ initialEntries: ["/play/sess-1"] }));
  const result = render(<RouterProvider router={router} />);
  await act(async () => {
    await router.load();
  });
  return result;
}

describe("Squared PlayPage & Keypads", () => {
  beforeEach(() => {
    completeSessionWithAttemptsMock.mockClear();
  });

  afterEach(() => {
    cleanup();
    useActiveSessionStore.getState().clearSession();
  });

  it("renders number keypad, handles unreadable without recording, and records correct + combo", async () => {
    seedActiveSession([
      makeProblem({
        category: "tables",
        prompt: "7 × 8",
        answer: { kind: "number", value: fraction(56) },
      }),
      makeProblem({
        category: "tables",
        prompt: "6 × 9",
        answer: { kind: "number", value: fraction(54) },
      }),
    ]);

    await renderPlay();

    // Submit empty -> unreadable
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("status")).toHaveTextContent("Could not read that. Check your answer.");
    expect(completeSessionWithAttemptsMock).not.toHaveBeenCalled();

    // Typing clears unreadable
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "6" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await screen.findByText("Spot on!");
    // Not written per-question; batched until session finishes
    expect(completeSessionWithAttemptsMock).not.toHaveBeenCalled();

    // Advance to question 2 and finish sheet -> single batched write
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "4" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(screen.getByText("2 in a row")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(completeSessionWithAttemptsMock).toHaveBeenCalledTimes(1));
    expect(completeSessionWithAttemptsMock.mock.calls[0]?.[0]).toBe("sess-1");
    expect(completeSessionWithAttemptsMock.mock.calls[0]?.[1]).toHaveLength(2);
    expect(completeSessionWithAttemptsMock.mock.calls[0]?.[1]?.[0]).toMatchObject({
      result: "correct",
      userInput: "56",
    });
  });

  it("renders expression, inequality, and roots keypads with extra rows", async () => {
    seedActiveSession([
      makeProblem({
        prompt: "Expand 2(x + 3)",
        answer: { kind: "expression", target: "2x + 6", rule: "expanded" },
      }),
    ]);
    const { unmount } = await renderPlay();
    expect(screen.getByRole("button", { name: "Squared" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "b" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "a" })).toBeInTheDocument();
    unmount();

    seedActiveSession([
      makeProblem({
        prompt: "2x > 6",
        answer: { kind: "inequality", op: ">", boundary: fraction(3) },
      }),
    ]);
    const r2 = await renderPlay();
    expect(screen.getByRole("button", { name: "Greater than" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Less than or equal" })).toBeInTheDocument();
    r2.unmount();

    seedActiveSession([
      makeProblem({
        prompt: "x² = 9",
        answer: { kind: "roots", values: [fraction(-3), fraction(3)] },
      }),
    ]);
    await renderPlay();
    expect(screen.getByRole("button", { name: "Comma" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Plus or minus" })).toBeInTheDocument();
  });

  it("renders pair (x=, y=) and completeSquare (p=, q=) with Next key", async () => {
    seedActiveSession([
      makeProblem({
        prompt: "x + y = 5, x − y = 1",
        answer: { kind: "pair", x: fraction(3), y: fraction(2) },
      }),
      makeProblem({
        prompt: "x² + 6x + 5",
        answer: { kind: "completeSquare", p: fraction(3), q: fraction(-4) },
      }),
    ]);
    await renderPlay();

    expect(screen.getByText("x =")).toBeInTheDocument();
    expect(screen.getByText("y =")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "3" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "2" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByText("Spot on!");

    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByText("p =")).toBeInTheDocument());
    expect(screen.getByText("q =")).toBeInTheDocument();
  });

  it("opens Pause and End sheet covers", async () => {
    seedActiveSession([
      makeProblem({
        category: "tables",
        prompt: "3 × 4",
        answer: { kind: "number", value: fraction(12) },
      }),
    ]);
    await renderPlay();

    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByText("Paused")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "End this sheet" }));
    expect(screen.getByText("End this sheet?")).toBeInTheDocument();
  });
});

describe("Squared PlayPage text wrapping & overflow", () => {
  let styleEl: HTMLStyleElement | null = null;

  beforeEach(() => {
    const css = fs.readFileSync(path.resolve(process.cwd(), "src/styles/squared.css"), "utf8");
    styleEl = document.createElement("style");
    styleEl.textContent = css;
    document.head.appendChild(styleEl);
  });

  afterEach(() => {
    cleanup();
    useActiveSessionStore.getState().clearSession();
    if (styleEl) {
      styleEl.remove();
      styleEl = null;
    }
  });

  it("wraps long algebra question, answer, and wrong-answer hint without horizontal overflow", async () => {
    seedActiveSession([
      makeProblem({
        category: "algebra",
        problemType: "expand",
        prompt: "Expand (2x + 3)(x − 5)",
        answer: { kind: "expression", target: "2x^2 - 7x - 15", rule: "expanded" },
      }),
    ]);

    const { container } = await renderPlay();

    const questionEl = container.querySelector(".question") as HTMLElement;
    expect(questionEl).toBeInTheDocument();
    const questionStyle = getComputedStyle(questionEl);
    expect(questionStyle.whiteSpace).toBe("normal");
    expect(["anywhere", "break-word"]).toContain(questionStyle.overflowWrap);

    const answerHandEl = container.querySelector(".answer > .hand") as HTMLElement;
    expect(answerHandEl).toBeInTheDocument();
    const answerHandStyle = getComputedStyle(answerHandEl);
    expect(answerHandStyle.whiteSpace).toBe("normal");
    expect(["anywhere", "break-word"]).toContain(answerHandStyle.overflowWrap);

    // Submit a wrong answer to trigger the .fix wrong-answer hint
    fireEvent.click(screen.getByRole("button", { name: "1" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(container.querySelector(".fix")).toBeInTheDocument());

    const afterEl = container.querySelector(".after") as HTMLElement;
    const afterStyle = getComputedStyle(afterEl);
    expect(afterStyle.height).toBe("auto");

    const fixEl = container.querySelector(".fix") as HTMLElement;
    const fixStyle = getComputedStyle(fixEl);
    expect(fixStyle.flexWrap).toBe("wrap");

    const correctEl = container.querySelector(".correct") as HTMLElement;
    const correctStyle = getComputedStyle(correctEl);
    expect(correctStyle.whiteSpace).toBe("normal");
    expect(["anywhere", "break-word"]).toContain(correctStyle.overflowWrap);

    const hintSpans = container.querySelectorAll(".fix p span");
    expect(hintSpans.length).toBeGreaterThan(0);
    for (const span of hintSpans) {
      const spanStyle = getComputedStyle(span);
      expect(spanStyle.width).not.toBe("max-content");
      expect(spanStyle.whiteSpace).toBe("normal");
      expect(spanStyle.maxWidth).toBe("100%");
    }
  });

  it("wraps long BODMAS and Tables wrong-answer hints and questions cleanly", async () => {
    seedActiveSession([
      makeProblem({
        category: "bodmas",
        problemType: "bodmas",
        prompt: "12 + 3 × (8 − 4)",
        answer: { kind: "number", value: fraction(24) },
      }),
      makeProblem({
        category: "tables",
        problemType: "tables",
        prompt: "12 × 13",
        answer: { kind: "number", value: fraction(156) },
      }),
    ]);

    const { container } = await renderPlay();

    // BODMAS question
    const bodmasQuestion = container.querySelector(".question") as HTMLElement;
    expect(getComputedStyle(bodmasQuestion).whiteSpace).toBe("normal");

    fireEvent.click(screen.getByRole("button", { name: "9" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(container.querySelector(".fix")).toBeInTheDocument());

    const bodmasFix = container.querySelector(".fix") as HTMLElement;
    expect(getComputedStyle(bodmasFix).flexWrap).toBe("wrap");
    const bodmasHints = container.querySelectorAll(".fix p span");
    expect(bodmasHints.length).toBeGreaterThan(0);
    expect(getComputedStyle(bodmasHints[0] as HTMLElement).width).not.toBe("max-content");

    // Advance to Tables question
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(container.querySelector(".question")).toHaveTextContent("12 × 13"));

    fireEvent.click(screen.getByRole("button", { name: "9" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(container.querySelector(".fix")).toBeInTheDocument());

    const tablesHints = container.querySelectorAll(".fix p span");
    expect(tablesHints.length).toBeGreaterThan(0);
    for (const span of tablesHints) {
      const spanStyle = getComputedStyle(span);
      expect(spanStyle.width).not.toBe("max-content");
      expect(spanStyle.whiteSpace).toBe("normal");
    }
  });
});

describe("Squared PlayPage multi-line wrong-answer explanations", () => {
  afterEach(() => {
    cleanup();
    useActiveSessionStore.getState().clearSession();
  });

  it("renders 11 × 7 wrong-answer explanation as 3 separate highlighted lines in order", async () => {
    seedActiveSession([
      makeProblem({
        category: "tables",
        problemType: "tables",
        prompt: "11 × 7",
        answer: { kind: "number", value: fraction(77) },
      }),
    ]);

    const { container } = await renderPlay();
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit" }));

    await waitFor(() => expect(container.querySelector(".fix")).toBeInTheDocument());
    const spans = Array.from(container.querySelectorAll(".fix p.hand span"));
    expect(spans.map((s) => s.textContent)).toEqual(["10 × 7 = 70", "1 × 7 = 7", "70 + 7 = 77"]);
  });

  it("renders multi-line explanations (>= 2 lines) across mixed, big, bodmas, and algebra", async () => {
    seedActiveSession([
      makeProblem({
        category: "mixed",
        problemType: "multiply-add",
        prompt: "12 × 3 + 14 × 2",
        answer: { kind: "number", value: fraction(64) },
      }),
      makeProblem({
        category: "big",
        problemType: "division",
        prompt: "144 ÷ 12",
        answer: { kind: "number", value: fraction(12) },
      }),
      makeProblem({
        category: "bodmas",
        problemType: "bodmas-brackets",
        prompt: "12 + 3 × (8 − 4)",
        answer: { kind: "number", value: fraction(24) },
      }),
      makeProblem({
        category: "algebra",
        problemType: "linear-equation",
        prompt: "Solve: 2x + 3 = 11",
        answer: { kind: "number", value: fraction(4) },
      }),
    ]);

    const { container } = await renderPlay();

    for (let i = 0; i < 4; i++) {
      fireEvent.click(screen.getByRole("button", { name: "1" }));
      fireEvent.click(screen.getByRole("button", { name: "Submit" }));
      await waitFor(() => expect(container.querySelector(".fix")).toBeInTheDocument());
      const spans = container.querySelectorAll(".fix p.hand span");
      expect(spans.length).toBeGreaterThanOrEqual(2);

      if (i < 3) {
        fireEvent.click(screen.getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(container.querySelector(".fix")).not.toBeInTheDocument());
      }
    }
  });
});
