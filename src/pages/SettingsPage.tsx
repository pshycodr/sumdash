import { Download, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { APP_NAME, APP_VERSION } from "@/constants/app";
import {
  exportDatabaseBackup,
  getLocalDateString,
  importDatabaseBackup,
  resetDatabase,
} from "@/db";
import { exportJsonBackup } from "@/platform/backup";
import { type ThemeMode, useSettingsStore } from "@/stores/settings";

const GOAL_PRESETS = [10, 20, 30, 50] as const;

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
      <div className="flex flex-col gap-4 pb-4">
        <header className="pt-1">
          <h1 className="text-xl font-bold tracking-tight">Settings</h1>
          <p className="text-xs text-muted-foreground">
            Preferences, daily goal, and local backups
          </p>
        </header>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Appearance</CardTitle>
          </CardHeader>
          <CardContent>
            <ToggleGroup
              type="single"
              value={theme}
              onValueChange={(v) => {
                if (v === "dark" || v === "light" || v === "system") {
                  setTheme(v as ThemeMode);
                }
              }}
              className="grid w-full grid-cols-3"
            >
              <ToggleGroupItem value="dark" className="min-h-12">
                Dark
              </ToggleGroupItem>
              <ToggleGroupItem value="light" className="min-h-12">
                Light
              </ToggleGroupItem>
              <ToggleGroupItem value="system" className="min-h-12">
                System
              </ToggleGroupItem>
            </ToggleGroup>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Practice</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Haptics</p>
                <p className="text-xs text-muted-foreground">Vibrate on key taps and answers</p>
              </div>
              <Button
                type="button"
                variant={haptics ? "default" : "outline"}
                className="min-h-12 min-w-20"
                onClick={() => setHaptics(!haptics)}
              >
                {haptics ? "On" : "Off"}
              </Button>
            </div>

            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">Auto-advance</p>
                <p className="text-xs text-muted-foreground">
                  Move on after 700 ms on correct answer
                </p>
              </div>
              <Button
                type="button"
                variant={autoAdvance ? "default" : "outline"}
                className="min-h-12 min-w-20"
                onClick={() => setAutoAdvance(!autoAdvance)}
              >
                {autoAdvance ? "On" : "Off"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Daily Goal</CardTitle>
            <CardDescription className="text-xs">
              Answered questions per day to keep your streak
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <div className="grid grid-cols-4 gap-2">
              {GOAL_PRESETS.map((g) => (
                <Button
                  key={g}
                  type="button"
                  variant={dailyGoal === g ? "default" : "outline"}
                  className="min-h-12 tabular-nums"
                  onClick={() => setDailyGoal(g)}
                >
                  {g}
                </Button>
              ))}
            </div>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={500}
              value={dailyGoal}
              aria-label="Custom daily goal"
              onChange={(e) => {
                const v = Number.parseInt(e.target.value, 10);
                if (Number.isFinite(v) && v > 0) setDailyGoal(v);
              }}
              className="min-h-12 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Backup &amp; Data</CardTitle>
            <CardDescription className="text-xs">
              No cloud sync. Export a JSON backup before reinstalling.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-12 justify-start"
              onClick={() => void handleExport()}
            >
              <Download className="size-4" data-icon="inline-start" />
              Export backup (JSON)
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-12 justify-start"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-4" data-icon="inline-start" />
              Import backup
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => void handleImportFile(e)}
            />
            <Button
              type="button"
              variant="destructive"
              className="min-h-12 justify-start"
              onClick={() => setResetOpen(true)}
            >
              <Trash2 className="size-4" data-icon="inline-start" />
              Reset all data
            </Button>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground tabular-nums">
          {APP_NAME} v{APP_VERSION}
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
