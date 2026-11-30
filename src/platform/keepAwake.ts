import { KeepAwake } from "@capacitor-community/keep-awake";
import { Capacitor } from "@capacitor/core";

export async function keepScreenAwake(active: boolean): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    if (active) {
      await KeepAwake.keepAwake();
    } else {
      await KeepAwake.allowSleep();
    }
  } catch {
    // Ignore keep-awake errors on web or unsupported devices
  }
}
