import { create } from "zustand";
import { createSession, getProblemAccuracyMap, type SessionRecord } from "@/db";
import {
  buildBankForLevels,
  frac,
  generateProblem,
  mulberry32,
  type Problem,
  reshuffleByAccuracy,
} from "@/engine";
import {
  configFromSession,
  getReviewMeta,
  getSessionConfig,
  saveReviewMeta,
  saveSessionConfig,
} from "./reviewMeta";
import type { SessionConfig } from "./settings";

type ActiveSessionState = {
  session: SessionRecord | null;
  problems: Problem[];
  bank: Problem[];
  accuracyMap: Map<string, number>;
  startNewSession: (config: SessionConfig) => Promise<string>;
  startReviewSession: (baseSession: SessionRecord, problemIds: string[]) => Promise<string>;
  startWeakDrill: (problemIds: string[]) => Promise<string>;
  pullNextEndlessProblem: () => Problem | null;
  clearSession: () => void;
};

function hydrateProblemsFromIds(problemIds: string[]): Problem[] {
  const result: Problem[] = [];
  for (const pid of problemIds) {
    const [cat, lvlStr, genId, seedStr] = pid.split(":");
    const level = Number(lvlStr);
    const seed = Number(seedStr);
    if (!cat || !Number.isFinite(level)) continue;
    if (cat === "tables" && genId?.startsWith("tables-")) {
      const [aStr, bStr] = genId.replace("tables-", "").split("x");
      const a = Number(aStr);
      const b = Number(bStr);
      if (Number.isFinite(a) && Number.isFinite(b)) {
        // Reconstruct exact tables problem
        const p = generateProblem("tables", level, 0);
        // Find matching pair by regenerating or constructing directly
        result.push({
          ...p,
          id: pid,
          prompt: `${a} × ${b}`,
          answer: { kind: "number", value: frac(a * b) },
        });
        continue;
      }
    }
    if (Number.isFinite(seed) && seed > 0) {
      result.push(generateProblem(cat as SessionConfig["category"], level, seed));
    }
  }
  return result;
}

export const useActiveSessionStore = create<ActiveSessionState>((set, get) => ({
  session: null,
  problems: [],
  bank: [],
  accuracyMap: new Map(),

  startNewSession: async (config) => {
    const levels =
      config.levelMode === "single"
        ? [config.level]
        : Array.from({ length: config.level }, (_, i) => i + 1);

    const sessionId = crypto.randomUUID();
    const accuracyMap = await getProblemAccuracyMap();
    const rawBankFull = buildBankForLevels(config.category, levels);
    let rawBank = rawBankFull;
    if (config.category === "tables" && config.tables && config.tables.length > 0) {
      const allowed = new Set(config.tables);
      const filtered = rawBankFull.filter((p) => {
        const genPart = p.id.split(":")[2] ?? "";
        const firstFactor = Number(genPart.replace("tables-", "").split("x")[0]);
        return allowed.has(firstFactor);
      });
      if (filtered.length > 0) rawBank = filtered;
    }
    const rng = mulberry32(Date.now() & 0xffffffff);
    const ordered = reshuffleByAccuracy(rawBank, accuracyMap, rng);

    const targetCount = config.mode === "fixed" ? config.targetCount : null;
    let initialProblems: Problem[] = [];
    if (targetCount !== null) {
      while (initialProblems.length < targetCount) {
        const batch =
          initialProblems.length === 0 ? ordered : reshuffleByAccuracy(rawBank, accuracyMap, rng);
        initialProblems.push(...batch);
      }
      initialProblems = initialProblems.slice(0, targetCount);
    } else {
      initialProblems = ordered.slice(0, 1);
    }

    const session = await createSession({
      id: sessionId,
      startedAt: Date.now(),
      category: config.category,
      levels,
      mode: config.mode,
      targetCount,
      timeLimitMs: config.timeLimitMs,
    });
    saveSessionConfig(sessionId, config);

    set({
      session,
      problems: initialProblems,
      bank: ordered,
      accuracyMap,
    });

    return sessionId;
  },

  startReviewSession: async (baseSession, problemIds) => {
    const problems = hydrateProblemsFromIds(problemIds);
    const sessionId = crypto.randomUUID();
    const baseReviewMeta = getReviewMeta(baseSession.id);
    const originalConfig =
      baseReviewMeta?.originalConfig ??
      getSessionConfig(baseSession.id) ??
      configFromSession(baseSession);
    const parentSessionId = baseReviewMeta?.parentSessionId ?? baseSession.id;
    const reviewSessionIds = [...(baseReviewMeta?.reviewSessionIds ?? []), sessionId];

    const session = await createSession({
      id: sessionId,
      startedAt: Date.now(),
      category: baseSession.category,
      levels: baseSession.levels,
      mode: "fixed",
      targetCount: problems.length,
      timeLimitMs: baseSession.timeLimitMs,
    });
    saveReviewMeta(sessionId, {
      parentSessionId,
      reviewSessionIds,
      originalConfig,
    });
    set({
      session,
      problems,
      bank: problems,
      accuracyMap: new Map(),
    });
    return sessionId;
  },

  startWeakDrill: async (problemIds) => {
    const base = hydrateProblemsFromIds(problemIds);
    const repeated: Problem[] = [];
    for (let rep = 0; rep < 3; rep++) {
      for (const p of base) {
        repeated.push(p);
      }
    }
    const rng = mulberry32(Date.now() & 0xffffffff);
    for (let i = repeated.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      const tmp = repeated[i]!;
      repeated[i] = repeated[j]!;
      repeated[j] = tmp;
    }
    const levels = Array.from(new Set(base.map((p) => p.level))).sort((a, b) => a - b);
    const sessionId = crypto.randomUUID();
    const session = await createSession({
      id: sessionId,
      startedAt: Date.now(),
      category: "tables",
      levels: levels.length > 0 ? levels : [1],
      mode: "fixed",
      targetCount: repeated.length,
      timeLimitMs: null,
    });
    set({
      session,
      problems: repeated,
      bank: base,
      accuracyMap: new Map(),
    });
    return sessionId;
  },

  pullNextEndlessProblem: () => {
    const { bank, problems, accuracyMap } = get();
    if (bank.length === 0) return null;
    const idx = problems.length % bank.length;
    let pool = bank;
    if (idx === 0 && problems.length > 0) {
      const rng = mulberry32(Date.now() & 0xffffffff);
      pool = reshuffleByAccuracy(bank, accuracyMap, rng);
      set({ bank: pool });
    }
    const next = pool[idx]!;
    set({ problems: [...problems, next] });
    return next;
  },

  clearSession: () => {
    set({ session: null, problems: [], bank: [] });
  },
}));
