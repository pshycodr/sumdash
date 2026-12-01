import { App as CapApp } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { useEffect } from "react";

/**
 * Registers a Capacitor hardware back-button listener while mounted.
 * Returning `true` from handler prevents default exit behavior.
 */
export function useAndroidBack(handler: () => boolean): void {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let remove: (() => void) | undefined;
    void CapApp.addListener("backButton", ({ canGoBack }) => {
      const handled = handler();
      if (!handled && !canGoBack) {
        void CapApp.exitApp();
      }
    }).then((h) => {
      remove = () => void h.remove();
    });
    return () => {
      remove?.();
    };
  }, [handler]);
}
