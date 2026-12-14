import { create } from "zustand";
import { getPref, removePref, setPref } from "@/platform/preferences";

export type DayFlag = 0 | 1;
export type DayFlags = [DayFlag, DayFlag, DayFlag, DayFlag, DayFlag, DayFlag, DayFlag];

export type ReminderSettings = {
  version: number;
  daily: {
    on: boolean;
    mins: number;
    days: DayFlags;
    streak: boolean;
    smins: number;
    question: boolean;
  };
  progress: {
    on: boolean;
    pinned: boolean;
    reached: boolean;
    best: boolean;
    milestone: boolean;
    mastery: boolean;
  };
  week: {
    on: boolean;
    day: number;
    mins: number;
  };
  back: {
    on: boolean;
  };
  sugg: {
    on: boolean;
    level: boolean;
    trick: boolean;
    tmins: number;
  };
};

export type ReminderBooleanPath =
  | "daily.on"
  | "daily.streak"
  | "daily.question"
  | "progress.on"
  | "progress.pinned"
  | "progress.reached"
  | "progress.best"
  | "progress.milestone"
  | "progress.mastery"
  | "week.on"
  | "back.on"
  | "sugg.on"
  | "sugg.level"
  | "sugg.trick";

export type ReminderTimePath = "daily.mins" | "daily.smins" | "week.mins" | "sugg.tmins";

export const REMINDERS_STORAGE_KEY = "sumdash.reminders.v1";
export const REMINDERS_INTRO_KEY = "sumdash.remindersIntro.v1";
export const REMINDERS_POINTER_KEY = "sumdash.remindersPointer.v1";
export const REMINDERS_CHANGED_EVENT = "remindersChanged";
export const REMINDERS_VERSION = 1;

export const DEFAULT_REMINDERS: ReminderSettings = {
  version: REMINDERS_VERSION,
  daily: {
    on: false,
    mins: 19 * 60,
    days: [1, 1, 1, 1, 1, 1, 1],
    streak: true,
    smins: 20 * 60 + 30,
    question: false,
  },
  progress: {
    on: true,
    pinned: true,
    reached: true,
    best: true,
    milestone: true,
    mastery: true,
  },
  week: {
    on: false,
    day: 6,
    mins: 10 * 60,
  },
  back: {
    on: true,
  },
  sugg: {
    on: false,
    level: true,
    trick: false,
    tmins: 16 * 60,
  },
};

