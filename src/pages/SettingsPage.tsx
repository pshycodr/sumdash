import {
  ChevronRight,
  Download,
  Minus,
  Moon,
  Plus,
  Smartphone,
  Sun,
  Target,
  Trash2,
  Upload,
  Vibrate,
  Zap,
} from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { APP_NAME, APP_VERSION } from "@/constants/app";
import {
  exportDatabaseBackup,
  getLocalDateString,
  importDatabaseBackup,
  resetDatabase,
} from "@/db";
import { cn } from "@/lib/utils";
import { exportJsonBackup } from "@/platform/backup";
import { type ThemeMode, useSettingsStore } from "@/stores/settings";

const GOAL_PRESETS = [10, 20, 30, 50] as const;

const THEME_OPTIONS: Array<{
  value: ThemeMode;
  label: string;
  icon: typeof Moon;
}> = [
  { value: "dark", label: "Dark", icon: Moon },
  { value: "light", label: "Light", icon: Sun },
  { value: "system", label: "System", icon: Smartphone },
];

export function SettingsPage() {
  const theme = useSettingsStore((s) => s.theme);
  const haptics = useSettingsStore((s) => s.haptics);
  const autoAdvance = useSettingsStore((s) => s.autoAdvance);
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);

  const setTheme = useSettingsStore((s) => s.setTheme);
  const setHaptics = useSettingsStore((s) => s.setHaptics);
  const setAutoAdvance = useSettingsStore((s) => s.setAutoAdvance);
  const setDailyGoal = useSettingsStore((s) => s.setDailyGoal);
  const resetSettings = useSettingsStore((s) => s.resetSettings);

  const [resetOpen, setResetOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    try {
      const payload = await exportDatabaseBackup();
      const filename = `sumdash-backup-${getLocalDateString()}.json`;
      await exportJsonBackup(filename, JSON.stringify(payload, null, 2));
      toast.success("Backup exported");
    } catch {
      toast.error("Failed to export backup");
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importDatabaseBackup(text);
      toast.success(`Restored ${res.sessionsCount} sessions and ${res.attemptsCount} attempts`);
    } catch {
      toast.error("Invalid backup file");
    }
  };

  const handleResetAll = async () => {
    await Promise.all([resetDatabase(), resetSettings()]);
    setResetOpen(false);
    toast.success("All data cleared");
  };

  return (
    <AppShell>
      <div className="flex flex-col gap-5 pb-6">
        <header className="pt-1">
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-xs text-muted-foreground">
            Customize feedback, daily target, and local backups
          </p>
        </header>

        {/* Appearance */}
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Appearance
          </h2>
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-border/70 bg-card p-1.5">
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
              const active = theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTheme(value)}
                  className={cn(
                    "flex min-h-12 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-all duration-150 active:scale-95",
                    active
                      ? "bg-primary text-primary-foreground shadow-xs"
                      : "text-muted-foreground active:bg-accent/50",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Practice */}
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Practice
          </h2>
          <div className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border/70 bg-card">
            <label className="flex min-h-16 cursor-pointer items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-500 dark:text-sky-400">
                  <Vibrate className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">Haptics</span>
                  <span className="text-xs text-muted-foreground">
                    Tactile feedback on taps &amp; answers
                  </span>
                </div>
              </div>
              <Switch checked={haptics} onCheckedChange={setHaptics} aria-label="Haptics" />
            </label>

            <label className="flex min-h-16 cursor-pointer items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500 dark:text-emerald-400">
                  <Zap className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">Auto-advance</span>
                  <span className="text-xs text-muted-foreground">
                    Next question 700 ms after correct answer
                  </span>
                </div>
              </div>
              <Switch
                checked={autoAdvance}
                onCheckedChange={setAutoAdvance}
                aria-label="Auto-advance"
              />
            </label>
          </div>
        </section>

        {/* Daily Goal */}
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Daily Goal
          </h2>
          <div className="flex flex-col gap-3 rounded-2xl border border-border/70 bg-card p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-500 dark:text-amber-400">
                  <Target className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">Questions / day</span>
                  <span className="text-xs text-muted-foreground">Keeps your streak alive</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Decrease daily goal"
                  className="size-10 rounded-xl"
                  onClick={() => setDailyGoal(Math.max(1, dailyGoal - 5))}
                >
                  <Minus className="size-4" />
                </Button>
                <span className="min-w-10 text-center text-lg font-bold tabular-nums">
                  {dailyGoal}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Increase daily goal"
                  className="size-10 rounded-xl"
                  onClick={() => setDailyGoal(Math.min(500, dailyGoal + 5))}
                >
                  <Plus className="size-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {GOAL_PRESETS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setDailyGoal(g)}
                  className={cn(
                    "min-h-10 rounded-xl border text-xs font-semibold tabular-nums transition-all duration-150 active:scale-95",
                    dailyGoal === g
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-border/60 bg-background/50 text-muted-foreground",
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Data & Backup */}
        <section className="flex flex-col gap-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Data &amp; Backup
          </h2>
          <div className="divide-y divide-border/50 overflow-hidden rounded-2xl border border-border/70 bg-card">
            <button
              type="button"
              onClick={() => void handleExport()}
              className="flex min-h-14 w-full items-center justify-between px-4 py-3 text-left transition-colors active:bg-accent/50"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-500 dark:text-violet-400">
                  <Download className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">Export backup</span>
                  <span className="text-xs text-muted-foreground">
                    Save sessions &amp; streaks as JSON
                  </span>
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex min-h-14 w-full items-center justify-between px-4 py-3 text-left transition-colors active:bg-accent/50"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-foreground">
                  <Upload className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold">Import backup</span>
                  <span className="text-xs text-muted-foreground">Restore from a JSON file</span>
                </div>
              </div>
              <ChevronRight className="size-4 text-muted-foreground" />
            </button>

            <button
              type="button"
              onClick={() => setResetOpen(true)}
              className="flex min-h-14 w-full items-center justify-between px-4 py-3 text-left transition-colors active:bg-destructive/10"
            >
              <div className="flex items-center gap-3">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
                  <Trash2 className="size-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-semibold text-destructive">Reset all data</span>
                  <span className="text-xs text-muted-foreground">
                    Clear history and settings on this device
                  </span>
                </div>
              </div>
              <ChevronRight className="size-4 text-destructive/70" />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void handleImportFile(e)}
          />
        </section>

        <p className="text-center text-xs text-muted-foreground tabular-nums">
          {APP_NAME} v{APP_VERSION} · Offline only
        </p>
      </div>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent className="max-w-[360px]">
          <DialogHeader>
            <DialogTitle>Reset all data?</DialogTitle>
            <DialogDescription>
              This deletes all practice sessions, attempts, streaks, and custom settings on this
              device. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-12 flex-1"
              onClick={() => setResetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-h-12 flex-1"
              onClick={() => void handleResetAll()}
            >
              Reset
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
