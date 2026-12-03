import { useCallback, useEffect } from "react";
import { HashRouter, Route, Routes, useLocation, useNavigate } from "react-router";
import { PageTransition } from "@/components/PageTransition";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { Toaster } from "@/components/ui/sonner";
import { HomePage } from "@/pages/HomePage";
import { PlayPage } from "@/pages/PlayPage";
import { ReportPage } from "@/pages/ReportPage";
import { SettingsPage } from "@/pages/SettingsPage";
import { SetupPage } from "@/pages/SetupPage";
import { StatsPage } from "@/pages/StatsPage";
import { useAndroidBack } from "@/platform/backHandler";
import { useSettingsStore } from "@/stores/settings";

export function AppRoutes() {
  const location = useLocation();
  const navigate = useNavigate();

  useAndroidBack(
    useCallback(() => {
      if (
        location.pathname === "/stats" ||
        location.pathname === "/settings" ||
        location.pathname.startsWith("/report/")
      ) {
        if (location.pathname.startsWith("/report/")) {
          setNextTransitionDirection("back");
        }
        navigate("/");
        return true;
      }
      return false;
    }, [location.pathname, navigate]),
  );

  return (
    <PageTransition>
      {(routeLocation) => (
        <Routes location={routeLocation}>
          <Route path="/" element={<HomePage />} />
          <Route path="/setup/:categoryId" element={<SetupPage />} />
          <Route path="/play/:sessionId" element={<PlayPage />} />
          <Route path="/report/:sessionId" element={<ReportPage />} />
          <Route path="/stats" element={<StatsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      )}
    </PageTransition>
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
