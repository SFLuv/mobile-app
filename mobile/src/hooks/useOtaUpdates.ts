import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";

import { reloadScreenOptions } from "../i18n/direction";

// Over-the-air updates otherwise reach people slowly. expo-updates checks only
// at a cold start (checkAutomatically: ON_LOAD, fallbackToCacheTimeout: 0), so
// the update downloads during one launch and runs only at the next one. iOS
// keeps the app suspended for days, which makes that "next launch" rare: on
// Dec 6 2026 two iPhones on a bundle from before waivers were refused 13 times
// at event sign-up, seeing only "Unable to sign you up right now", until each
// person happened to close and reopen the app.
//
// This hook closes the gap. Every return to the foreground (at most every
// CHECK_EVERY_MS) checks for an update and downloads it in the background.
// The app restarts into a waiting update only when coming back after
// AWAY_LONG_ENOUGH_MS or more, because someone returning after a break is
// starting something new and a restart costs them nothing, while a quick
// switch to another app (copying a code, approving a sign-in) must never
// restart it:
// - an update already waiting (downloaded at launch or on an earlier resume)
//   restarts the app straight away;
// - an update this resume downloads restarts it only if the download finished
//   within FRESH_RESUME_MS of coming back, while the person is still looking at
//   the screen they returned to. A slower download waits for the next long
//   absence or cold start rather than pulling the screen away mid-use.
//
// It does nothing in development, or where updates are turned off.

const CHECK_EVERY_MS = 15 * 60 * 1000;
const AWAY_LONG_ENOUGH_MS = 5 * 60 * 1000;
const FRESH_RESUME_MS = 6 * 1000;

let lastCheckAt = 0;
let checking = false;

/** Checks and downloads; true when a new update is now downloaded and waiting. */
async function checkAndDownload(force: boolean): Promise<boolean> {
  if (checking || (!force && Date.now() - lastCheckAt < CHECK_EVERY_MS)) {
    return false;
  }
  checking = true;
  lastCheckAt = Date.now();
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) {
      return false;
    }
    const fetched = await Updates.fetchUpdateAsync();
    return fetched.isNew;
  } catch {
    // Offline, or the update server is unreachable: try again on a later resume.
    return false;
  } finally {
    checking = false;
  }
}

function restartIntoUpdate(reason: string): void {
  Sentry.addBreadcrumb({ category: "ota", level: "info", message: `restarting into update: ${reason}` });
  void Updates.reloadAsync({ reloadScreenOptions: reloadScreenOptions() }).catch(() => {
    // Could not restart now; the update still runs at the next cold start.
  });
}

export function useOtaUpdates(): void {
  // Native state, so it also covers an update the launch itself downloaded.
  const { isUpdatePending } = Updates.useUpdates();
  const pendingRef = useRef(isUpdatePending);
  pendingRef.current = isUpdatePending;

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
      const resumedAt = Date.now();
      const awayLong = resumedAt - backgroundedAt >= AWAY_LONG_ENOUGH_MS;
      backgroundedAt = null;

      if (awayLong && pendingRef.current) {
        restartIntoUpdate("waiting update after a long absence");
        return;
      }
      // After a long absence the throttle doesn't apply: this is exactly when a
      // suspended app is most likely to be running an old bundle.
      void checkAndDownload(awayLong).then((downloaded) => {
        if (
          downloaded &&
          awayLong &&
          AppState.currentState === "active" &&
          Date.now() - resumedAt <= FRESH_RESUME_MS
        ) {
          restartIntoUpdate("downloaded right after a long absence");
        }
      });
    };

    const subscription = AppState.addEventListener("change", onChange);
    return () => subscription.remove();
  }, []);
}
