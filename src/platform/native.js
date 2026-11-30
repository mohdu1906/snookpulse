// Thin adapter over Capacitor plugins. In a normal browser every function falls back
// to a web equivalent, so `npm run dev` works without a phone.

import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { SplashScreen } from '@capacitor/splash-screen';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // 'android' | 'ios' | 'web'

const WEB_VIBES = { tap: 12, light: 8, foul: [60, 40, 60], win: [40, 60, 120] };

/** Short physical feedback for scoring events. Never throws. */
export function haptic(kind) {
  try {
    if (isNative) {
      if (kind === 'win') Haptics.notification({ type: NotificationType.Success }).catch(() => {});
      else if (kind === 'foul') Haptics.notification({ type: NotificationType.Warning }).catch(() => {});
      else Haptics.impact({ style: kind === 'tap' ? ImpactStyle.Medium : ImpactStyle.Light }).catch(() => {});
    } else if (navigator.vibrate) {
      navigator.vibrate(WEB_VIBES[kind] || 10);
    }
  } catch { /* haptics are optional */ }
}

/** Wire Android lifecycle: hide the splash once the UI is drawn, route the hardware back button. */
export function initNative({ onBack }) {
  if (!isNative) return;
  SplashScreen.hide().catch(() => {});
  App.addListener('backButton', () => {
    // onBack returns true when it handled the press inside the app.
    if (!onBack()) App.exitApp();
  });
}

/**
 * Hand a backup file to the user.
 * Android: writes to the app cache and opens the share sheet (Save to Drive, Files, WhatsApp, email...).
 * Web: triggers a normal browser download.
 * @returns {Promise<'shared'|'downloaded'|'cancelled'>}
 */
export async function exportTextFile(filename, text) {
  if (isNative) {
    const res = await Filesystem.writeFile({ path: filename, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    try {
      await Share.share({ title: 'SnookPulse backup', text: 'SnookPulse match history backup', url: res.uri, dialogTitle: 'Save or send your backup' });
      return 'shared';
    } catch (e) {
      if (/cancel/i.test(String(e && e.message))) return 'cancelled';
      throw e;
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 1000);
  return 'downloaded';
}

/** Keep the screen on while scoring in a browser. (The Android app keeps it on natively, see MainActivity.) */
let wake = null;
export function keepAwake() {
  if (isNative) return;
  try {
    if (wake || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    navigator.wakeLock.request('screen').then((w) => {
      wake = w;
      w.addEventListener('release', () => { wake = null; });
    }).catch(() => {});
  } catch { /* not supported */ }
}
