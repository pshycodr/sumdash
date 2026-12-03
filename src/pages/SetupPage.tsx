import { ArrowLeft, Play } from "lucide-react";
import { useState } from "react";
import { useNavigate, useParams } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { type CategoryId, getCategoryMeta } from "@/engine";
import { useActiveSessionStore } from "@/stores/session";
import { type SessionConfig, useSettingsStore } from "@/stores/settings";

const COUNT_PRESETS = [10, 25, 50, 100] as const;
const TIME_LIMITS: Array<{ label: string; value: number | null }> = [
  { label: "Off", value: null },
  { label: "10s", value: 10_000 },
  { label: "20s", value: 20_000 },
  { label: "30s", value: 30_000 },
  { label: "60s", value: 60_000 },
];

export function SetupPage() {
  const { categoryId } = useParams({ from: "/setup/$categoryId" });
  const navigate = useNavigate();
  const meta = getCategoryMeta(categoryId as CategoryId);

  const lastConfig = useSettingsStore((s) => s.lastConfig);
  const setLastConfig = useSettingsStore((s) => s.setLastConfig);
  const startNewSession = useActiveSessionStore((s) => s.startNewSession);

  const matchingLast = lastConfig?.category === meta.id ? lastConfig : null;

  const [level, setLevel] = useState<number>(matchingLast?.level ?? 1);
  const [levelMode, setLevelMode] = useState<"single" | "upTo">(
    matchingLast?.levelMode ?? "single",
  );
  const [mode, setMode] = useState<"fixed" | "endless">(matchingLast?.mode ?? "fixed");
  const [targetCount, setTargetCount] = useState<number>(matchingLast?.targetCount ?? 25);
  const [customCount, setCustomCount] = useState<string>(
    matchingLast &&
      !COUNT_PRESETS.includes(matchingLast.targetCount as (typeof COUNT_PRESETS)[number])
      ? String(matchingLast.targetCount)
      : "",
  );
  const [timeLimitMs, setTimeLimitMs] = useState<number | null>(matchingLast?.timeLimitMs ?? null);
  const [starting, setStarting] = useState(false);

  const handleStart = async () => {
    if (starting) return;
    setStarting(true);
    const parsedCustom = Number.parseInt(customCount, 10);
    const finalCount =
      customCount && Number.isFinite(parsedCustom) && parsedCustom > 0
        ? Math.min(500, parsedCustom)
        : targetCount;

    const config: SessionConfig = {
      category: meta.id,
      level,
      levelMode,
      mode,
      targetCount: finalCount,
      timeLimitMs,
    };
    setLastConfig(config);
    const sessionId = await startNewSession(config);
    void navigate({ to: "/play/$sessionId", params: { sessionId }, replace: true });
  };

  return (
    <AppShell hideNav>
      <div className="flex flex-1 flex-col gap-4 pb-4">
        <header className="flex items-center gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Back to home"
            className="size-12"
            onClick={() => void navigate({ to: "/" })}
          >
            <ArrowLeft className="size-5" />
          </Button>
          <div>
            <h1 className="text-xl font-bold tracking-tight">{meta.name}</h1>
            <p className="text-xs text-muted-foreground">{meta.description}</p>
          </div>
        </header>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Level</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-2">
              {meta.levels.map((lvl) => (
                <Button
                  key={lvl.level}
                  type="button"
                  variant={level === lvl.level ? "default" : "outline"}
                  className="min-h-12 text-xs font-medium tabular-nums"
                  onClick={() => setLevel(lvl.level)}
                >
                  {lvl.label}
                </Button>
              ))}
            </div>

            {level > 1 && (
              <ToggleGroup
                type="single"
                value={levelMode}
                onValueChange={(v) => {
                  if (v === "single" || v === "upTo") setLevelMode(v);
                }}
                className="grid w-full grid-cols-2"
              >
                <ToggleGroupItem value="single" className="min-h-12 text-xs">
                  Only this level
                </ToggleGroupItem>
                <ToggleGroupItem value="upTo" className="min-h-12 text-xs">
                  Up to this level
                </ToggleGroupItem>
              </ToggleGroup>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Session Mode</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <ToggleGroup
              type="single"
              value={mode}
              onValueChange={(v) => {
                if (v === "fixed" || v === "endless") setMode(v);
              }}
              className="grid w-full grid-cols-2"
            >
              <ToggleGroupItem value="fixed" className="min-h-12 text-sm">
                Fixed count
              </ToggleGroupItem>
              <ToggleGroupItem value="endless" className="min-h-12 text-sm">
                Endless
              </ToggleGroupItem>
            </ToggleGroup>

            {mode === "fixed" && (
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-4 gap-2">
                  {COUNT_PRESETS.map((n) => (
                    <Button
                      key={n}
                      type="button"
                      variant={!customCount && targetCount === n ? "default" : "outline"}
                      className="min-h-12 tabular-nums"
                      onClick={() => {
                        setTargetCount(n);
                        setCustomCount("");
                      }}
                    >
                      {n}
                    </Button>
                  ))}
                </div>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={500}
                  placeholder="Custom count (1–500)"
                  value={customCount}
                  onChange={(e) => setCustomCount(e.target.value)}
                  className="min-h-12 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold">Per-Question Time Limit</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-5 gap-1.5">
              {TIME_LIMITS.map((opt) => (
                <Button
                  key={opt.label}
                  type="button"
                  variant={timeLimitMs === opt.value ? "default" : "outline"}
                  className="min-h-12 px-1 text-xs tabular-nums"
                  onClick={() => setTimeLimitMs(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="mt-auto pt-2">
          <Button
            type="button"
            size="lg"
            disabled={starting}
            className="min-h-14 w-full text-base font-semibold"
            onClick={() => void handleStart()}
          >
            <Play className="size-5" data-icon="inline-start" />
            Start Practice
          </Button>
        </div>
      </div>
    </AppShell>
  );
}
