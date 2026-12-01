import { create } from "zustand";
import type { CategoryId } from "@/engine";
import { getPref, setPref } from "@/platform/preferences";
import { syncStatusBar } from "@/platform/statusBar";

export type ThemeMode = "dark" | "light" | "system";

export type SessionConfig = {
  category: CategoryId;
  level: number;
  levelMode: "single" | "upTo";
  mode: "fixed" | "endless";
  targetCount: number;
  timeLimitMs: number | null;
  tables?: number[];
};

export type SettingsState = {
  hydrated: boolean;
  theme: ThemeMode;
  haptics: boolean;
  autoAdvance: boolean;
  instantCheck: boolean;
  dailyGoal: number;
  onboardingDone: boolean;
  lastConfig: SessionConfig | null;
  levelByCategory: Partial<Record<CategoryId, number>>;
  selectedTables: number[];
  hydrate: () => Promise<void>;
  setTheme: (theme: ThemeMode) => void;
  setHaptics: (enabled: boolean) => void;
  setAutoAdvance: (enabled: boolean) => void;
  setInstantCheck: (enabled: boolean) => void;
  setDailyGoal: (goal: number) => void;
  setOnboardingDone: (done: boolean) => void;
  setLastConfig: (config: SessionConfig | null) => void;
  setCategoryLevel: (category: CategoryId, level: number) => void;
  setSelectedTables: (tables: number[]) => void;
  resetSettings: () => Promise<void>;
};

const PREF_KEYS = {
  theme: "sumdash.theme",
  haptics: "sumdash.haptics",
  autoAdvance: "sumdash.autoAdvance",
  instantCheck: "sumdash.instantCheck",
  dailyGoal: "sumdash.dailyGoal",
  onboardingDone: "sumdash.onboardingDone",
  lastConfig: "sumdash.lastConfig",
  levelByCategory: "sumdash.levelByCategory",
  selectedTables: "sumdash.selectedTables",
} as const;

export function applyTheme(theme: ThemeMode): void {
  if (typeof document === "undefined") return;
  const prefersDark =
    typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const isDark = theme === "dark" || (theme === "system" && prefersDark);

  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  void syncStatusBar(isDark);
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hydrated: false,
  theme: "dark",
  haptics: true,
  autoAdvance: false,
  instantCheck: false,
  dailyGoal: 20,
  onboardingDone: false,
  lastConfig: null,
  levelByCategory: {},
  selectedTables: [],

  hydrate: async () => {
    const [
      themeRaw,
      hapticsRaw,
      autoAdvRaw,
      instantRaw,
      goalRaw,
      onboardRaw,
      lastRaw,
      levelsRaw,
      tablesRaw,
    ] = await Promise.all([
      getPref(PREF_KEYS.theme),
      getPref(PREF_KEYS.haptics),
      getPref(PREF_KEYS.autoAdvance),
      getPref(PREF_KEYS.instantCheck),
      getPref(PREF_KEYS.dailyGoal),
      getPref(PREF_KEYS.onboardingDone),
      getPref(PREF_KEYS.lastConfig),
      getPref(PREF_KEYS.levelByCategory),
      getPref(PREF_KEYS.selectedTables),
    ]);

    const theme: ThemeMode =
      themeRaw === "light" || themeRaw === "system" || themeRaw === "dark" ? themeRaw : "dark";
    const haptics = hapticsRaw === null ? true : hapticsRaw === "true";
    const autoAdvance = autoAdvRaw === "true";
    const instantCheck = instantRaw === "true";
    const parsedGoal = goalRaw ? Number.parseInt(goalRaw, 10) : 20;
    const dailyGoal = Number.isFinite(parsedGoal) && parsedGoal > 0 ? parsedGoal : 20;
    const onboardingDone = onboardRaw === "true";

    let lastConfig: SessionConfig | null = null;
    if (lastRaw) {
      try {
        lastConfig = JSON.parse(lastRaw) as SessionConfig;
      } catch {
        lastConfig = null;
      }
    }

    let levelByCategory: Partial<Record<CategoryId, number>> = {};
    if (levelsRaw) {
      try {
        levelByCategory = JSON.parse(levelsRaw) as Partial<Record<CategoryId, number>>;
      } catch {
        levelByCategory = {};
      }
    }

    let selectedTables: number[] = [];
    if (tablesRaw) {
      try {
        const parsed = JSON.parse(tablesRaw) as unknown;
        if (Array.isArray(parsed)) {
          selectedTables = parsed.filter((n): n is number => typeof n === "number");
        }
      } catch {
        selectedTables = [];
      }
    }

    applyTheme(theme);
    set({
      hydrated: true,
      theme,
      haptics,
      autoAdvance,
      instantCheck,
      dailyGoal,
      onboardingDone,
      lastConfig,
      levelByCategory,
      selectedTables,
    });
  },

  setTheme: (theme) => {
    applyTheme(theme);
    set({ theme });
    void setPref(PREF_KEYS.theme, theme);
  },

  setHaptics: (haptics) => {
    set({ haptics });
    void setPref(PREF_KEYS.haptics, String(haptics));
  },

  setAutoAdvance: (autoAdvance) => {
    set({ autoAdvance });
    void setPref(PREF_KEYS.autoAdvance, String(autoAdvance));
  },

  setInstantCheck: (instantCheck) => {
    set({ instantCheck });
    void setPref(PREF_KEYS.instantCheck, String(instantCheck));
  },

  setDailyGoal: (dailyGoal) => {
    const safe = Math.max(1, Math.min(500, Math.round(dailyGoal)));
    set({ dailyGoal: safe });
    void setPref(PREF_KEYS.dailyGoal, String(safe));
  },

  setOnboardingDone: (onboardingDone) => {
    set({ onboardingDone });
    void setPref(PREF_KEYS.onboardingDone, String(onboardingDone));
  },

  setLastConfig: (lastConfig) => {
    set({ lastConfig });
    if (lastConfig) {
      void setPref(PREF_KEYS.lastConfig, JSON.stringify(lastConfig));
    }
  },

  setCategoryLevel: (category, level) => {
    const next = { ...get().levelByCategory, [category]: level };
    set({ levelByCategory: next });
    void setPref(PREF_KEYS.levelByCategory, JSON.stringify(next));
  },

  setSelectedTables: (selectedTables) => {
    set({ selectedTables });
    void setPref(PREF_KEYS.selectedTables, JSON.stringify(selectedTables));
  },

  resetSettings: async () => {
    applyTheme("dark");
    set({
      theme: "dark",
      haptics: true,
      autoAdvance: false,
      instantCheck: false,
      dailyGoal: 20,
      lastConfig: null,
      levelByCategory: {},
      selectedTables: [],
    });
    await Promise.all([
      setPref(PREF_KEYS.theme, "dark"),
      setPref(PREF_KEYS.haptics, "true"),
      setPref(PREF_KEYS.autoAdvance, "false"),
      setPref(PREF_KEYS.instantCheck, "false"),
      setPref(PREF_KEYS.dailyGoal, "20"),
      setPref(PREF_KEYS.lastConfig, ""),
      setPref(PREF_KEYS.levelByCategory, "{}"),
      setPref(PREF_KEYS.selectedTables, "[]"),
    ]);
  },
}));