export function cloneDefaultReminders(): ReminderSettings {
  return {
    version: DEFAULT_REMINDERS.version,
    daily: {
      ...DEFAULT_REMINDERS.daily,
      days: [...DEFAULT_REMINDERS.daily.days] as DayFlags,
    },
    progress: { ...DEFAULT_REMINDERS.progress },
    week: { ...DEFAULT_REMINDERS.week },
    back: { ...DEFAULT_REMINDERS.back },
    sugg: { ...DEFAULT_REMINDERS.sugg },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pickBool(
  obj: Record<string, unknown> | undefined,
  key: string,
  fallback: boolean,
): boolean {
  const val = obj?.[key];
  return typeof val === "boolean" ? val : fallback;
}

function pickMins(obj: Record<string, unknown> | undefined, key: string, fallback: number): number {
  const val = obj?.[key];
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return ((Math.round(val) % 1440) + 1440) % 1440;
}

function pickDayIndex(
  obj: Record<string, unknown> | undefined,
  key: string,
  fallback: number,
): number {
  const val = obj?.[key];
  if (typeof val !== "number" || !Number.isInteger(val) || val < 0 || val > 6) return fallback;
  return val;
}

function pickDays(
  obj: Record<string, unknown> | undefined,
  key: string,
  fallback: DayFlags,
): DayFlags {
  const val = obj?.[key];
  if (!Array.isArray(val) || val.length !== 7) return [...fallback] as DayFlags;
  return val.map((item, idx) => (item === 1 ? 1 : item === 0 ? 0 : fallback[idx])) as DayFlags;
}

export function mergeReminderSettings(
  saved: unknown,
  defaults: ReminderSettings = DEFAULT_REMINDERS,
): ReminderSettings {
  if (!isRecord(saved)) return cloneDefaultReminders();

  const daily = isRecord(saved.daily) ? saved.daily : undefined;
  const progress = isRecord(saved.progress) ? saved.progress : undefined;
  const week = isRecord(saved.week) ? saved.week : undefined;
  const back = isRecord(saved.back) ? saved.back : undefined;
  const sugg = isRecord(saved.sugg) ? saved.sugg : undefined;

  return {
    version: defaults.version,
    daily: {
      on: pickBool(daily, "on", defaults.daily.on),
      mins: pickMins(daily, "mins", defaults.daily.mins),
      days: pickDays(daily, "days", defaults.daily.days),
      streak: pickBool(daily, "streak", defaults.daily.streak),
      smins: pickMins(daily, "smins", defaults.daily.smins),
      question: pickBool(daily, "question", defaults.daily.question),
    },
    progress: {
      on: pickBool(progress, "on", defaults.progress.on),
      pinned: pickBool(progress, "pinned", defaults.progress.pinned),
      reached: pickBool(progress, "reached", defaults.progress.reached),
      best: pickBool(progress, "best", defaults.progress.best),
      milestone: pickBool(progress, "milestone", defaults.progress.milestone),
      mastery: pickBool(progress, "mastery", defaults.progress.mastery),
    },
    week: {
      on: pickBool(week, "on", defaults.week.on),
      day: pickDayIndex(week, "day", defaults.week.day),
      mins: pickMins(week, "mins", defaults.week.mins),
    },
    back: {
      on: pickBool(back, "on", defaults.back.on),
    },
    sugg: {
      on: pickBool(sugg, "on", defaults.sugg.on),
      level: pickBool(sugg, "level", defaults.sugg.level),
      trick: pickBool(sugg, "trick", defaults.sugg.trick),
      tmins: pickMins(sugg, "tmins", defaults.sugg.tmins),
    },
  };
}

let emitTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleRemindersChangedEvent(settings: ReminderSettings): void {
  if (typeof window === "undefined") return;
  if (emitTimer !== null) {
    clearTimeout(emitTimer);
  }
  emitTimer = setTimeout(() => {
    emitTimer = null;
    window.dispatchEvent(new CustomEvent(REMINDERS_CHANGED_EVENT, { detail: settings }));
  }, 300);
}

async function persistSettings(settings: ReminderSettings): Promise<void> {
  await setPref(REMINDERS_STORAGE_KEY, JSON.stringify(settings));
  scheduleRemindersChangedEvent(settings);
}

export function extractSettingsSnapshot(state: ReminderSettings): ReminderSettings {
  return {
    version: state.version,
    daily: { ...state.daily, days: [...state.daily.days] as DayFlags },
    progress: { ...state.progress },
    week: { ...state.week },
    back: { ...state.back },
    sugg: { ...state.sugg },
  };
}

type ReminderStore = ReminderSettings & {
  hydrated: boolean;
  introDone: boolean;
  pointerVisible: boolean;
  hydrate: () => Promise<ReminderSettings>;
  toggleSwitch: (path: ReminderBooleanPath) => void;
  setSwitch: (path: ReminderBooleanPath, value: boolean) => void;
  stepTime: (path: ReminderTimePath, deltaMins: number) => void;
  setTime: (path: ReminderTimePath, mins: number) => void;
  toggleDailyDay: (dayIndex: number) => void;
  setWeekDay: (dayIndex: number) => void;
  markIntroDone: () => Promise<void>;
  setPointerVisible: (visible: boolean) => Promise<void>;
  resetReminders: () => Promise<void>;
};

let hydratePromise: Promise<ReminderSettings> | null = null;

export const useReminderStore = create<ReminderStore>((set, get) => ({
  hydrated: false,
  introDone: false,
  pointerVisible: false,
  ...cloneDefaultReminders(),

  hydrate: async () => {
    if (hydratePromise) return hydratePromise;
    hydratePromise = (async () => {
      const [raw, introRaw, pointerRaw] = await Promise.all([
        getPref(REMINDERS_STORAGE_KEY),
        getPref(REMINDERS_INTRO_KEY),
        getPref(REMINDERS_POINTER_KEY),
      ]);
      let parsed: unknown = null;
      if (raw) {
        try {
          parsed = JSON.parse(raw) as unknown;
        } catch {
          parsed = null;
        }
      }
      const merged = mergeReminderSettings(parsed);
      set({
        hydrated: true,
        introDone: introRaw === "true",
        pointerVisible: pointerRaw === "true",
        ...merged,
      });
      return merged;
    })().finally(() => {
      hydratePromise = null;
    });
    return hydratePromise;
  },

  toggleSwitch: (path) => {
    const [group, key] = path.split(".") as [keyof Omit<ReminderSettings, "version">, string];
    const currentGroup = get()[group] as Record<string, unknown>;
    const nextValue = !currentGroup[key];
    get().setSwitch(path, nextValue);
  },

  setSwitch: (path, value) => {
    const [group, key] = path.split(".") as [keyof Omit<ReminderSettings, "version">, string];
    set((state) => {
      const nextGroup = { ...state[group], [key]: value };
      const next = { ...state, [group]: nextGroup };
      void persistSettings(extractSettingsSnapshot(next));
      return { [group]: nextGroup } as Partial<ReminderStore>;
    });
  },

  stepTime: (path, deltaMins) => {
    const [group, key] = path.split(".") as [keyof Omit<ReminderSettings, "version">, string];
    const currentGroup = get()[group] as Record<string, unknown>;
    const current = Number(currentGroup[key] ?? 0);
    const nextMins = (((current + deltaMins) % 1440) + 1440) % 1440;
    get().setTime(path, nextMins);
  },

  setTime: (path, mins) => {
    const [group, key] = path.split(".") as [keyof Omit<ReminderSettings, "version">, string];
    const safe = ((Math.round(mins) % 1440) + 1440) % 1440;
    set((state) => {
      const nextGroup = { ...state[group], [key]: safe };
      const next = { ...state, [group]: nextGroup };
      void persistSettings(extractSettingsSnapshot(next));
      return { [group]: nextGroup } as Partial<ReminderStore>;
    });
  },

  toggleDailyDay: (dayIndex) => {
    if (dayIndex < 0 || dayIndex > 6) return;
    set((state) => {
      const days = [...state.daily.days] as DayFlags;
      days[dayIndex] = days[dayIndex] === 1 ? 0 : 1;
      const nextDaily = { ...state.daily, days };
      const next = { ...state, daily: nextDaily };
      void persistSettings(extractSettingsSnapshot(next));
      return { daily: nextDaily };
    });
  },

  setWeekDay: (dayIndex) => {
    if (dayIndex < 0 || dayIndex > 6) return;
    set((state) => {
      const nextWeek = { ...state.week, day: dayIndex };
      const next = { ...state, week: nextWeek };
      void persistSettings(extractSettingsSnapshot(next));
      return { week: nextWeek };
    });
  },

  markIntroDone: async () => {
    set({ introDone: true });
    await setPref(REMINDERS_INTRO_KEY, "true");
  },

  setPointerVisible: async (visible) => {
    set({ pointerVisible: visible });
    if (visible) {
      await setPref(REMINDERS_POINTER_KEY, "true");
    } else {
      await removePref(REMINDERS_POINTER_KEY);
    }
  },

  resetReminders: async () => {
    const defaults = cloneDefaultReminders();
    set({ hydrated: true, introDone: false, pointerVisible: false, ...defaults });
    await Promise.all([
      removePref(REMINDERS_STORAGE_KEY),
      removePref(REMINDERS_INTRO_KEY),
      removePref(REMINDERS_POINTER_KEY),
    ]);
    scheduleRemindersChangedEvent(defaults);
  },
}));

export function useReminderSettings(): ReminderStore {
  return useReminderStore();
}

export async function getReminderSettings(): Promise<ReminderSettings> {
  const state = useReminderStore.getState();
  if (state.hydrated) {
    return extractSettingsSnapshot(state);
  }
  return state.hydrate();
}
