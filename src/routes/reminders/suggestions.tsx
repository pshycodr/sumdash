import { createFileRoute } from "@tanstack/react-router";
import { SuggestionsPage } from "@/pages/reminders/SuggestionsPage";
import type { RemindersSearch } from "./index";

export const Route = createFileRoute("/reminders/suggestions")({
  validateSearch: (search: Record<string, unknown>): RemindersSearch => ({
    setup: search.setup === true || search.setup === "true" || search.setup === 1 || undefined,
  }),
  component: SuggestionsPage,
});
