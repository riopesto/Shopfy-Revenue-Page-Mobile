// Thin Capacitor bridge. In the browser every export is a guarded no-op so the
// same build runs in Vite (with the phone frame) and inside a native WebView
// (frame shed, real safe-area insets used).
import { Capacitor } from "@capacitor/core";
import { StatusBar, Style } from "@capacitor/status-bar";

export function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

// Keep the device status-bar icons readable against the current theme.
// NB Capacitor's naming is inverted: Style.Light = DARK icons (for a light
// background), Style.Dark = LIGHT icons (for a dark background).
export async function syncStatusBar(theme: "light" | "dark"): Promise<void> {
  if (!isNative()) return;
  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
    await StatusBar.setStyle({ style: theme === "dark" ? Style.Dark : Style.Light });
  } catch {
    /* web / plugin unavailable — ignore */
  }
}
