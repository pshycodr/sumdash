import { Capacitor, type PluginListenerHandle, registerPlugin } from "@capacitor/core";
import type { NotificationMetaState, NotificationPayload, PendingQuestionAnswer } from "./types";

export type NotificationActionEvent = {
  id: string;
  typeId: string;
  actionId: string;
  route: string;
  category: string;
};

interface SumdashNotificationsNativePlugin {
  scheduleBatch(options: { items: NotificationPayload[] }): Promise<void>;
  showNow(options: { item: NotificationPayload }): Promise<void>;
  cancelIds(options: { ids: number[] }): Promise<void>;
  cancelAllScheduled(): Promise<void>;
  consumePendingQuestionAnswers(): Promise<{ answers: PendingQuestionAnswer[] }>;
  consumeLaunchAction(): Promise<{ action: NotificationActionEvent | null }>;
  getNotificationMeta(): Promise<NotificationMetaState>;
  clearIgnoredNotice(): Promise<void>;
  addListener(
    eventName: "notificationAction",
    listenerFunc: (event: NotificationActionEvent) => void,
  ): Promise<PluginListenerHandle>;
  addListener(
    eventName: "questionAnswered",
    listenerFunc: (event: PendingQuestionAnswer) => void,
  ): Promise<PluginListenerHandle>;
}

const SumdashNotifications =
  registerPlugin<SumdashNotificationsNativePlugin>("SumdashNotifications");

export function isNativeNotificationsSupported(): boolean {
  return Capacitor.isNativePlatform();
}

export async function nativeScheduleBatch(items: NotificationPayload[]): Promise<void> {
  if (!isNativeNotificationsSupported() || items.length === 0) return;
  await SumdashNotifications.scheduleBatch({ items });
}

export async function nativeShowNow(item: NotificationPayload): Promise<void> {
  if (!isNativeNotificationsSupported()) return;
  await SumdashNotifications.showNow({ item });
}

export async function nativeCancelIds(ids: number[]): Promise<void> {
  if (!isNativeNotificationsSupported() || ids.length === 0) return;
  await SumdashNotifications.cancelIds({ ids });
}

export async function nativeCancelAllScheduled(): Promise<void> {
  if (!isNativeNotificationsSupported()) return;
  await SumdashNotifications.cancelAllScheduled();
}

export async function nativeConsumePendingQuestionAnswers(): Promise<PendingQuestionAnswer[]> {
  if (!isNativeNotificationsSupported()) return [];
  const res = await SumdashNotifications.consumePendingQuestionAnswers();
  return res.answers ?? [];
}

export async function nativeConsumeLaunchAction(): Promise<NotificationActionEvent | null> {
  if (!isNativeNotificationsSupported()) return null;
  const res = await SumdashNotifications.consumeLaunchAction();
  return res.action ?? null;
}

export async function nativeGetNotificationMeta(): Promise<NotificationMetaState> {
  if (!isNativeNotificationsSupported()) {
    return { pausedTypes: {}, everyOtherDay: false, ignoredNoticePending: false };
  }
  return SumdashNotifications.getNotificationMeta();
}

export async function nativeClearIgnoredNotice(): Promise<void> {
  if (!isNativeNotificationsSupported()) return;
  await SumdashNotifications.clearIgnoredNotice();
}

export async function addNotificationActionListener(
  cb: (event: NotificationActionEvent) => void,
): Promise<PluginListenerHandle | null> {
  if (!isNativeNotificationsSupported()) return null;
  return SumdashNotifications.addListener("notificationAction", cb);
}

export async function addQuestionAnsweredListener(
  cb: (event: PendingQuestionAnswer) => void,
): Promise<PluginListenerHandle | null> {
  if (!isNativeNotificationsSupported()) return null;
  return SumdashNotifications.addListener("questionAnswered", cb);
}
