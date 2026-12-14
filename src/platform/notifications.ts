import { Capacitor, registerPlugin } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";

export type ReminderPermissionUiState = "granted" | "not_asked" | "denied_once" | "blocked";

interface NotificationSettingsPlugin {
  openSettings(): Promise<void>;
  getSdkInt(): Promise<{ sdkInt: number }>;
}

const NotificationSettings = registerPlugin<NotificationSettingsPlugin>("NotificationSettings");

function mapPluginDisplayToUiState(display: string): ReminderPermissionUiState {
  if (display === "granted") return "granted";
  if (display === "prompt-with-rationale") return "denied_once";
  if (display === "denied") return "blocked";
  return "not_asked";
}

export async function isAndroid12OrOlder(): Promise<boolean> {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== "android") {
    return false;
  }
  try {
    const { sdkInt } = await NotificationSettings.getSdkInt();
    return sdkInt < 33;
  } catch {
    return false;
  }
}

export async function checkReminderPermission(): Promise<ReminderPermissionUiState> {
  if (await isAndroid12OrOlder()) {
    return "granted";
  }
  try {
    const status = await LocalNotifications.checkPermissions();
    return mapPluginDisplayToUiState(status.display);
  } catch {
    if (typeof Notification !== "undefined") {
      if (Notification.permission === "granted") return "granted";
      if (Notification.permission === "denied") return "blocked";
    }
    return "not_asked";
  }
}

export async function requestReminderPermission(): Promise<ReminderPermissionUiState> {
  if (await isAndroid12OrOlder()) {
    return "granted";
  }
  try {
    const status = await LocalNotifications.requestPermissions();
    return mapPluginDisplayToUiState(status.display);
  } catch {
    if (
      typeof Notification !== "undefined" &&
      typeof Notification.requestPermission === "function"
    ) {
      const result = await Notification.requestPermission();
      if (result === "granted") return "granted";
      if (result === "denied") return "blocked";
    }
    return "not_asked";
  }
}

export async function openAndroidAppSettings(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }
  try {
    await NotificationSettings.openSettings();
    return true;
  } catch {
    return false;
  }
}
