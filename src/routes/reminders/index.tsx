import { createFileRoute } from "@tanstack/react-router";
import { RemindersListPage } from "@/pages/reminders/RemindersListPage";

export type RemindersSearch = {
  setup?: boolean;
};

export const Route = createFileRoute("/reminders/")({
  validateSearch: (search: Record<string, unknown>): RemindersSearch => ({
    setup: search.setup === true || search.setup === "true" || search.setup === 1 || undefined,
  }),
  component: RemindersListPage,
});
