import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.riverlivni.shopify",
  appName: "Shopify",
  webDir: "dist",
  backgroundColor: "#ffffff",
  plugins: {
    LocalNotifications: {
      // white status-bar silhouette + brand tint + bundled cha-ching
      smallIcon: "ic_stat_shopify",
      iconColor: "#5E8E3E",
      sound: "cha_ching",
    },
  },
};

export default config;
