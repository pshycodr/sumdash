import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppShell } from "@/components/AppShell";
import { Choice } from "@/components/squared/Choice";
import { HoldButton } from "@/components/squared/HoldButton";
import { PenRing } from "@/components/squared/PenRing";
import {
  answerLenAttr,
  correctLenAttr,
  getExtraRows,
  pairAnswerLenAttr,
  promptLenAttr,
} from "@/components/squared/playHelpers";
import { SqAnswerField } from "@/components/squared/SqAnswerField";
import { SqExtraPad } from "@/components/squared/SqExtraPad";
import { SqKeypad } from "@/components/squared/SqKeypad";
import { SqMissingSession } from "@/components/squared/SqMissingSession";
import { SqNumericPad } from "@/components/squared/SqNumericPad";
import { SqOnboardingCover } from "@/components/squared/SqOnboardingCover";
import { SqPairFields } from "@/components/squared/SqPairFields";
import { SqPauseCover } from "@/components/squared/SqPauseCover";
import { SqRecoveryCover } from "@/components/squared/SqRecoveryCover";
import { SqSheetOptions } from "@/components/squared/SqSheetOptions";
import { SqSwitch } from "@/components/squared/SqSwitch";
import { type FactStat, SqTableGrid } from "@/components/squared/SqTableGrid";
import { Strike } from "@/components/squared/Strike";
import { Tally } from "@/components/squared/Tally";
import { Tick } from "@/components/squared/Tick";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { HOLD_MS } from "@/constants/squared";
import { createAppRouter } from "@/router";

