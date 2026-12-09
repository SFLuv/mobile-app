import { useEffect } from "react";
import { AppState, type AppStateStatus } from "react-native";
import * as Updates from "expo-updates";

// Over-the-air updates otherwise reach people slowly. expo-updates checks only
// at a cold start (checkAutomatically: ON_LOAD, fallbackToCacheTimeout: 0), so
// the update downloads during one launch and runs only at the next one. iOS
// keeps the app suspended for days, which makes that "next launch" rare: on
// Dec 6 2026 two iPhones on a bundle from before waivers were refused 13 times
// at event sign-up, seeing only "Unable to sign you up right now", until each
// person happened to close and reopen the app.
//
// This hook closes the gap:
// - every time the app comes back to the foreground (at most every
//   CHECK_EVERY_MS) it checks for an update and downloads it in the background;
// - when it comes back after AWAY_LONG_ENOUGH_MS or more and an update is
//   downloaded and waiting, it restarts into it. Someone returning after a
//   break is starting something new, so the restart costs them nothing; a quick
//   switch to another app (copying a code, approving a sign-in) never restarts.
//
// It does nothing in development, or where updates are turned off.

const CHECK_EVERY_MS = 15 * 60 * 1000;
const AWAY_LONG_ENOUGH_MS = 5 * 60 * 1000;

let lastCheckAt = 0;
let checking = false;
let updateWaiting = false;

async function checkAndDownload(): Promise<void> {
  if (checking || Date.now() - lastCheckAt < CHECK_EVERY_MS) {
    return;
  }
  checking = true;
  lastCheckAt = Date.now();
  try {
    const check = await Updates.checkForUpdateAsync();
    if (check.isAvailable) {
      const fetched = await Updates.fetchUpdateAsync();
      if (fetched.isNew) {
        updateWaiting = true;
      }
    }
  } catch {
    // Offline, or the update server is unreachable: try again on a later resume.
  } finally {
    checking = false;
  }
}

function restartIntoUpdate(): void {
  void Updates.reloadAsync().catch(() => {
    // Could not restart now; the update still runs at the next cold start.
  });
}

export function useOtaUpdates(): void {
  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) {
      return;
    }
    // The launch itself already checked (ON_LOAD); count that as the first check.
    lastCheckAt = Date.now();
    let backgroundedAt: number | null = null;

    const onChange = (next: AppStateStatus) => {
      if (next === "background") {
        backgroundedAt = Date.now();
        return;
      }
      if (next !== "active" || backgroundedAt === null) {
        return;
      }
      const awayFor = Date.now() - backgroundedAt;
      backgroundedAt = null;
      if (updateWaiting && awayFor >= AWAY_LONG_ENOUGH_MS) {
        restartIntoUpdate();
        return;
      }
      void checkAndDownload();
    };

    const subscription = AppState.addEventListener("change", onChange);
    return () => subscription.remove();
  }, []);
}
