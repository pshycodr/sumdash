import { ArrowLeft } from "@phosphor-icons/react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { setNextTransitionDirection } from "@/components/pageTransitionDirection";
import {
  DAY_SHORT_NAMES,
  formatDaysLabel,
  formatReminderTime,
} from "@/components/reminders/formatTime";
import { PermissionBanner } from "@/components/reminders/PermissionBanner";
import { ReminderSwitch } from "@/components/reminders/ReminderSwitch";
import { SqShell } from "@/components/squared/SqShell";
import { nativeClearIgnoredNotice, nativeGetNotificationMeta } from "@/notifications/bridge";
import { rescheduleAllNotifications } from "@/notifications/scheduler";
import { useAndroidBack } from "@/platform/backHandler";
import { isAndroid12OrOlder, openAndroidAppSettings } from "@/platform/notifications";
import { useReminderSettings } from "@/stores/reminders";
import { useReminderPermission } from "./useReminderPermission";

export function RemindersListPage() {
  const navigate = useNavigate();
  const { setup } = useSearch({ from: "/reminders/" });
  const isSetup = Boolean(setup);

  const {
    hydrated,
    daily,
    progress,
    week,
    back,
    sugg,
    hydrate,
    toggleSwitch,
    markIntroDone,
    setPointerVisible,
  } = useReminderSettings();

  const { permission, requestPermission, maybeRequestOnEnable } = useReminderPermission();
  const [ignoredNotice, setIgnoredNotice] = useState(false);

  useEffect(() => {
    if (!hydrated) {
      void hydrate();
    }
    void nativeGetNotificationMeta().then((meta) => {
      if (meta.ignoredNoticePending) {
        setIgnoredNotice(true);
        void nativeClearIgnoredNotice();
      }
    });
  }, [hydrated, hydrate]);

  const handleSetupLaterBack = useCallback(() => {
    if (!isSetup) return false;
    void (async () => {
      await markIntroDone();
      const skipPerm = await isAndroid12OrOlder();
      await setPointerVisible(!skipPerm);
      setNextTransitionDirection("back");
      void navigate({ to: "/" });
    })();
    return true;
  }, [isSetup, markIntroDone, navigate, setPointerVisible]);

  useAndroidBack(handleSetupLaterBack);

  const handleBack = () => {
    setNextTransitionDirection("back");
    void navigate({ to: "/settings" });
  };

  const handleOpenSubPage = (
    to: "/reminders/daily" | "/reminders/progress" | "/reminders/week" | "/reminders/suggestions",
  ) => {
    setNextTransitionDirection("forward");
    void navigate({ to, search: isSetup ? { setup: true } : {} });
  };

  const handleToggleBack = () => {
    const next = !back.on;
    toggleSwitch("back.on");
    void maybeRequestOnEnable(next, isSetup);
  };

  const handleDone = async () => {
    await markIntroDone();
    const android12OrOlder = await isAndroid12OrOlder();
    if (android12OrOlder || permission === "granted") {
      await setPointerVisible(false);
      void rescheduleAllNotifications("settings");
      setNextTransitionDirection("back");
      void navigate({ to: "/" });
      toast("Reminders are on");
      return;
    }

    const result = await requestPermission();
    if (result === "granted") {
      await setPointerVisible(false);
      void rescheduleAllNotifications("settings");
      setNextTransitionDirection("back");
      void navigate({ to: "/" });
      toast("Reminders are on");
    } else {
      await setPointerVisible(true);
      setNextTransitionDirection("back");
      void navigate({ to: "/" });
    }
  };

  const progCount = [
    progress.pinned,
    progress.reached,
    progress.best,
    progress.milestone,
    progress.mastery,
  ].filter(Boolean).length;

  const dailyStatus = daily.on
    ? `${formatReminderTime(daily.mins)}, ${formatDaysLabel(daily.days)}${daily.streak ? `. Streak alert ${formatReminderTime(daily.smins)}` : ""}`
    : "Off";

  const suggParts = [
    sugg.level ? "Levels" : null,
    sugg.trick ? `Trick at ${formatReminderTime(sugg.tmins)}` : null,
  ].filter(Boolean);
  const suggStatus = sugg.on
    ? suggParts.length > 0
      ? suggParts.join(", ")
      : "Nothing selected"
    : "Off";

  return (
    <SqShell hideNav>
      <header className="bar bar--results">
        {!isSetup ? (
          <button type="button" className="square" aria-label="Back" onClick={handleBack}>
            <ArrowLeft size={20} weight="bold" />
          </button>
        ) : (
          <span style={{ width: 14 }} aria-hidden="true" />
        )}
        <div>
          <span>Reminders</span>
        </div>
      </header>

      <div className="scroll">
        {!isSetup && (
          <PermissionBanner
            permission={permission}
            onAllow={() => void requestPermission()}
            onOpenSettings={() => void openAndroidAppSettings()}
          />
        )}

        {!isSetup && ignoredNotice && (
          <div className="rem-banner" role="status" aria-live="polite">
            <span>Daily reminder moved to every other day after 5 ignored reminders.</span>
            <button type="button" onClick={() => setIgnoredNotice(false)}>
              OK
            </button>
          </div>
        )}

        <button
          type="button"
          className={daily.on ? "rem-lr" : "rem-lr rem-lr--off"}
          onClick={() => handleOpenSubPage("/reminders/daily")}
        >
          <span className="rem-lr__t">
            <b>Daily reminder</b>
            <small>{dailyStatus}</small>
          </span>
          <span className="rem-lr__chev" aria-hidden="true">
            ›
          </span>
        </button>

        <button
          type="button"
          className={progress.on ? "rem-lr" : "rem-lr rem-lr--off"}
          onClick={() => handleOpenSubPage("/reminders/progress")}
        >
          <span className="rem-lr__t">
            <b>Goals and praise</b>
            <small>{progress.on ? `${progCount} of 5 on` : "Off"}</small>
          </span>
          <span className="rem-lr__chev" aria-hidden="true">
            ›
          </span>
        </button>

        <button
          type="button"
          className={week.on ? "rem-lr" : "rem-lr rem-lr--off"}
          onClick={() => handleOpenSubPage("/reminders/week")}
        >
          <span className="rem-lr__t">
            <b>Weekly summary</b>
            <small>
              {week.on ? `${DAY_SHORT_NAMES[week.day]} at ${formatReminderTime(week.mins)}` : "Off"}
            </small>
          </span>
          <span className="rem-lr__chev" aria-hidden="true">
            ›
          </span>
        </button>

        <div className={back.on ? "rem-lr" : "rem-lr rem-lr--off"}>
          <span className="rem-lr__t">
            <b>Come back</b>
            <small>After 3 and 10 days away</small>
          </span>
          <ReminderSwitch
            id="back.on"
            label="Come back"
            checked={back.on}
            onToggle={handleToggleBack}
          />
        </div>

        <button
          type="button"
          className={sugg.on ? "rem-lr" : "rem-lr rem-lr--off"}
          onClick={() => handleOpenSubPage("/reminders/suggestions")}
        >
          <span className="rem-lr__t">
            <b>Suggestions</b>
            <small>{suggStatus}</small>
          </span>
          <span className="rem-lr__chev" aria-hidden="true">
            ›
          </span>
        </button>

        <p className="rem-quiet">Quiet hours 9:30 pm to 7 am. At most one reminder a day.</p>
      </div>

      {isSetup && (
        <div className="rem-obf">
          <button type="button" className="btn" onClick={() => void handleDone()}>
            Done
          </button>
        </div>
      )}
    </SqShell>
  );
}
