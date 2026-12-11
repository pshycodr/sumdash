import { App as CapApp } from "@capacitor/app";
import { useCallback, useEffect, useState } from "react";
import { rescheduleAllNotifications } from "@/notifications/scheduler";
import {
  checkReminderPermission,
  type ReminderPermissionUiState,
  requestReminderPermission,
} from "@/platform/notifications";

export function useReminderPermission() {
  const [permission, setPermission] = useState<ReminderPermissionUiState>("not_asked");

  const refreshPermission = useCallback(async () => {
    const next = await checkReminderPermission();
    setPermission(next);
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    void checkReminderPermission().then((next) => {
      if (active) setPermission(next);
    });

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        void refreshPermission();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    let removeListener: (() => Promise<void>) | undefined;
    void CapApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive && active) {
        void refreshPermission();
      }
    })
      .then((handle) => {
        if (active) {
          removeListener = () => handle.remove();
        } else {
          void handle.remove();
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
      document.removeEventListener("visibilitychange", handleVisibility);
      void removeListener?.();
    };
  }, [refreshPermission]);

  const requestPermission = useCallback(async () => {
    const next = await requestReminderPermission();
    setPermission(next);
    if (next === "granted") {
      void rescheduleAllNotifications("settings");
    }
    return next;
  }, []);

  const maybeRequestOnEnable = useCallback(
    async (nextChecked: boolean, isSetupMode: boolean) => {
      if (!nextChecked || isSetupMode) return;
      const current = await checkReminderPermission();
      setPermission(current);
      if (current === "not_asked") {
        await requestPermission();
      }
    },
    [requestPermission],
  );

  return {
    permission,
    refreshPermission,
    requestPermission,
    maybeRequestOnEnable,
  };
}