function assertNoHorizontalOverflow(container: HTMLElement) {
  const elements = container.querySelectorAll<HTMLElement>(
    "button, h1, h2, h3, p, span, .question, .answer, .correct",
  );
  for (const el of elements) {
    expect(el.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
  }
}

describe("All components mount, render, interact, and avoid text overflow", () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it("mounts and unmounts UI primitives without overflow", () => {
    const { container, unmount } = render(
      <div>
        <Button variant="outline" size="sm">
          Action
        </Button>
        <Badge variant="secondary">New</Badge>
        <Toggle aria-label="Mute">Mute</Toggle>
        <ToggleGroup type="single" defaultValue="a">
          <ToggleGroupItem value="a">Alpha</ToggleGroupItem>
          <ToggleGroupItem value="b">Beta</ToggleGroupItem>
        </ToggleGroup>
        <Tabs defaultValue="t1">
          <TabsList>
            <TabsTrigger value="t1">One</TabsTrigger>
            <TabsTrigger value="t2">Two</TabsTrigger>
          </TabsList>
          <TabsContent value="t1">Tab One</TabsContent>
        </Tabs>
        <Card>
          <CardHeader>
            <CardTitle>Title</CardTitle>
            <CardDescription>Description</CardDescription>
          </CardHeader>
          <CardContent>Body</CardContent>
          <CardFooter>Footer</CardFooter>
        </Card>
      </div>,
    );

    expect(screen.getByRole("button", { name: "Action" })).toBeInTheDocument();
    expect(screen.getByText("Title")).toBeInTheDocument();
    expect(screen.getByText("Tab One")).toBeInTheDocument();
    assertNoHorizontalOverflow(container);
    unmount();
  });

  it("renders AppShell inside router context without overflow", async () => {
    const router = createAppRouter(createMemoryHistory({ initialEntries: ["/"] }));
    const { container, unmount } = render(
      <RouterProvider
        router={router}
        InnerWrap={({ children }) => <AppShell>{children}</AppShell>}
      />,
    );
    await act(async () => {
      await router.load();
    });
    assertNoHorizontalOverflow(container);
    unmount();
  });

  it("renders SVG marks (Tally, Strike, Tick, PenRing) accurately", () => {
    const { container, rerender, unmount } = render(
      <div>
        <Tally n={0} />
        <Tally n={5} />
        <Tally n={25} />
        <Strike />
        <Tick />
        <PenRing />
      </div>,
    );
    // Tally caps at 20 strokes
    const tallies = container.querySelectorAll("svg.tally");
    expect(tallies).toHaveLength(3);
    expect(tallies[0]!.querySelectorAll("path")).toHaveLength(0);
    expect(tallies[1]!.querySelectorAll("path")).toHaveLength(5);
    expect(tallies[2]!.querySelectorAll("path")).toHaveLength(20);
    expect(container.querySelector("svg.strike path")).toBeInTheDocument();
    expect(container.querySelector("svg.tick path")).toBeInTheDocument();
    expect(container.querySelector("svg.penring path")).toBeInTheDocument();

    rerender(<Tally n={7} />);
    expect(container.querySelectorAll("svg.tally path")).toHaveLength(7);
    unmount();
  });

  it("scales long questions and answers via len attributes to prevent overflow", () => {
    expect(promptLenAttr("12 × 4")).toBeUndefined();
    expect(promptLenAttr("123 + 456 + 789")).toBe("l");
    expect(promptLenAttr("Expand: (2x + 3)(4x - 5) + 10x - 7")).toBe("xl");

    expect(answerLenAttr("48")).toBeUndefined();
    expect(answerLenAttr("12x^2 + 34x")).toBe("m");
    expect(answerLenAttr("12x^2 + 34xy - 56y^2 + 78")).toBe("l");

    expect(pairAnswerLenAttr("3")).toBeUndefined();
    expect(pairAnswerLenAttr("123456")).toBe("m");
    expect(pairAnswerLenAttr("1234567890")).toBe("l");

    expect(correctLenAttr("48")).toBeUndefined();
    expect(correctLenAttr("2x + 6 + 4y")).toBe("m");
    expect(correctLenAttr("12x^2 + 34xy - 56y^2")).toBe("l");

    const { container } = render(
      <div>
        <SqAnswerField
          value="12x^2 + 34xy - 56y^2 + 78"
          feedback={{ kind: "wrong", expectedDisplay: "42", reason: "Check signs" }}
          remainingRatio={0.2}
          isLow
        />
        <SqPairFields
          labelA="x ="
          labelB="y ="
          valueA="1234567890"
          valueB="-123456"
          activeField="b"
          feedback={null}
          remainingRatio={0.5}
          isLow={false}
          onSelectField={vi.fn()}
        />
      </div>,
    );

    const answers = container.querySelectorAll(".answer");
    expect(answers[0]).toHaveAttribute("data-len", "l");
    expect(answers[1]).toHaveAttribute("data-len", "l");
    expect(answers[2]).toHaveAttribute("data-len", "m");
    assertNoHorizontalOverflow(container);
  });

  it("handles SqPairFields selection and feedback states", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <SqPairFields
        labelA="p ="
        labelB="q ="
        valueA="3"
        valueB="-4"
        activeField="a"
        feedback={null}
        remainingRatio={0.4}
        isLow
        onSelectField={onSelect}
      />,
    );

    fireEvent.click(screen.getByText("p =").closest("button")!);
    fireEvent.click(screen.getByText("q =").closest("button")!);
    expect(onSelect).toHaveBeenCalledWith("a");
    expect(onSelect).toHaveBeenCalledWith("b");

    rerender(
      <SqPairFields
        labelA="p ="
        labelB="q ="
        valueA="3"
        valueB="-4"
        activeField="a"
        feedback={{ kind: "wrong", expectedDisplay: "p = 3, q = 4" }}
        remainingRatio={null}
        isLow={false}
        onSelectField={onSelect}
      />,
    );
    expect(document.querySelectorAll("svg.strike")).toHaveLength(2);
  });

  it("handles SqNumericPad, SqExtraPad, and SqKeypad interactions", () => {
    const onKey = vi.fn();
    const onBackspace = vi.fn();
    const onSubmit = vi.fn();
    const onNextField = vi.fn();

    const { container } = render(
      <div>
        <SqKeypad
          answerKind="pair"
          hasSecondField
          onKey={onKey}
          onBackspace={onBackspace}
          onSubmit={onSubmit}
          onNextField={onNextField}
        />
        <SqExtraPad rows={getExtraRows("expression")} disabled={false} onKey={onKey} />
        <SqNumericPad
          answerKind="number"
          hasSecondField={false}
          disabled
          onKey={onKey}
          onBackspace={onBackspace}
          onSubmit={onSubmit}
        />
      </div>,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "1" })[0]!);
    fireEvent.click(screen.getAllByRole("button", { name: "Backspace" })[0]!);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Submit" })[0]!);
    expect(onKey).toHaveBeenCalledWith("1");
    expect(onBackspace).toHaveBeenCalledTimes(1);
    expect(onNextField).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    assertNoHorizontalOverflow(container);
  });

  it("handles SqTableGrid hold-for-speed popover and SqSheetOptions custom stepper", () => {
    vi.useFakeTimers();
    const stats = new Map<string, FactStat>([
      ["12x4", { level: "4", medianMs: 1250, weak: false }],
      ["14x6", { level: "1", medianMs: 4900, weak: true }],
    ]);

    const onSelectDecade = vi.fn();
    const onToggleTable = vi.fn();
    const onToggleAll = vi.fn();

    const { container } = render(
      <SqTableGrid
        decade={1}
        selectedTables={[12]}
        factStats={stats}
        onSelectDecade={onSelectDecade}
        onToggleTable={onToggleTable}
        onToggleAllInDecade={onToggleAll}
      />,
    );

    const col12 = screen.getByRole("button", { name: "Table of 12" });
    const cell = col12.querySelectorAll("i")[2]!;
    fireEvent.pointerDown(cell);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.pointerUp(cell);
    expect(screen.getByText(/1.3s/)).toBeInTheDocument();
    assertNoHorizontalOverflow(container);

    const onChangeCount = vi.fn();
    const onChangeTime = vi.fn();
    render(
      <SqSheetOptions
        open
        mode="fixed"
        targetCount={25}
        timeLimitMs={null}
        onClose={vi.fn()}
        onChangeMode={vi.fn()}
        onChangeCount={onChangeCount}
        onChangeTimeLimit={onChangeTime}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "More questions" }));
    expect(onChangeCount).toHaveBeenCalledWith(30);
    fireEvent.click(screen.getByRole("button", { name: "Fewer questions" }));
    expect(onChangeCount).toHaveBeenCalledWith(20);
  });

  it("handles HoldButton keyboard & pointer cancel and Choice/SqSwitch/Covers", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    const { container } = render(
      <div>
        <HoldButton onDone={onDone}>Hold erase</HoldButton>
        <Choice name="c" items={["a", "b"] as const} value="a" onPick={vi.fn()} label={(v) => v} />
        <SqSwitch name="sw" on={false} label="Sound" hint="Clicks" onClick={vi.fn()} />
        <SqOnboardingCover open onDone={vi.fn()} />
        <SqPauseCover
          mode="paused"
          onResume={vi.fn()}
          onOpenEnd={vi.fn()}
          onConfirmEnd={vi.fn()}
          onCancelEnd={vi.fn()}
        />
        <SqRecoveryCover
          open
          subjectName="Tables"
          answeredCount={4}
          onResume={vi.fn()}
          onDiscard={vi.fn()}
        />
        <SqMissingSession onBack={vi.fn()} />
      </div>,
    );

    const holdBtn = screen.getByRole("button", { name: "Hold erase" });
    fireEvent.keyDown(holdBtn, { key: "Enter" });
    act(() => {
      vi.advanceTimersByTime(HOLD_MS);
    });
    expect(onDone).toHaveBeenCalledTimes(1);

    fireEvent.pointerDown(holdBtn);
    fireEvent.pointerLeave(holdBtn);
    act(() => {
      vi.advanceTimersByTime(HOLD_MS);
    });
    expect(onDone).toHaveBeenCalledTimes(1);

    assertNoHorizontalOverflow(container);
  });
});
