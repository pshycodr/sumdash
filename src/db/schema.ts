import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { CategoryId } from "@/engine";

export type SessionMode = "fixed" | "endless";
export type SessionStatus = "active" | "completed" | "abandoned";
export type AttemptResult = "correct" | "wrong" | "skipped" | "timeout";

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    startedAt: integer("started_at").notNull(),
    endedAt: integer("ended_at"),
    category: text("category").$type<CategoryId>().notNull(),
    levels: text("levels", { mode: "json" }).$type<number[]>().notNull(),
    mode: text("mode").$type<SessionMode>().notNull(),
    targetCount: integer("target_count"),
    timeLimitMs: integer("time_limit_ms"),
    status: text("status").$type<SessionStatus>().notNull(),
  },
  (table) => [
    index("sessions_status_started_idx").on(table.status, table.startedAt),
    index("sessions_started_idx").on(table.startedAt),
    index("sessions_category_idx").on(table.category),
  ],
);

export const attempts = sqliteTable(
  "attempts",
  {
    id: text("id").primaryKey(),
    sessionId: text("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    problemId: text("problem_id").notNull(),
    problemType: text("problem_type").notNull(),
    prompt: text("prompt").notNull(),
    expectedDisplay: text("expected_display").notNull(),
    userInput: text("user_input").notNull(),
    result: text("result").$type<AttemptResult>().notNull(),
    timeMs: integer("time_ms").notNull(),
    answeredAt: integer("answered_at").notNull(),
    localDate: text("local_date").notNull(),
  },
  (table) => [
    index("attempts_session_answered_idx").on(table.sessionId, table.answeredAt),
    index("attempts_local_date_idx").on(table.localDate),
    index("attempts_answered_at_idx").on(table.answeredAt),
    index("attempts_problem_id_idx").on(table.problemId),
    index("attempts_result_idx").on(table.result),
  ],
);

export type SessionRecord = typeof sessions.$inferSelect;
export type NewSessionRecord = typeof sessions.$inferInsert;
export type AttemptRecord = typeof attempts.$inferSelect;
export type NewAttemptRecord = typeof attempts.$inferInsert;
