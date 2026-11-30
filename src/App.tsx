import { useEffect } from "react";
import { HashRouter, Route, Routes } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { HomePage } from "@/pages/HomePage";
import { PlayPage } from "@/pages/PlayPage";
import { ReportPage } from "@/pages/ReportPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { SetupPage } from "@/pages/SetupPage";
import { StatsPage } from "@/pages/StatsPage";
import { useSettingsStore } from "@/stores/settings";

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/setup/:categoryId" element={<SetupPage />} />
      <Route path="/play/:sessionId" element={<PlayPage />} />
      <Route path="/report/:sessionId" element={<ReportPage />} />
      <Route path="/stats" element={<StatsPage />} />
      <Route path="/settings" element={<SettingsPage />} />
    </Routes>
  );
}

export default function App() {
  const hydrate = useSettingsStore((s) => s.hydrate);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  return (
    <HashRouter>
      <AppRoutes />
      <Toaster position="top-center" />
    </HashRouter>
  );
}
