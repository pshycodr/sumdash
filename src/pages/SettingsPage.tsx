import { CaretRight, DownloadSimple, Minus, Plus, UploadSimple } from "@phosphor-icons/react";
import { useNavigate } from "@tanstack/react-router";
import { type ChangeEvent, useEffect, useRef } from "react";
import { toast } from "sonner";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { Choice } from "@/components/squared/Choice";
import { HoldButton } from "@/components/squared/HoldButton";
import { SqShell } from "@/components/squared/SqShell";
import { SqSwitch } from "@/components/squared/SqSwitch";
import { APP_NAME, APP_VERSION } from "@/constants/app";
import {
  exportDatabaseBackup,
  getLocalDateString,
  importDatabaseBackup,
  resetDatabase,
} from "@/db";
import { useReminderPermission } from "@/pages/reminders/useReminderPermission";
import { exportJsonBackup } from "@/platform/backup";
import { useReminderSettings } from "@/stores/reminders";
import { useSettingsStore } from "@/stores/settings";

const GOAL_PRESETS = [10, 20, 30, 50] as const;

export function SettingsPage() {
  const navigate = useNavigate();
  const theme = useSettingsStore((s) => s.theme);
  const haptics = useSettingsStore((s) => s.haptics);
  const autoAdvance = useSettingsStore((s) => s.autoAdvance);
  const instantCheck = useSettingsStore((s) => s.instantCheck);
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);

  const setTheme = useSettingsStore((s) => s.setTheme);
  const setHaptics = useSettingsStore((s) => s.setHaptics);
  const setAutoAdvance = useSettingsStore((s) => s.setAutoAdvance);
  const setInstantCheck = useSettingsStore((s) => s.setInstantCheck);
  const setDailyGoal = useSettingsStore((s) => s.setDailyGoal);
  const resetSettings = useSettingsStore((s) => s.resetSettings);

  const { setPointerVisible } = useReminderSettings();
  const { permission } = useReminderPermission();

  useEffect(() => {
    void setPointerVisible(false);
  }, [setPointerVisible]);

  const reminderStatus =
    permission === "granted"
      ? "On"
      : permission === "not_asked"
        ? "Not turned on yet"
        : "Off in Android settings";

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

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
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
    toast.success("All data cleared");
  };

  return (
    <SqShell>
      <div className="scroll">
        <h1 className="h1">Settings</h1>

        <h2 className="h2">Paper</h2>
        <div className="panel">
          <Choice
            name="theme"
            items={["light", "dark", "system"] as const}
            value={theme}
            onPick={setTheme}
            label={(v) => (v === "light" ? "White" : v === "dark" ? "Night" : "System")}
          />
        </div>

        <h2 className="h2">Practice</h2>
        <div className="panel">
          <SqSwitch
            name="haptics"
            on={haptics}
            label="Haptics"
            hint="Subtle vibration on key taps and answers"
            onClick={() => setHaptics(!haptics)}
          />
          <SqSwitch
            name="autoAdvance"
            on={autoAdvance}
            label="Auto-advance"
            hint="Move to the next question right after a correct answer"
            onClick={() => setAutoAdvance(!autoAdvance)}
          />
          <SqSwitch
            name="instantCheck"
            on={instantCheck}
            label="Instant check"
            hint="Check single-number answers automatically as you type"
            onClick={() => setInstantCheck(!instantCheck)}
          />

          <div className="goalset">
            <span>
              <strong>Daily goal</strong>
              <small>1–500 sums per day</small>
            </span>
            <button
              type="button"
              className="square"
              aria-label="Decrease daily goal"
              onClick={() => setDailyGoal(dailyGoal - 5)}
            >
              <Minus size={18} weight="bold" />
            </button>
            <output>{dailyGoal}</output>
            <button
              type="button"
              className="square"
              aria-label="Increase daily goal"
              onClick={() => setDailyGoal(dailyGoal + 5)}
            >
              <Plus size={18} weight="bold" />
            </button>
          </div>

          <Choice
            name="goal-preset"
            items={GOAL_PRESETS}
            value={dailyGoal}
            onPick={setDailyGoal}
            label={(v) => <b className="hand">{v}</b>}
          />
        </div>

        <h2 className="h2">Reminders</h2>
        <div className="panel">
          <button
            type="button"
            className="row"
            onClick={() => {
              setNextTransitionDirection("forward");
              void navigate({ to: "/reminders" });
            }}
          >
            <span>
              <strong>Reminders</strong>
              <small>{reminderStatus}</small>
            </span>
            <CaretRight size={20} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <h2 className="h2">Backup</h2>
        <div className="panel">
          <button type="button" className="row" onClick={() => void handleExport()}>
            <span>
              <strong>Export backup</strong>
              <small>Save all sessions and attempts as JSON</small>
            </span>
            <DownloadSimple size={20} weight="bold" />
          </button>
          <button type="button" className="row" onClick={() => fileInputRef.current?.click()}>
            <span>
              <strong>Import backup</strong>
              <small>Restore from a saved JSON file</small>
            </span>
            <UploadSimple size={20} weight="bold" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label="Import backup file"
            onChange={(e) => void handleImportFile(e)}
          />
        </div>

        <HoldButton onDone={() => void handleResetAll()}>Hold to erase all data</HoldButton>

        <p className="foot">
          {APP_NAME} {APP_VERSION}. Works offline.
        </p>
      </div>
    </SqShell>
  );
}
