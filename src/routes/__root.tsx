import { createRootRoute, Outlet, useLocation, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect } from "react";
import { PageTransition } from "@/components/PageTransition";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import { Toaster } from "@/components/ui/sonner";
import { initDatabase } from "@/db";
import { initNotificationScheduler } from "@/notifications/scheduler";
import { useAndroidBack } from "@/platform/backHandler";
import { useReminderStore } from "@/stores/reminders";
import { useSettingsStore } from "@/stores/settings";

export const Route = createRootRoute({
  component: RootLayout,
});

function RootLayout() {
  const hydrate = useSettingsStore((s) => s.hydrate);
  const hydrateReminders = useReminderStore((s) => s.hydrate);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    void hydrate();
    void hydrateReminders();
    void initDatabase();
    return initNotificationScheduler((route) => {
      void navigate({ to: route });
    });
  }, [hydrate, hydrateReminders, navigate]);

  useAndroidBack(
    useCallback(() => {
      if (
        location.pathname === "/reminders/daily" ||
        location.pathname === "/reminders/progress" ||
        location.pathname === "/reminders/week" ||
        location.pathname === "/reminders/suggestions"
      ) {
        setNextTransitionDirection("back");
        void navigate({ to: "/reminders" });
        return true;
      }
      if (location.pathname === "/reminders") {
        setNextTransitionDirection("back");
        void navigate({ to: "/settings" });
        return true;
      }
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
