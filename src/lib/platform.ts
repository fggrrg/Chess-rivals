// Native integrations via Capacitor (with browser fallbacks).
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { App } from '@capacitor/app';

let hapticsOn = true;
export function setHapticsEnabled(v: boolean) {
  hapticsOn = v;
}

export const isNative = Capacitor.isNativePlatform();

export function tap(strong = false) {
  if (!hapticsOn || !isNative) return;
  Haptics.impact({ style: strong ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {});
}

export async function shareText(title: string, text: string, filename: string) {
  if (isNative) {
    try {
      const res = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title, files: [res.uri], dialogTitle: title });
      return;
    } catch {
      try {
        await Share.share({ title, text, dialogTitle: title });
        return;
      } catch {
        /* fall through to clipboard */
      }
    }
  }
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    /* ignore */
  }
  if (!isNative) {
    const blob = new Blob([text], { type: 'application/x-chess-pgn' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
}

/**
 * Saves a plain text file. On Android it goes to Documents/ChessRivals; if that
 * fails, the share sheet opens instead. Returns a short description of where it went.
 */
export async function saveTextFile(filename: string, text: string): Promise<string> {
  if (isNative) {
    try {
      await Filesystem.writeFile({ path: `ChessRivals/${filename}`, data: text, directory: Directory.Documents, encoding: Encoding.UTF8, recursive: true });
      return `Saved to Documents/ChessRivals/${filename}`;
    } catch {
      try {
        const res = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
        await Share.share({ title: filename, files: [res.uri], dialogTitle: 'Save or share' });
        return 'Shared';
      } catch {
        await copyText(text);
        return 'Copied to clipboard';
      }
    }
  }
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return 'Downloaded';
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function onBackButton(handler: () => boolean) {
  if (!isNative) return () => {};
  const p = App.addListener('backButton', () => {
    if (!handler()) App.exitApp();
  });
  return () => {
    p.then((h) => h.remove());
  };
}
