// Native Android notification bridge.
//
// On the web (browser / dev) every export is a guarded no-op, so the same
// codebase runs in Vite and inside the Capacitor Android WebView. On a real
// device this fires a true system notification on a HIGH-importance channel
// whose sound is the bundled cha-ching (res/raw/cha_ching.mp3), with the
// white Shopify bag as the status-bar small icon.
import { Capacitor } from "@capacitor/core";
import { LocalNotifications } from "@capacitor/local-notifications";
import { StatusBar, Style } from "@capacitor/status-bar";

export const CHANNEL_ID = "shopify_sales";
// res/raw/cha_ching.mp3 — referenced WITHOUT the extension on Android.
const SOUND = "cha_ching";

export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

// Match the Android status-bar icon colour to the app theme so the system
// clock/battery/wifi stay visible against our reserved top band.
// NB Capacitor's naming is inverted: Style.Light = DARK icons (for a light
// background), Style.Dark = LIGHT icons (for a dark background).
export async function syncStatusBar(theme: "light" | "dark"): Promise<void> {
  if (!isNative()) return;
  try {
    // Keep the WebView drawn behind a transparent status bar so our spacer band
    // shows through and the system icons render on top of it.
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({
      style: theme === "dark" ? Style.Dark : Style.Light,
    });
  } catch {
    /* web / plugin unavailable — ignore */
  }
}

let prepared = false;

// Ask for permission + create the custom-sound channel. Safe to call repeatedly.
export async function initNativeNotifications(): Promise<void> {
  if (!isNative() || prepared) return;
  try {
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== "granted") {
      perm = await LocalNotifications.requestPermissions();
    }
    if (Capacitor.getPlatform() === "android") {
      // Android 8+: the channel owns the sound + importance (heads-up banner).
      await LocalNotifications.createChannel({
        id: CHANNEL_ID,
        name: "Sales",
        description: "Cha-ching when you make a sale",
        importance: 5, // MAX -> heads-up pop + sound
        sound: SOUND,
        visibility: 1,
        vibration: true,
        lights: true,
        lightColor: "#5E8E3E",
      });
    }
    prepared = true;
  } catch {
    /* web / permission denied — ignore */
  }
}

let idSeq = 1;
function nextId(): number {
  idSeq = (idSeq % 2000000000) + 1;
  return idSeq;
}

// Fire a real Android sale notification. No-op on web.
export async function fireNativeSale(title: string, body: string): Promise<void> {
  if (!isNative()) return;
  try {
    await initNativeNotifications();
    await LocalNotifications.schedule({
      notifications: [
        {
          id: nextId(),
          channelId: CHANNEL_ID,
          title,
          body,
          smallIcon: "ic_stat_shopify", // white silhouette in res/drawable
          largeIcon: "ic_shopify", // colour bag in res/drawable
          sound: SOUND, // honoured on Android < 8
          schedule: { at: new Date(Date.now() + 60) },
        },
      ],
    });
  } catch {
    /* ignore */
  }
}
