import { AppShell } from "@/components/AppShell";
import { APP_NAME } from "@/constants/app";

export function HomePage() {
  return (
    <AppShell>
      <h1 className="text-xl font-semibold tracking-tight">{APP_NAME}</h1>
    </AppShell>
  );
}
