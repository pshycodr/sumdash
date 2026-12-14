import { createFileRoute } from "@tanstack/react-router";
import { WeeklySummaryPage } from "@/pages/reminders/WeeklySummaryPage";
import type { RemindersSearch } from "./index";

export const Route = createFileRoute("/reminders/week")({
  validateSearch: (search: Record<string, unknown>): RemindersSearch => ({
    setup: search.setup === true || search.setup === "true" || search.setup === 1 || undefined,
  }),
  component: WeeklySummaryPage,
});
