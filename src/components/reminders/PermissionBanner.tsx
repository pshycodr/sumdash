import type { ReminderPermissionUiState } from "@/platform/notifications";

export function PermissionBanner({
  permission,
  onAllow,
  onOpenSettings,
}: {
  permission: ReminderPermissionUiState;
  onAllow: () => void;
  onOpenSettings: () => void;
}) {
  if (permission === "granted") return null;

  const isBlocked = permission === "blocked";
  const text = isBlocked
    ? "Reminders are blocked in Android settings."
    : permission === "denied_once"
      ? "Reminders are off. Allow them to get any."
      : "Reminders start after you allow them.";

  return (
    <div className="rem-banner" role="status" aria-live="polite">
      <span>{text}</span>
      {isBlocked ? (
        <button type="button" onClick={onOpenSettings}>
          Open settings
        </button>
      ) : (
        <button type="button" onClick={onAllow}>
          Allow
        </button>
      )}
    </div>
  );
}
