import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const isNativeMock = vi.fn(() => false);
const addBackListenerMock = vi.fn().mockResolvedValue({ remove: vi.fn() });
const impactMock = vi.fn().mockResolvedValue(undefined);
const notificationMock = vi.fn().mockResolvedValue(undefined);
const keepAwakeMock = vi.fn().mockResolvedValue(undefined);
const allowSleepMock = vi.fn().mockResolvedValue(undefined);
const shareMock = vi.fn().mockResolvedValue(undefined);
const setStyleMock = vi.fn().mockResolvedValue(undefined);
const setBgMock = vi.fn().mockResolvedValue(undefined);
const writeFileMock = vi.fn().mockResolvedValue({ uri: "file:///cache/backup.json" });

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => isNativeMock() },
}));

vi.mock("@capacitor/app", () => ({
  App: {
    addListener: (...args: unknown[]) => addBackListenerMock(...args),
    exitApp: vi.fn(),
  },
}));

vi.mock("@capacitor/haptics", () => ({
  Haptics: {
    impact: (...args: unknown[]) => impactMock(...args),
    notification: (...args: unknown[]) => notificationMock(...args),
  },
  ImpactStyle: { Light: "LIGHT" },
  NotificationType: { Success: "SUCCESS", Error: "ERROR" },
}));

vi.mock("@capacitor-community/keep-awake", () => ({
  KeepAwake: {
    keepAwake: () => keepAwakeMock(),
    allowSleep: () => allowSleepMock(),
  },
}));

vi.mock("@capacitor/share", () => ({
  Share: { share: (...args: unknown[]) => shareMock(...args) },
}));

vi.mock("@capacitor/status-bar", () => ({
  StatusBar: {
    setStyle: (...args: unknown[]) => setStyleMock(...args),
    setBackgroundColor: (...args: unknown[]) => setBgMock(...args),
  },
  Style: { Dark: "DARK", Light: "LIGHT" },
}));

vi.mock("@capacitor/filesystem", () => ({
  Filesystem: { writeFile: (...args: unknown[]) => writeFileMock(...args) },
  Directory: { Cache: "CACHE" },
  Encoding: { UTF8: "utf8" },
}));

import { useAndroidBack } from "@/platform/backHandler";
import { exportJsonBackup } from "@/platform/backup";
import { triggerHaptic } from "@/platform/haptics";
import { keepScreenAwake } from "@/platform/keepAwake";
import { shareText } from "@/platform/share";
import { syncStatusBar } from "@/platform/statusBar";

describe("Platform wrappers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isNativeMock.mockReturnValue(false);
  });

  it("runs haptics, keepAwake, statusBar, share, and backup on native and web", async () => {
    // Web no-ops
    await triggerHaptic("tap", true);
    await keepScreenAwake(true);
    await syncStatusBar(true);
    expect(impactMock).not.toHaveBeenCalled();

    // Native calls
    isNativeMock.mockReturnValue(true);
    await triggerHaptic("tap", false);
    expect(impactMock).not.toHaveBeenCalled();
    await triggerHaptic("tap", true);
    await triggerHaptic("correct", true);
    await triggerHaptic("wrong", true);
    expect(impactMock).toHaveBeenCalledTimes(1);
    expect(notificationMock).toHaveBeenCalledTimes(2);

    await keepScreenAwake(true);
    await keepScreenAwake(false);
    expect(keepAwakeMock).toHaveBeenCalledTimes(1);
    expect(allowSleepMock).toHaveBeenCalledTimes(1);

    await syncStatusBar(true);
    await syncStatusBar(false);
    expect(setStyleMock).toHaveBeenCalledTimes(2);
    expect(setBgMock).toHaveBeenCalledTimes(2);

    await exportJsonBackup("sumdash.json", '{"version":1}');
    expect(writeFileMock).toHaveBeenCalledTimes(1);
    expect(shareMock).toHaveBeenCalledTimes(1);

    await shareText("Sumdash", "10/10");
    expect(shareMock).toHaveBeenCalledTimes(2);
  });

  it("registers and cleans up backHandler on native", () => {
    isNativeMock.mockReturnValue(true);
    const { unmount } = renderHook(() => useAndroidBack(() => true));
    expect(addBackListenerMock).toHaveBeenCalledWith("backButton", expect.any(Function));
    unmount();
  });
});
