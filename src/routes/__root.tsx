import { createRootRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";
import { PageTransition } from "@/components/PageTransition";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { Toaster } from "@/components/ui/sonner";
import { initDatabase } from "@/db";
import { useAndroidBack } from "@/platform/backHandler";
import { useSettingsStore } from "@/stores/settings";

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  const hydrate = useSettingsStore((s) => s.hydrate);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    void hydrate();
    void initDatabase();
  }, [hydrate]);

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
        void navigate({ to: "/" });
        return true;
      }
      return false;
    }, [location.pathname, navigate]),
  );

  return (
    <>
      <PageTransition>
        <Outlet />
      </PageTransition>
      <Toaster position="top-center" />
    </>
  );
}
