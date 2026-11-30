import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";

export async function triggerHaptic(
  kind: "tap" | "correct" | "wrong",
  enabled: boolean,
): Promise<void> {
  if (!enabled || !Capacitor.isNativePlatform()) return;
  try {
    if (kind === "tap") {
      await Haptics.impact({ style: ImpactStyle.Light });
    } else if (kind === "correct") {
      await Haptics.notification({ type: NotificationType.Success });
    } else {
      await Haptics.notification({ type: NotificationType.Error });
    }
  } catch {
    // Ignore haptic errors on unsupported devices
  }
}
