import { Share } from "@capacitor/share";

export async function shareText(title: string, text: string): Promise<boolean> {
  try {
    await Share.share({ title, text, dialogTitle: title });
    return true;
  } catch {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    return false;
  }
}
