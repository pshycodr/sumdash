import { createFileRoute } from "@tanstack/react-router";
import { GoalsPraisePage } from "@/pages/reminders/GoalsPraisePage";
import type { RemindersSearch } from "./index";

export const Route = createFileRoute("/reminders/progress")({
  validateSearch: (search: Record<string, unknown>): RemindersSearch => ({
    setup: search.setup === true || search.setup === "true" || search.setup === 1 || undefined,
  }),
  component: GoalsPraisePage,
});
