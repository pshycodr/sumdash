import type { AttemptRecord, SessionRecord } from "@/db";
import type { SessionConfig } from "./settings";

export type ReviewSessionMeta = {
  parentSessionId: string;
  reviewSessionIds: string[];
  originalConfig: SessionConfig;
};

export type MergedAttempt = AttemptRecord & {
  correctedOnRetry?: boolean;
  initialUserInput?: string;
};

const CONFIGS_KEY = "sumdash.sessionConfigs";
const REVIEW_META_KEY = "sumdash.reviewMeta";
const MAX_STORED = 50;

const configMap = new Map<string, SessionConfig>();
const reviewMetaMap = new Map<string, ReviewSessionMeta>();

function readStorageMap<T>(key: string): Record<string, T> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, T>;
  } catch {
    return {};
  }
}

function writeStorageMap<T>(key: string, map: Map<string, T>): void {
  if (typeof localStorage === "undefined") return;
  try {
    const entries = Array.from(map.entries()).slice(-MAX_STORED);
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // Ignore storage quota or restricted environment errors
  }
}

export function configFromSession(session: SessionRecord): SessionConfig {
  const maxLevel = Math.max(...session.levels, 1);
  return {
    category: session.category,
    level: maxLevel,
    levelMode: session.levels.length > 1 ? "upTo" : "single",
    mode: session.mode,
    targetCount: session.targetCount ?? 25,
    timeLimitMs: session.timeLimitMs,
  };
}

export function saveSessionConfig(sessionId: string, config: SessionConfig): void {
  configMap.set(sessionId, config);
  const stored = readStorageMap<SessionConfig>(CONFIGS_KEY);
  for (const [k, v] of Object.entries(stored)) {
    if (!configMap.has(k)) configMap.set(k, v);
  }
  configMap.set(sessionId, config);
  writeStorageMap(CONFIGS_KEY, configMap);
}

export function getSessionConfig(sessionId: string): SessionConfig | null {
  const mem = configMap.get(sessionId);
  if (mem) return mem;
  const stored = readStorageMap<SessionConfig>(CONFIGS_KEY);
  const found = stored[sessionId] ?? null;
  if (found) configMap.set(sessionId, found);
  return found;
}

export function saveReviewMeta(reviewSessionId: string, meta: ReviewSessionMeta): void {
  reviewMetaMap.set(reviewSessionId, meta);
  const stored = readStorageMap<ReviewSessionMeta>(REVIEW_META_KEY);
  for (const [k, v] of Object.entries(stored)) {
    if (!reviewMetaMap.has(k)) reviewMetaMap.set(k, v);
  }
  reviewMetaMap.set(reviewSessionId, meta);
  writeStorageMap(REVIEW_META_KEY, reviewMetaMap);
}

export function getReviewMeta(sessionId: string): ReviewSessionMeta | null {
  const mem = reviewMetaMap.get(sessionId);
  if (mem) return mem;
  const stored = readStorageMap<ReviewSessionMeta>(REVIEW_META_KEY);
  const found = stored[sessionId] ?? null;
  if (found) reviewMetaMap.set(sessionId, found);
  return found;
}

export function mergeReviewAttempts(
  originalAttempts: AttemptRecord[],
  reviewAttemptLists: AttemptRecord[][],
): MergedAttempt[] {
  const latestByProblemId = new Map<string, AttemptRecord>();
  for (const list of reviewAttemptLists) {
    for (const attempt of list) {
      latestByProblemId.set(attempt.problemId, attempt);
    }
  }

  return originalAttempts.map((orig) => {
    if (orig.result === "correct") return orig;
    const retried = latestByProblemId.get(orig.problemId);
    if (!retried) return orig;
    if (retried.result === "correct") {
      return {
        ...orig,
        result: "correct",
        timeMs: retried.timeMs,
        correctedOnRetry: true,
        initialUserInput: orig.userInput,
      };
    }
    return {
      ...orig,
      result: retried.result,
      userInput: retried.userInput,
      timeMs: retried.timeMs,
    };
  });
}
