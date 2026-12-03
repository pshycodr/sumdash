import { createFileRoute } from "@tanstack/react-router";
import { SetupPage } from "@/pages/SetupPage";

export const Route = createFileRoute("/setup/$categoryId")({
  component: SetupPage,
});
