import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "site.aroy.sumdash",
  appName: "Sumdash",
  webDir: "dist",
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 800,
      backgroundColor: "#10162b",
      showSpinner: false,
    },
    StatusBar: {
      style: "DARK",
      backgroundColor: "#10162b",
    },
  },
};

export default config;
