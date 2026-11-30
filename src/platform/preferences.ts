import { Preferences } from "@capacitor/preferences";

export async function getPref(key: string): Promise<string | null> {
  try {
    const { value } = await Preferences.get({ key });
    return value;
  } catch {
    return window.localStorage.getItem(key);
  }
}

export async function setPref(key: string, value: string): Promise<void> {
  try {
    await Preferences.set({ key, value });
  } catch {
    window.localStorage.setItem(key, value);
  }
}

export async function removePref(key: string): Promise<void> {
  try {
    await Preferences.remove({ key });
  } catch {
    window.localStorage.removeItem(key);
  }
}
