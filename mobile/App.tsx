import "./src/polyfills";
import { applyLanguagePreference, t, useAppLanguage } from "./src/i18n";
import {
  dirSign,
  directionSwitchLanguages,
  holdDirectionCoverIfRestarted,
  setReloadScreenColors,
  useDirectionSwitching,
} from "./src/i18n/direction";
import { loadReturnPoint, peekReturnPoint } from "./src/i18n/returnPoint";
import { useOtaUpdates } from "./src/hooks/useOtaUpdates";
import { useTranslation } from "react-i18next";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AppState,
  Alert,
  Dimensions,
  Keyboard,
  LayoutChangeEvent,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { Text } from "./src/components/AppText";
import { Ionicons } from "@expo/vector-icons";
import { StatusBar } from "expo-status-bar";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { resilientPrivyStorage } from "./src/services/resilientPrivyStorage";
import { BlurView } from "expo-blur";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import * as Device from "expo-device";
import * as Linking from "expo-linking";
import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { KeyboardProvider } from "react-native-keyboard-controller";
import * as SecureStore from "expo-secure-store";
import { ethers } from "ethers";
import {
  PrivyProvider,
  useEmbeddedEthereumWallet,
  useLinkWithOAuth,
  useLoginWithEmail,
  useLoginWithOAuth,
  useOAuthTokens,
  usePrivy,
  useUnlinkOAuth,
} from "@privy-io/expo";
import { SendScreen } from "./src/screens/SendScreen";
import { ReceiveScreen } from "./src/screens/ReceiveScreen";
import { WalletHomeScreen } from "./src/screens/WalletHomeScreen";
import { ActivityScreen } from "./src/screens/ActivityScreen";
import { MerchantTodayScreen, formatBase } from "./src/screens/MerchantTodayScreen";
import { MerchantDeviceSetupScreen } from "./src/screens/MerchantDeviceSetupScreen";
import { MerchantApplicationScreen } from "./src/screens/MerchantApplicationScreen";
import { MerchantOnboardingScreen } from "./src/screens/MerchantOnboardingScreen";
import {
  MerchantPinDisplay,
  MerchantPinKeypad,
  MerchantPinSlider,
} from "./src/components/MerchantPinEntry";
import { PaymentReceivedOverlay, type PaymentReceipt } from "./src/components/PaymentReceivedOverlay";
import { MapScreen } from "./src/screens/MapScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { ContactsScreen } from "./src/screens/ContactsScreen";
import { BulletinScreen } from "./src/screens/BulletinScreen";
import { MessagesScreen } from "./src/screens/MessagesScreen";
import { BulletinPost, BulletinRequestError, ChatMessage, Conversation, type UnreadItem } from "./src/types/bulletin";
import { ImproverScreen } from "./src/screens/ImproverScreen";
import { NotificationsScreen } from "./src/screens/NotificationsScreen";
import { VolunteerScreen } from "./src/screens/VolunteerScreen";
import { ThemedActivityIndicator } from "./src/components/ThemedActivityIndicator";
import { W9CompleteModal } from "./src/components/W9CompleteModal";
import { W9TierModal } from "./src/components/W9TierModal";
import { mobileConfig } from "./src/config";
import {
  expectArrival,
  initSentry,
  recordStep,
  reportHandledError,
  reportSignInFailure,
  syncSentryUser,
  useStuckWatch,
  watchForStuck,
  wrapRoot,
} from "./src/services/observability";
import { PaymentUnconfirmedError } from "./src/services/paymentErrors";
import {
  clearCachedRouteDiscovery,
  createSmartWalletServiceFromSigner,
  RouteCandidate,
  RouteDiscovery,
  SmartWalletService,
} from "./src/services/smartWallet";
import { sweepAccessibleSFLUVToAdmin } from "./src/services/accountDeletion";
import {
  AlreadyRedeemedError,
  AppBackendAuthError,
  AppBackendClient,
  AppBackendPolicyRequiredError,
  surveyNeedsAction,
} from "./src/services/appBackend";
import { EventSurveyModal } from "./src/components/EventSurveyModal";
import {
  AppAccountDeletionPreview,
  AppAccountDeletionStatusResponse,
  AppBetaAccess,
  AppClientConfig,
  AppClientVersionPolicy,
  AppContact,
  AppCredentialRequest,
  AppEventSurvey,
  AppGlobalCredentialType,
  AppImprover,
  AppImproverNotificationFeed,
  AppLocation,
  AppMerchantModeLocation,
  AppW9Status,
  AppW9Tier,
  AppMerchantModeStatus,
  AppOwnedLocation,
  PonderSubscription,
  AppTransaction,
  AppUser,
  AppUserPolicyStatus,
  AppVolunteerReminderPreferences,
  AppWallet,
  MerchantToday,
} from "./src/types/app";
import { reportDockTop, useDockTop } from "./src/hooks/useDockLift";
import { useNotificationInbox } from "./src/hooks/useNotificationInbox";
import { useNotificationFeed } from "./src/hooks/useNotificationFeed";
import { useRealtime } from "./src/hooks/useRealtime";
import type { RealtimeEvent } from "./src/services/realtime";
import { useShareIntent } from "expo-share-intent";
import { discardSharedFiles, shareTargetFromIntent } from "./src/utils/sharedIntent";
import { ChatScreen } from "./src/screens/ChatScreen";
import { ChatInfoScreen } from "./src/screens/ChatInfoScreen";
import { NewMessageScreen } from "./src/screens/NewMessageScreen";
import { ContactDetailScreen } from "./src/screens/ContactDetailScreen";
import { MyProfileScreen } from "./src/screens/MyProfileScreen";
import { ProfileSetupModal } from "./src/components/ProfileSetupModal";
import { InAppBanner, type BannerNotification } from "./src/components/InAppBanner";
import { ShareSheet, type ShareTarget } from "./src/components/ShareSheet";
import { ContactSupportModal } from "./src/components/ContactSupportModal";
import { loadBootCache, rememberSignedIn, saveBootCache } from "./src/services/bootCache";
import { cachedBetaFor, emptyBetaAccess, primeBetaCache, saveBetaCache } from "./src/services/betaCache";
import { clearChatCache, mergeIntoCachedThread, primeChatCache, setChatCacheUser } from "./src/services/chatCache";
import {
  bindReadSender,
  clearPendingReads,
  countUnread,
  onReadConfirmed,
  primePendingReads,
  setPendingReadsUser,
  usePendingReadsVersion,
} from "./src/services/pendingReads";
import { clearAttachmentCache } from "./src/services/attachmentCache";
import { clearLinkPreviews } from "./src/services/linkPreviews";
import {
  cachedProfile,
  clearProfileCache,
  primeProfileCache,
  saveProfileCache,
  setProfileCacheUser,
} from "./src/services/profileCache";
import { contactNameFor, publishContactOverrides } from "./src/services/contactOverrides";
import { isNotificationReply, registerChatNotificationActions, sendNotificationReply } from "./src/services/notificationReplies";
import type { AppNotificationFeed } from "./src/types/notifications";
import {
  InboxNotification,
  NotificationTarget,
  targetFromData,
  dismissConversationFromTray,
  dismissTeamNotificationFromTray,
  dismissSettledTeamNotifications,
  dismissalFromPayload,
} from "./src/services/notificationInbox";
import { AppPreferences, defaultAppPreferences } from "./src/types/preferences";
import { buildUniversalAddContactLink } from "./src/utils/universalLinks";
import { SfluvAppLink, isAppDomainURL, openWebPage, parseSfluvAppLink, webAppURL } from "./src/utils/appLinks";
import {
  EmailLinkCard,
  EmailLinkModal,
  joinOutcomeCard,
  verifyOutcomeCard,
  workingCard,
} from "./src/components/EmailLinkModal";
import { TransactionDetailsModal } from "./src/components/TransactionDetailsModal";
import {
  buildAddressNameMaps,
  buildChatTransactionPayload,
  buildTransactionDetailPayload,
  type TransactionDetailPayload,
} from "./src/utils/transactions";
import {
  AppThemeProvider,
  Palette,
  getShadows,
  radii,
  spacing,
  useAppTheme,
  chromeLabel,
} from "./src/theme";
import { appLocale } from "./src/i18n";

/*
 * At module scope, before anything renders, so a crash during startup is still
 * reported. Without a DSN it does nothing; see src/services/observability.ts.
 */
initSentry();

type RuntimeState = {
  loading: boolean;
  service: SmartWalletService | null;
  discovery: RouteDiscovery | null;
  error: string | null;
  /** The error was a timeout or no network, decided from the error itself:
   * `error` is translated text and can't be matched in every language. */
  offline?: boolean;
  loadingMessage?: string | null;
};

type PendingLinkIntent = {
  id: number;
  link: SfluvAppLink;
};

/**
 * A link from one of SFLuv's emails that the app finishes itself.
 *
 * "waiting" holds it until it can run: a join needs the account bootstrapped,
 * which on a cold start from the email takes a few seconds after sign-in.
 */
type EmailLinkFlow = {
  id: number;
  kind: "join" | "verify";
  token: string;
  stage: "waiting" | "running" | "done";
  card: EmailLinkCard;
};

/**
 * Links already handled in this run of the JavaScript, by URL.
 *
 * The launch URL is still the launch URL when the app shell remounts (a
 * compatibility gate that came and went), and reading it again would accept
 * an invitation twice. Module scope so it outlives the component.
 */
const handledLaunchURLs = new Set<string>();

type AppleOAuthUserInfoHint = {
  email?: string | null;
};

type SendDraft = {
  recipient: string;
  amount?: string;
  memo?: string;
  tipToAddress?: string;
  source?: "sfluv-link" | "citizenwallet-link" | "citizenwallet-plugin-link" | "transfer-qr";
  recipientLabel?: string;
  recipientKind?: "contact" | "merchant" | "payment-link";
};

type SendDraftOptions = {
  returnTab?: Tab | null;
};

type RedeemFlowState = {
  code: string;
  stage: "awaiting_wallet" | "redeeming" | "pending" | "success" | "error";
  message?: string;
  walletAddress?: string;
  /** When the redemption request went out, for the waiting copy. */
  startedAt?: number;
  /** An open survey on the code's event, offered after a successful redeem. */
  survey?: AppEventSurvey;
};

/**
 * What the redeeming screen says as the wait goes on. A payout can wait its
 * turn in the faucet's queue for a few minutes, and a spinner that says the
 * same thing for three minutes reads as broken.
 */
function redeemWaitingText(elapsedSeconds: number, tokenSymbol: string): string {
  if (elapsedSeconds < 20) {
    return t("app.requestingYourRewardFromThe", { tokenSymbol });
  }
  if (elapsedSeconds < 90) {
    return t("app.theFaucetIsBusyAnd");
  }
  return t("app.stillSendingThisCanTake");
}

type ToastState = {
  id: number;
  tone: "info" | "success" | "error";
  message: string;
};

type PushPermissionStatus = "unknown" | "undetermined" | "granted" | "denied" | "unavailable";

type PushRegistrationResult = {
  token: string | null;
  permissionStatus: PushPermissionStatus;
  deviceRegistered: boolean;
  error?: string;
};

type PushSyncState = {
  permissionStatus: PushPermissionStatus;
  syncState: "idle" | "syncing" | "success" | "error";
  addressCount: number;
  subscribedCount: number;
  token: string | null;
  message: string | null;
  lastSyncedAt?: number;
};

type CompatibilityState =
  // "loading" is now only the first moment of a cold start, before the cached
  // startup state has been read off disk. A device that has run the app before
  // passes through it in milliseconds rather than waiting on two network calls.
  | { status: "loading" }
  | {
      status: "ready";
      config: AppClientConfig;
      version: AppClientVersionPolicy;
      /**
       * True while running on the cache, before the real check has confirmed
       * it. The app is fully usable either way — this exists so the UI can be
       * honest about the state being provisional, and so the revalidation can
       * tell a first confirmation from a routine refresh.
       */
      provisional?: boolean;
    }
  | { status: "blocked"; title: string; message: string; updateUrl?: string };

type Tab =
  | "wallet"
  | "activity"
  | "improver"
  | "volunteer"
  | "map"
  | "bulletin"
  | "messages"
  | "contacts"
  | "notifications"
  | "settings";

/** Slots in the bottom dock. Distinct from `Tab`: "participate" can lead to two screens. */
// Five slots, always. Each beta surface swaps the tab already in its slot
// rather than adding one — Bulletin takes Activity's, Messages takes Contacts' —
// so every one of these keys can be the occupant depending on access, and the
// count never changes.
/** How long a tab has to stay current for a tap on it to count as landed. */
const TAB_SETTLED_MS = 400;

type DockTabKey = "participate" | "map" | "wallet" | "bulletin" | "activity" | "messages" | "contacts";

/**
 * Left-to-right reading order of the screens, used only to decide which way a
 * tab change should slide. Volunteer and Improver share the Participate slot but
 * keep distinct positions so switching between them still animates.
 */
const TAB_SLIDE_ORDER: Tab[] = [
  "volunteer",
  "improver",
  "map",
  "wallet",
  "activity",
  "bulletin",
  "messages",
  "contacts",
  // Reached from the bell rather than the dock, which is full. It sits at the
  // end so sliding into it always animates the same way.
  "notifications",
  "settings",
];
const TAB_SLIDE_DISTANCE = 26;

/** The panels reachable from the Participate slot, in the order they're offered. */
/** Built per call so labels follow the current language. */
const PARTICIPATE_ENTRIES = (): Record<
  Extract<Tab, "volunteer" | "improver">,
  { label: string; body: string; icon: keyof typeof Ionicons.glyphMap; activeIcon: keyof typeof Ionicons.glyphMap }
> => ({
  volunteer: {
    label: t("app.volunteer"),
    body: t("app.findVolunteerEventsAndEarn"),
    icon: "people-circle-outline",
    activeIcon: "people-circle",
  },
  improver: {
    label: t("app.improver"),
    body: t("app.claimsPayoutsBadgesAndCredentials"),
    icon: "construct-outline",
    activeIcon: "construct",
  },
});
type WalletPane = "home" | "send" | "receive";
type OverlayWalletPane = Exclude<WalletPane, "home">;

const PREFERENCES_STORAGE_KEY = "sfluv-wallet:preferences";
const PUSH_TOKEN_STORAGE_KEY = "sfluv-wallet:push-token";
const APP_INSTALLATION_ID_KEY = "sfluv-wallet.merchant-mode-installation-id";
const WALLET_PREFERENCES_STORAGE_KEY_PREFIX = "sfluv-wallet:wallet-preferences";
const BALANCE_CACHE_STORAGE_KEY_PREFIX = "sfluv-wallet:balance-cache";
const REACTIVATED_ACCOUNT_RECOVERY_NOTICE_STORAGE_KEY =
  "sfluv-wallet:reactivated-account-recovery-notice";
const ACCOUNT_RECOVERY_CONTACT = "Contact SFLuv in Settings";
const PRIVACY_POLICY_PATH = "/privacy-policy";
const EMAIL_OPT_IN_POLICY_PATH = "/email-opt-in-policy";
const TRANSFER_REFRESH_DEBOUNCE_MS = 350;
const TRANSACTION_POLL_INTERVAL_MS = 2_000;
const MERCHANT_MODE_STATUS_POLL_INTERVAL_MS = 15_000;
const WALLET_TRANSACTION_LIMIT = 10;
// Twenty rather than ten, because the Activity screen fetches the next page as
// you approach the end of the list instead of waiting for a button. A page that
// is roughly a screen and a half means the fetch finishes before the scroll
// reaches where it would have stopped, which is the whole point of dropping the
// button.
const ACTIVITY_TRANSACTION_PAGE_SIZE = 20;
const IMPROVER_NOTIFICATION_POLL_MS = 60_000;
// The safety net under the Messages badge, not its main source: a message push
// bumps the count the moment it lands, and the Messages screen reports its own
// while it is open. This covers the person who has push turned off.
const MESSAGES_UNREAD_POLL_MS = 60_000;
// Faster than the notification poll: this one decides whether a modal
// interrupts somebody, and a reward that was just held should say so while the
// person is still looking at the screen that told them it arrived.
const W9_STATUS_POLL_MS = 8_000;
// How long the tier prompt stays out of the way after the tax form closes.
// Long enough for a completion to land and the confirmation to take over,
// short enough that backing out of the form does not leave somebody without
// the prompt that sent them there.
const W9_FORM_CLOSE_GRACE_MS = 6_000;
const LINK_DEDUPE_WINDOW_MS = 4_000;
const BACKEND_BOOTSTRAP_TIMEOUT_MS = 20_000;
const WALLET_CREATE_TIMEOUT_MS = 30_000;
const WALLET_DISCOVERY_TIMEOUT_MS = 45_000;
const EMAIL_LOGIN_CODE_LENGTH = 6;

/**
 * The device's installation id, read and written so a broken keychain degrades
 * instead of throwing.
 *
 * Raw SecureStore here is what stuck an unsigned simulator build on "Checking
 * your locations…" forever. Without a keychain entitlement every call throws,
 * and the throw landed before /merchant-mode/status was ever requested. The
 * caller logs and moves on, so merchantModeStatus stayed null — which the setup
 * screen's readiness gate reads as "still loading", with nothing left to
 * arrive. Thirteen call sites read this id, and every one of them was one
 * keychain failure away from the same hang.
 *
 * Deliberately NOT routed through resilientPrivyStorage, despite the identical
 * shape. That adapter guards session tokens, so on a release build its fallback
 * is memory: a token is worth losing rather than writing to unencrypted disk.
 * An installation id is the opposite trade — a device identifier, hashed
 * server-side, and not a secret. Held in memory it would be minted afresh on
 * every launch, so merchant mode would re-prompt for the PIN each start and the
 * server would collect an orphan device binding per launch, with no error to
 * notice. Disk is the right answer for this value and the wrong one for that
 * one, which is why they do not share a store.
 */
async function readAppInstallationID(): Promise<string | null> {
  try {
    const stored = await SecureStore.getItemAsync(APP_INSTALLATION_ID_KEY);
    if (stored) {
      return stored;
    }
  } catch (error) {
    console.warn(
      "[installation-id] keychain unavailable on read — using fallback storage:",
      (error as Error)?.message,
    );
  }
  return AsyncStorage.getItem(APP_INSTALLATION_ID_KEY).catch(() => null);
}

async function writeAppInstallationID(value: string): Promise<void> {
  try {
    await SecureStore.setItemAsync(APP_INSTALLATION_ID_KEY, value);
    return;
  } catch (error) {
    console.warn(
      "[installation-id] keychain unavailable on write — using fallback storage:",
      (error as Error)?.message,
    );
  }
  // Failing to persist must not fail the caller. An id that lasts only this
  // session still lets merchant mode work now, which beats refusing to load.
  await AsyncStorage.setItem(APP_INSTALLATION_ID_KEY, value).catch(() => undefined);
}

async function getOrCreateAppInstallationID(): Promise<string> {
  const existing = await readAppInstallationID();
  if (existing) {
    return existing;
  }

  const nextID =
    typeof Crypto.randomUUID === "function"
      ? Crypto.randomUUID()
      : ethers.utils.hexlify(ethers.utils.randomBytes(16));
  await writeAppInstallationID(nextID);
  return nextID;
}

/** A step that ran out of time. Its message is translated, so callers test
 * the type, never the text. */
class StepTimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StepTimeoutError";
  }
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  let timeoutID: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutID = setTimeout(() => {
      reject(new StepTimeoutError(t("app.timedOutWhileTryingTo", { label })));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timeoutID) {
      clearTimeout(timeoutID);
    }
  }
}

/**
 * Whether this device is holding a live chat socket.
 *
 * Module-level because the notification handler below is registered once at
 * module scope, outside React, and has to be able to read it. The shell keeps
 * it in step with the socket's status.
 */
let socketLive = false;

export function setSocketLive(live: boolean) {
  socketLive = live;
}

/** The chat on screen, if any. Module-level for the same reason. */
let openConversationId: number | null = null;

export function setOpenConversation(conversationId: number | null) {
  openConversationId = conversationId;
}

const SHOW_NOTHING: Notifications.NotificationBehavior = {
  shouldShowBanner: false,
  shouldShowList: false,
  shouldPlaySound: false,
  shouldSetBadge: false,
};

/**
 * How a push is drawn while the app is in the FOREGROUND — this handler is not
 * consulted for one that arrives in the background, which the OS always draws.
 *
 * ── Why the banner is suppressed while the socket is live ───────────────────
 *
 * A notification reaching this device has two routes: down the chat socket,
 * which the app draws itself as an in-app banner over the title bar, and as a
 * push, which the OS draws. They are meant to be mutually exclusive — the
 * server skips the push for any device it can see holding a socket — but that
 * check is a snapshot taken before the send, so a device that connects in the
 * gap gets both, and the person sees the same notification twice: once from us
 * and once from Apple, a second or so apart.
 *
 * So while the socket is up, the in-app banner is the one that draws and the
 * system banner is suppressed. While it is down, nothing in the app would draw
 * it, so the system banner stays — which is also the pre-socket behaviour, and
 * means a notification is never silently dropped.
 *
 * The tray row is kept either way: suppressing the banner is about not showing
 * the same thing twice at the moment it arrives, not about hiding it.
 *
 * Two pushes show nothing at all. A message for the chat already on screen is
 * in front of the person, so a tray row for it would only be one more thing
 * to clear. And a badge update (push_badge.go in the backend) has nothing to
 * show; the shell sets the icon's number itself while it is open.
 */
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
    if (data.type === "badge") {
      return SHOW_NOTHING;
    }
    if (openConversationId !== null && Number(data.conversation_id) === openConversationId) {
      return SHOW_NOTHING;
    }
    return {
      shouldShowBanner: !socketLive,
      shouldShowList: true,
      shouldPlaySound: !socketLive,
      shouldSetBadge: false,
    };
  },
});

// The Reply action on chat pushes — see notificationReplies.ts.
void registerChatNotificationActions();

/**
 * A team notification handled by somebody else is cleared from this phone's
 * notification centre too, even with the app closed.
 *
 * The backend sends every recipient a silent push when one is handled
 * (push_badge.go, syncBadgeDismissing), which wakes the app in the background
 * to run this task. iOS rations silent pushes, so this is best effort; the app
 * also reconciles the tray against the live list whenever it comes forward.
 */
const BACKGROUND_NOTIFICATION_TASK = "sfluv-background-notification";
TaskManager.defineTask(BACKGROUND_NOTIFICATION_TASK, async ({ data, error }) => {
  if (error) {
    return;
  }
  const dismissal = dismissalFromPayload(data);
  if (dismissal) {
    await dismissTeamNotificationFromTray(dismissal.alertKey, dismissal.internalId);
  }
});
void Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK).catch(() => {
  // Not available in Expo Go or on a build without the background mode; the
  // foreground paths still clear the tray.
});

function blankRuntime(loading = false): RuntimeState {
  return { loading, service: null, discovery: null, error: null, loadingMessage: null };
}

function buildPublicPolicyURL(path: string, config: AppClientConfig): string {
  return `${config.appOrigin.replace(/\/+$/, "")}${path}`;
}

function resolveExpoProjectId(): string | undefined {
  const configuredProjectId = mobileConfig.expoProjectId.trim();
  if (configuredProjectId) {
    return configuredProjectId;
  }

  const fromConstants =
    Constants.easConfig?.projectId ??
    ((Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? "");
  return typeof fromConstants === "string" && fromConstants.trim().length > 0 ? fromConstants.trim() : undefined;
}

async function ensurePushNotificationChannelAsync(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("wallet-activity", {
      name: "Wallet activity",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 200, 250],
      lightColor: "#eb6c6c",
    });
  }
}

async function readPushRegistrationAsync(requestPermission: boolean): Promise<PushRegistrationResult> {
  try {
    await ensurePushNotificationChannelAsync();
  } catch {
    // Ignore Android channel errors while reading permission state.
  }

  if (!Device.isDevice) {
    return {
      token: null,
      permissionStatus: "unavailable",
      deviceRegistered: false,
      error: t("app.pushNotificationsRequireAPhysical"),
    };
  }

  const projectId = resolveExpoProjectId();
  if (!projectId) {
    return {
      token: null,
      permissionStatus: "unknown",
      deviceRegistered: false,
      error: t("app.expoProjectIdIsRequired"),
    };
  }

  try {
    let permissionStatus = normalizePushPermissionStatus((await Notifications.getPermissionsAsync()).status);
    if (requestPermission && permissionStatus !== "granted") {
      permissionStatus = normalizePushPermissionStatus((await Notifications.requestPermissionsAsync()).status);
    }

    if (permissionStatus !== "granted") {
      return {
        token: null,
        permissionStatus,
        deviceRegistered: false,
        error:
          permissionStatus === "denied"
            ? t("app.pushNotificationsAreBlockedFor")
            : t("app.notificationPermissionHasNotBeen"),
      };
    }

    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return {
      token: token.data,
      permissionStatus,
      deviceRegistered: Boolean(token.data),
      error: token.data ? undefined : t("app.unableToRegisterThisDevice"),
    };
  } catch (error) {
    return {
      token: null,
      permissionStatus: await readPushPermissionStatus(),
      deviceRegistered: false,
      error: (error as Error)?.message || t("app.unableToRegisterThisDevice2"),
    };
  }
}

function normalizePushPermissionStatus(status: string | null | undefined): PushPermissionStatus {
  if (status === "granted") {
    return "granted";
  }
  if (status === "denied") {
    return "denied";
  }
  if (status === "undetermined") {
    return "undetermined";
  }
  return "unknown";
}

async function readPushPermissionStatus(): Promise<PushPermissionStatus> {
  try {
    await ensurePushNotificationChannelAsync();
  } catch {
    // Ignore Android channel errors while checking permission state.
  }

  if (!Device.isDevice) {
    return "unavailable";
  }

  try {
    const permissions = await Notifications.getPermissionsAsync();
    return normalizePushPermissionStatus(permissions.status);
  } catch {
    return "unknown";
  }
}

async function ensurePushRegistration(): Promise<PushRegistrationResult> {
  return readPushRegistrationAsync(true);
}

async function readCurrentPushRegistration(): Promise<PushRegistrationResult> {
  return readPushRegistrationAsync(false);
}

function summarizePushRegistrations(
  registrations: PonderSubscription[],
  token?: string | null,
): {
  active?: boolean;
  preferenceEnabled?: boolean;
  deviceRegistered?: boolean;
} {
  const normalizedToken = token?.trim();
  const matches = normalizedToken
    ? registrations.filter((registration) => registration.token === normalizedToken)
    : registrations;
  const readBoolean = (field: "active" | "preferenceEnabled" | "deviceRegistered") => {
    let sawFalse = false;
    for (const registration of matches) {
      const value = registration[field];
      if (value === true) {
        return true;
      }
      if (value === false) {
        sawFalse = true;
      }
    }
    return sawFalse ? false : undefined;
  };

  return {
    active: readBoolean("active"),
    preferenceEnabled: readBoolean("preferenceEnabled"),
    deviceRegistered: readBoolean("deviceRegistered"),
  };
}

function countPushSubscriptionsForAddresses(
  registrations: PonderSubscription[],
  addresses: string[],
  token?: string | null,
): number {
  const addressSet = new Set(addresses.map((address) => address.toLowerCase()));
  const normalizedToken = token?.trim();
  const subscribedAddresses = new Set(
    registrations
      .filter((registration) => registration.type === "push")
      .filter((registration) => registration.active !== false)
      .filter((registration) => !normalizedToken || registration.token === normalizedToken)
      .map((registration) => registration.address.toLowerCase())
      .filter((address) => addressSet.has(address)),
  );
  return subscribedAddresses.size;
}

function formatDisplayBalance(raw: string, tokenDecimals: number): string {
  try {
    const normalized = raw.trim();
    if (!normalized) {
      return "0.00";
    }

    const parsed = ethers.utils.parseUnits(normalized, tokenDecimals);
    let roundedCents: ethers.BigNumber;
    if (tokenDecimals > 2) {
      const centsDivisor = ethers.BigNumber.from(10).pow(tokenDecimals - 2);
      roundedCents = parsed.add(centsDivisor.div(2)).div(centsDivisor);
    } else if (tokenDecimals === 2) {
      roundedCents = parsed;
    } else {
      const centsMultiplier = ethers.BigNumber.from(10).pow(2 - tokenDecimals);
      roundedCents = parsed.mul(centsMultiplier);
    }
    const whole = roundedCents.div(100).toString();
    const fraction = roundedCents.mod(100).toString().padStart(2, "0");
    return `${whole}.${fraction}`;
  } catch {
    return "0.00";
  }
}

function shortAddress(value: string | undefined): string {
  if (!value) return "";
  if (value.length <= 16) return value;
  return `${value.slice(0, 8)}...${value.slice(-6)}`;
}

function walletBalanceCacheKey(address: string): string {
  return `${BALANCE_CACHE_STORAGE_KEY_PREFIX}:${address.trim().toLowerCase()}`;
}

/**
 * The first page of a wallet's history, kept so Wallet and Activity open on
 * the list they showed last time rather than a spinner. Keyed by address like
 * the balance beside it, painted from the same early seed, and replaced by the
 * first poll. Deleted on sign-out.
 */
const TRANSACTION_CACHE_STORAGE_KEY_PREFIX = "sfluv-wallet:tx-cache:v1";
function walletTransactionsCacheKey(address: string): string {
  return `${TRANSACTION_CACHE_STORAGE_KEY_PREFIX}:${address.trim().toLowerCase()}`;
}

/**
 * Merchant locations, which the map, the transaction labels and the merchant
 * sheets all read. Public data — the same for everybody — so not keyed by
 * user; cached so the map opens with its pins.
 */
const PUBLIC_LOCATIONS_CACHE_KEY = "sfluv-wallet:public-locations:v1";

function linkSignature(link: SfluvAppLink): string {
  switch (link.type) {
    case "orgjoin":
      return `orgjoin:${link.token}`;
    case "verifyemail":
      return `verifyemail:${link.token}`;
    case "screen":
      return `screen:${link.screen}`;
    case "home":
      return "home";
    case "web":
      return `web:${link.href}`;
    case "pay":
      return `pay:${link.address.toLowerCase()}`;
    case "addcontact":
      return `addcontact:${link.address.toLowerCase()}`;
    case "redeem":
      return `redeem:${link.code.trim().toLowerCase()}`;
    case "request":
      return `request:${link.address.toLowerCase()}:${link.amount ?? ""}:${link.memo ?? ""}`;
    case "event":
      return `event:${link.eventId}`;
    case "merchant":
      return `merchant:${link.locationId}`;
    case "transaction":
      return `transaction:${link.txHash}`;
  }
}

function walletLabel(smartIndex: number | undefined): string {
  if (typeof smartIndex !== "number" || smartIndex < 0) {
    return t("app.wallet");
  }
  return t("app.walletN", { n: smartIndex + 1 });
}

function walletDisplayName(
  wallets: AppWallet[],
  address: string | undefined,
  smartIndex: number | undefined,
): string {
  const normalizedAddress = normalizeWalletAddress(address);
  if (normalizedAddress) {
    const matchingWallet = wallets.find((wallet) => {
      const candidateAddress = wallet.smartAddress ?? wallet.eoaAddress;
      return candidateAddress.toLowerCase() === normalizedAddress.toLowerCase();
    });
    const namedWallet = matchingWallet?.name.trim();
    if (namedWallet) {
      return namedWallet;
    }
  }
  return walletLabel(smartIndex);
}

function sortWalletsForSettings(wallets: AppWallet[]): AppWallet[] {
  return [...wallets].sort((left, right) => {
    if (left.isEoa !== right.isEoa) {
      return left.isEoa ? 1 : -1;
    }
    const leftIndex = typeof left.smartIndex === "number" ? left.smartIndex : Number.POSITIVE_INFINITY;
    const rightIndex = typeof right.smartIndex === "number" ? right.smartIndex : Number.POSITIVE_INFINITY;
    if (leftIndex !== rightIndex) {
      return leftIndex - rightIndex;
    }
    return (left.name || "").localeCompare(right.name || "", undefined, { sensitivity: "base" });
  });
}

type StoredWalletPreferences = {
  defaultWalletAddress?: string;
  hiddenWalletAddresses: string[];
};

function walletPreferencesStorageKey(userID: string): string {
  return `${WALLET_PREFERENCES_STORAGE_KEY_PREFIX}:${userID}`;
}

function normalizeWalletAddress(value: string | undefined | null): string | undefined {
  const trimmed = typeof value === "string" ? value.trim() : "";
  if (!trimmed || !ethers.utils.isAddress(trimmed)) {
    return undefined;
  }
  return ethers.utils.getAddress(trimmed);
}

function normalizeHiddenWalletAddresses(addresses: string[]): string[] {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const address of addresses) {
    const next = normalizeWalletAddress(address);
    if (!next) {
      continue;
    }
    const key = next.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    normalized.push(next);
  }
  return normalized;
}

function deriveStoredWalletPreferences(user: AppUser, wallets: AppWallet[]): StoredWalletPreferences {
  return {
    defaultWalletAddress: normalizeWalletAddress(user.primaryWalletAddress),
    hiddenWalletAddresses: normalizeHiddenWalletAddresses(
      wallets
        .filter((wallet) => !wallet.isEoa && wallet.isHidden && wallet.smartAddress)
        .map((wallet) => wallet.smartAddress ?? ""),
    ),
  };
}

function resolveCandidateKeyForAddress(
  address: string | undefined,
  candidates: RouteCandidate[],
): string | undefined {
  const normalizedAddress = normalizeWalletAddress(address);
  if (!normalizedAddress) {
    return undefined;
  }
  return candidates.find((candidate) => candidate.accountAddress.toLowerCase() === normalizedAddress.toLowerCase())?.key;
}

function resolveCandidateKeyWithPreferences({
  candidates,
  requestedCandidateKey,
  discoverySelectedCandidateKey,
  defaultWalletAddress,
  hiddenWalletAddresses,
}: {
  candidates: RouteCandidate[];
  requestedCandidateKey?: string;
  discoverySelectedCandidateKey?: string;
  defaultWalletAddress?: string;
  hiddenWalletAddresses?: string[];
}): string | undefined {
  if (candidates.length === 0) {
    return undefined;
  }

  const normalizedDefaultWallet = normalizeWalletAddress(defaultWalletAddress);
  const hiddenWalletSet = new Set(normalizeHiddenWalletAddresses(hiddenWalletAddresses ?? []).map((address) => address.toLowerCase()));
  const requestedCandidate = requestedCandidateKey
    ? candidates.find((candidate) => candidate.key === requestedCandidateKey)
    : undefined;
  if (requestedCandidate) {
    return requestedCandidate.key;
  }
  const defaultCandidate = normalizedDefaultWallet
    ? candidates.find((candidate) => candidate.accountAddress.toLowerCase() === normalizedDefaultWallet.toLowerCase())
    : undefined;
  if (defaultCandidate) {
    return defaultCandidate.key;
  }

  const visibleCandidates = candidates.filter((candidate) => !hiddenWalletSet.has(candidate.accountAddress.toLowerCase()));
  const visibleDiscoveryCandidate =
    discoverySelectedCandidateKey &&
    visibleCandidates.find((candidate) => candidate.key === discoverySelectedCandidateKey);
  if (visibleDiscoveryCandidate) {
    return visibleDiscoveryCandidate.key;
  }

  if (visibleCandidates.length > 0) {
    return visibleCandidates[0].key;
  }

  if (discoverySelectedCandidateKey) {
    const discoveryCandidate = candidates.find((candidate) => candidate.key === discoverySelectedCandidateKey);
    if (discoveryCandidate) {
      return discoveryCandidate.key;
    }
  }

  return candidates[0]?.key;
}

function eoaWalletName(walletOrder: number): string {
  return `EOA-${walletOrder + 1}`;
}

function smartWalletName(walletOrder: number, smartIndex: number, isNewAccount: boolean): string {
  if (smartIndex === 0 && isNewAccount) {
    return t("app.primaryWallet");
  }
  return `SW-${walletOrder + 1}-${smartIndex + 1}`;
}

async function ensureManagedEmbeddedWallets({
  backendClient,
  ownerAddress,
  candidates,
  isNewAccount,
}: {
  backendClient: AppBackendClient;
  ownerAddress: string;
  candidates: RouteCandidate[];
  isNewAccount: boolean;
}): Promise<{ latestWallets: AppWallet[]; deployedPrimarySmartWallet: boolean }> {
  let latestWallets = await backendClient.getWallets();
  const normalizedOwner = ethers.utils.getAddress(ownerAddress);

  const hasEOAWallet = latestWallets.some(
    (wallet) => wallet.isEoa && wallet.eoaAddress.toLowerCase() === normalizedOwner.toLowerCase(),
  );
  if (!hasEOAWallet) {
    await backendClient.addWallet({
      owner: "",
      name: eoaWalletName(0),
      isEoa: true,
      isHidden: false,
      isRedeemer: false,
      isMinter: false,
      eoaAddress: normalizedOwner,
    });
    latestWallets = await backendClient.getWallets();
  }

  const sortedCandidates = [...candidates].sort((left, right) => left.smartIndex - right.smartIndex);
  const existingSmartWallets = new Set(
    latestWallets
      .filter((wallet) => !wallet.isEoa && wallet.smartAddress && typeof wallet.smartIndex === "number")
      .map((wallet) => `${wallet.smartIndex}:${wallet.smartAddress?.toLowerCase()}`),
  );

  for (const candidate of sortedCandidates) {
    const walletKey = `${candidate.smartIndex}:${candidate.accountAddress.toLowerCase()}`;
    if (existingSmartWallets.has(walletKey)) {
      continue;
    }

    await backendClient.addWallet({
      owner: "",
      name: smartWalletName(0, candidate.smartIndex, isNewAccount),
      isEoa: false,
      isHidden: false,
      isRedeemer: false,
      isMinter: false,
      eoaAddress: normalizedOwner,
      smartAddress: candidate.accountAddress,
      smartIndex: candidate.smartIndex,
    });
    existingSmartWallets.add(walletKey);
  }

  if (sortedCandidates.length > 0) {
    latestWallets = await backendClient.getWallets();
  }

  // Do not block login on first-time smart-account deployment. The smart wallet
  // address is deterministic and can receive funds before deployment; sends can
  // deploy lazily via initCode when needed.
  return { latestWallets, deployedPrimarySmartWallet: false };
}

async function ensureDefaultPrimaryWalletAssignment(
  backendClient: AppBackendClient,
  currentUser: AppUser,
  walletList: AppWallet[],
  primaryEoaAddress: string,
): Promise<string> {
  const existingPrimaryWallet = currentUser.primaryWalletAddress?.trim();
  if (existingPrimaryWallet) {
    return existingPrimaryWallet;
  }

  const normalizedPrimaryEoa = ethers.utils.getAddress(primaryEoaAddress).toLowerCase();
  const preferredSmartWallet = walletList.find(
    (wallet) =>
      !wallet.isEoa &&
      wallet.smartIndex === 0 &&
      wallet.eoaAddress.toLowerCase() === normalizedPrimaryEoa &&
      typeof wallet.smartAddress === "string" &&
      wallet.smartAddress.trim().length > 0,
  );
  const fallbackSmartWallet = walletList.find(
    (wallet) =>
      !wallet.isEoa &&
      wallet.smartIndex === 0 &&
      typeof wallet.smartAddress === "string" &&
      wallet.smartAddress.trim().length > 0,
  );

  const nextPrimaryWallet = preferredSmartWallet?.smartAddress ?? fallbackSmartWallet?.smartAddress ?? "";
  if (!nextPrimaryWallet) {
    return "";
  }
  return backendClient.updatePrimaryWallet(nextPrimaryWallet);
}

function transactionIdentity(tx: Pick<AppTransaction, "hash" | "amount" | "from" | "to">): string {
  return `${tx.hash}:${tx.amount}:${tx.from}:${tx.to}`.toLowerCase();
}

function transactionLookupKey(tx: Pick<AppTransaction, "id" | "hash" | "amount" | "from" | "to">): string {
  const trimmedID = tx.id.trim();
  if (trimmedID) {
    return `id:${trimmedID.toLowerCase()}`;
  }
  return `identity:${transactionIdentity(tx)}`;
}

/** What `ensureUser` returns, which is what the profile cache holds. */
type AppProfileResponse = Awaited<ReturnType<AppBackendClient["ensureUser"]>>;

/**
 * Folds a fresh page of transactions into the ones already held.
 *
 * Returns `primary` ITSELF when nothing changed, and that is load-bearing: the
 * wallet and activity screens poll every two seconds, and this used to return
 * a new array — with every matched row rebuilt as a new object — on every
 * poll. A new array is a state change, so the whole app shell re-rendered every
 * two seconds on Wallet or Activity, including under an open chat, whether or
 * not a single transaction had moved. Handing back the same reference lets
 * React skip the render entirely.
 */
function mergeTransactions(primary: AppTransaction[], secondary: AppTransaction[], limit = 25): AppTransaction[] {
  const secondaryByIdentity = new Map(secondary.map((tx) => [transactionIdentity(tx), tx]));
  const merged = primary.map((tx) => {
    const secondaryTx = secondaryByIdentity.get(transactionIdentity(tx));
    if (!secondaryTx) {
      return tx;
    }
    const id = secondaryTx.id || tx.id;
    const memo = secondaryTx.memo || tx.memo;
    // Rebuilt only when something actually differs, so an unchanged row keeps
    // its identity and the equality check below can see that nothing moved.
    return id === tx.id && memo === tx.memo ? tx : { ...tx, id, memo };
  });

  const seen = new Set(merged.map((tx) => transactionIdentity(tx)));
  for (const tx of secondary) {
    const identity = transactionIdentity(tx);
    if (!seen.has(identity)) {
      merged.push(tx);
      seen.add(identity);
    }
  }

  const result = merged
    .sort((left, right) => {
      if (left.timestamp !== right.timestamp) {
        return right.timestamp - left.timestamp;
      }
      if (left.hash === right.hash) {
        return 0;
      }
      return left.hash < right.hash ? 1 : -1;
    })
    .slice(0, limit);
  return result.length === primary.length && result.every((tx, index) => tx === primary[index]) ? primary : result;
}

function hasNewTransactions(current: AppTransaction[], incoming: AppTransaction[]): boolean {
  const existingKeys = new Set(current.map((tx) => transactionLookupKey(tx)));
  return incoming.some((tx) => !existingKeys.has(transactionLookupKey(tx)));
}

function describeAppBackendIssue(error: unknown): string {
  if (error instanceof AppBackendAuthError) {
    return error.message;
  }
  if ((error as Error)?.name === "AbortError") {
    return t("app.thatRequestTimedOutCheck");
  }
  const message = (error as Error)?.message?.trim();
  if (!message) {
    return t("app.someSharedAppFeaturesCould");
  }
  return message;
}

function describeLoginIssue(error: unknown, fallback = "Unable to sign in right now."): string {
  if (error instanceof AppBackendPolicyRequiredError && error.policyStatus) {
    return t("app.privacyPolicyAcceptanceIsRequired");
  }
  if (error instanceof AppBackendAuthError) {
    return error.message;
  }
  if ((error as Error)?.name === "AbortError") {
    return t("app.aLoginRequestTimedOut");
  }
  const message = (error as Error)?.message?.trim();
  return message || fallback;
}

/**
 * Whether a failure looks like no connection: one of our own timeouts, an
 * aborted request, or the platform's untranslated network errors ("Network
 * request failed"). Decided from the error, before it becomes display text.
 */
function isConnectivityError(error: unknown): boolean {
  const name = (error as Error)?.name;
  if (name === "StepTimeoutError" || name === "AbortError") {
    return true;
  }
  return isConnectivityErrorMessage((error as Error)?.message);
}

function isConnectivityErrorMessage(message: string | null | undefined): boolean {
  if (!message) {
    return false;
  }
  const normalized = message.trim().toLowerCase();
  if (!normalized) {
    return false;
  }
  return (
    normalized.includes("timed out") ||
    normalized.includes("check your connection") ||
    normalized.includes("network request failed") ||
    normalized.includes("no internet") ||
    normalized.includes("offline") ||
    normalized.includes("unable to connect") ||
    normalized.includes("internet connection")
  );
}

/**
 * Node-side failures that are worth retrying: a non-archive RPC asked for past
 * state, a load-balanced node returning a bad response, a call that reverted
 * without a reason. The raw text is still shown, but it is jargon, so the user
 * gets a plain summary above it and an obvious way forward.
 */
function isRetryableNodeErrorMessage(message: string | null | undefined): boolean {
  if (!message) {
    return false;
  }
  const normalized = message.trim().toLowerCase();
  return (
    normalized.includes("historical state is not available") ||
    normalized.includes("processing response error") ||
    normalized.includes("missing trie node") ||
    normalized.includes("header not found") ||
    normalized.includes("reverted without a reason") ||
    normalized.includes("call revert exception") ||
    normalized.includes("bad result from backend") ||
    normalized.includes("server response") ||
    normalized.includes("could not detect network")
  );
}

function formatDeletionDateLabel(value?: string | null): string | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return new Intl.DateTimeFormat(appLocale(), {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(parsed);
}

function getDeletionFallbackDateLabel(): string {
  return (
    formatDeletionDateLabel(
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    ) || t("app.30DaysFromNow")
  );
}

function buildDeleteAccountPreviewMessage(preview: AppAccountDeletionPreview): string {
  const scheduledDate =
    formatDeletionDateLabel(preview.deleteDate) || getDeletionFallbackDateLabel();
  // Each count is its own plural phrase, joined with the language's list
  // separator, so no English pieces end up inside a translated sentence.
  const counts: Array<[string, number]> = [
    ["wallets", preview.counts.wallets],
    ["contacts", preview.counts.contacts],
    ["locations", preview.counts.locations],
    ["verifiedEmails", preview.counts.verifiedEmails],
    ["notificationSubscriptions", preview.counts.ponderSubscriptions],
    ["memos", preview.counts.memos],
  ];
  const summaryParts = counts
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => t(`app.deletion.${kind}`, { count }));

  const summary =
    summaryParts.length > 0
      ? t("app.deletion.includes", { list: summaryParts.join(t("app.deletion.listSeparator")) })
      : "";

  return t("app.yourAccountWillBeMarked", { scheduledDate, summary });
}

function getLinkedOAuthAccount(
  currentUser: unknown,
  accountType: "apple_oauth" | "google_oauth",
): {
  email?: string | null;
  subject?: string;
} | null {
  if (!currentUser || typeof currentUser !== "object") {
    return null;
  }

  const rawLinkedAccounts = Array.isArray((currentUser as { linked_accounts?: unknown[] }).linked_accounts)
    ? (currentUser as { linked_accounts: unknown[] }).linked_accounts
    : Array.isArray((currentUser as { linkedAccounts?: unknown[] }).linkedAccounts)
      ? (currentUser as { linkedAccounts: unknown[] }).linkedAccounts
      : [];

  for (const account of rawLinkedAccounts) {
    if (!account || typeof account !== "object") {
      continue;
    }
    const typedAccount = account as { type?: string; email?: string | null; subject?: string };
    if (typedAccount.type !== accountType) {
      continue;
    }
    return {
      email: typedAccount.email ?? undefined,
      subject: typedAccount.subject,
    };
  }

  return null;
}

function getLinkedAppleAccount(currentUser: unknown) {
  return getLinkedOAuthAccount(currentUser, "apple_oauth");
}

function getLinkedGoogleAccount(currentUser: unknown) {
  return getLinkedOAuthAccount(currentUser, "google_oauth");
}

function getLinkedEmailAccount(currentUser: unknown): {
  address?: string;
} | null {
  if (!currentUser || typeof currentUser !== "object") {
    return null;
  }

  const rawLinkedAccounts = Array.isArray((currentUser as { linked_accounts?: unknown[] }).linked_accounts)
    ? (currentUser as { linked_accounts: unknown[] }).linked_accounts
    : Array.isArray((currentUser as { linkedAccounts?: unknown[] }).linkedAccounts)
      ? (currentUser as { linkedAccounts: unknown[] }).linkedAccounts
      : [];

  for (const account of rawLinkedAccounts) {
    if (!account || typeof account !== "object") {
      continue;
    }
    const typedAccount = account as { type?: string; address?: string };
    if (typedAccount.type !== "email") {
      continue;
    }
    return {
      address: typedAccount.address?.trim() || undefined,
    };
  }

  return null;
}

function mergePreferences(input: unknown): AppPreferences {
  if (!input || typeof input !== "object") {
    return defaultAppPreferences;
  }

  const candidate = input as Partial<AppPreferences>;
  return {
    themePreference:
      candidate.themePreference === "light" || candidate.themePreference === "dark" || candidate.themePreference === "system"
        ? candidate.themePreference
        : defaultAppPreferences.themePreference,
    // Always on. This was the "Payment alerts" switch, which in fact turned
    // every push off for the phone; it is gone from Settings (2026-11-18, when
    // nobody had it off). Whether notifications arrive is now the phone's
    // permission alone, shown under Settings > Phone permissions. A stored
    // false is ignored so no one is left switched off with no switch to undo it.
    notificationsEnabled: true,
    hapticsEnabled:
      typeof candidate.hapticsEnabled === "boolean" ? candidate.hapticsEnabled : defaultAppPreferences.hapticsEnabled,
    defaultSendEntryMode:
      candidate.defaultSendEntryMode === "manual" || candidate.defaultSendEntryMode === "scan"
        ? candidate.defaultSendEntryMode
        : defaultAppPreferences.defaultSendEntryMode,
    showImproverPanel:
      typeof candidate.showImproverPanel === "boolean"
        ? candidate.showImproverPanel
        : defaultAppPreferences.showImproverPanel,
    // Always on. The "Show volunteer panel" switch is gone from Settings
    // (2026-11-18): turning it off by accident hid the panel with no obvious
    // way back. A stored false is ignored so nobody stays without it.
    showVolunteerPanel: true,
    languagePreference:
      typeof candidate.languagePreference === "string" && candidate.languagePreference
        ? candidate.languagePreference
        : defaultAppPreferences.languagePreference,
  };
}

function useStoredPreferences(): [AppPreferences, React.Dispatch<React.SetStateAction<AppPreferences>>, boolean] {
  const [preferences, setPreferences] = useState<AppPreferences>(defaultAppPreferences);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const loadPreferences = async () => {
      try {
        // The point to come back to after a language change, read alongside so
        // the first screen drawn is already that one (src/i18n/returnPoint).
        const [raw] = await Promise.all([AsyncStorage.getItem(PREFERENCES_STORAGE_KEY), loadReturnPoint()]);
        if (!cancelled && raw) {
          setPreferences(mergePreferences(JSON.parse(raw)));
        }
      } catch (error) {
        console.warn("Unable to load saved app preferences", error);
      } finally {
        holdDirectionCoverIfRestarted();
        if (!cancelled) {
          setPreferencesLoaded(true);
        }
      }
    };

    void loadPreferences();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!preferencesLoaded) {
      return;
    }

    AsyncStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences)).catch((error) => {
      console.warn("Unable to persist app preferences", error);
    });
  }, [preferences, preferencesLoaded]);

  // The app's language follows the saved choice, or the phone when it is "system".
  // Only once the saved preferences have loaded: before that this holds the
  // default ("system"), and applying it would switch the layout direction (and
  // restart) away from a saved right-to-left choice, then back, forever.
  useEffect(() => {
    if (!preferencesLoaded) {
      return;
    }
    applyLanguagePreference(preferences.languagePreference);
  }, [preferences.languagePreference, preferencesLoaded]);

  return [preferences, setPreferences, preferencesLoaded];
}

type DockTab = {
  key: DockTabKey;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** The raised, always-centered action button. Exactly one tab carries this. */
  center?: boolean;
  /**
   * Outstanding items behind this tab, shown on the icon. Only for a tab whose
   * notifications are counted nowhere else — see where the dock is built.
   */
  badge?: number;
};

/**
 * Five-slot dock with a raised centre action and a bubble that slides between
 * slots, morphing into a circle as it reaches the centre.
 *
 * The bubble is JS-driven rather than native-driven because width, height and
 * borderRadius all interpolate during the morph, and those are not properties
 * the native driver can animate.
 */
function BottomDock({
  tabs,
  activeKey,
  onSelect,
}: {
  tabs: DockTab[];
  activeKey: DockTabKey | null;
  onSelect: (key: DockTabKey) => void;
}) {
  const { palette, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(palette, shadows, isDark), [palette, shadows, isDark]);
  const [barHeight, setBarHeight] = useState(0);
  // Screens lift their floating buttons off the dock by however far they reach
  // below its top edge (useDockLift), so the dock says where that edge is.
  const barRef = useRef<View>(null);
  useEffect(() => () => reportDockTop(null), []);
  // Each slot reports its own laid-out position. Deriving them arithmetically
  // from the bar width drifted against Yoga's pixel rounding, and the error
  // accumulated across the row — visible as an off-centre bubble on the last tab.
  const [slots, setSlots] = useState<Array<{ x: number; width: number }>>([]);
  const measureSlot = useCallback((index: number, x: number, width: number) => {
    setSlots((current) => {
      const existing = current[index];
      if (existing && Math.abs(existing.x - x) < 0.5 && Math.abs(existing.width - width) < 0.5) {
        return current;
      }
      const next = current.slice();
      next[index] = { x, width };
      return next;
    });
  }, []);

  // -1 when the active screen has no dock slot (Settings, reached from the
  // header). The bubble then holds its position and hides rather than sliding
  // to the first tab and implying that tab is selected.
  const activeIndex = tabs.findIndex((tab) => tab.key === activeKey);
  const hasActiveSlot = activeIndex >= 0;
  const centerIndex = Math.max(
    0,
    tabs.findIndex((tab) => tab.center),
  );
  const measured = slots.length === tabs.length && slots.every(Boolean);

  const BUBBLE_PAD = 3;
  const RECT_HEIGHT = 52;
  /**
   * The dock's own border, which has to come out of the height before centring.
   *
   * `top` on an absolutely positioned child is measured from inside the border,
   * while onLayout reports the border box — so centring against the raw
   * measurement lands the indicator a couple of pixels high, which is exactly
   * how it read.
   */
  const DOCK_BORDER = 1;
  const CIRCLE = 54;
  const activeSlot = measured ? slots[activeIndex] : undefined;
  const centerSlot = measured ? slots[centerIndex] : undefined;
  const tabWidth = centerSlot?.width ?? 0;
  const rectWidth = Math.max(0, (activeSlot?.width ?? tabWidth) - BUBBLE_PAD);
  const centerX = centerSlot?.x ?? 0;

  const travel = useRef(new Animated.Value(0)).current;
  // False whenever the bubble is not currently placed on a real slot: on first
  // measure, and while a slot-less screen (Settings) or the send pane is
  // showing. The next placement then jumps rather than sliding across the bar,
  // so returning to Wallet finds the indicator already there.
  const placedRef = useRef(false);
  useEffect(() => {
    if (!activeSlot || !hasActiveSlot) {
      if (!hasActiveSlot) {
        placedRef.current = false;
      }
      return;
    }
    const target = activeSlot.x;
    if (!placedRef.current) {
      placedRef.current = true;
      travel.setValue(target);
      return;
    }
    Animated.spring(travel, {
      toValue: target,
      useNativeDriver: false,
      friction: 11,
      tension: 95,
    }).start();
  }, [activeSlot, hasActiveSlot, travel]);

  // 0 = rounded rect travelling along the bar, 1 = circle sitting on the raised
  // centre button. Morphing only over the last stretch of the approach keeps the
  // bubble reading as a bubble for most of its journey.
  const circleness = travel.interpolate({
    inputRange: [centerX - Math.max(1, tabWidth * 0.42), centerX, centerX + Math.max(1, tabWidth * 0.42)],
    outputRange: [0, 1, 0],
    extrapolate: "clamp",
  });
  const lerp = (from: number, to: number) =>
    circleness.interpolate({ inputRange: [0, 1], outputRange: [from, to] });

  const bubbleTop =
    barHeight > 0 ? Math.max(0, (barHeight - DOCK_BORDER * 2 - RECT_HEIGHT) / 2) : 3;
  const bubbleWidth = lerp(rectWidth, CIRCLE);
  const bubbleHeight = lerp(RECT_HEIGHT, CIRCLE);
  const bubbleRadius = lerp(radii.md, CIRCLE / 2);
  const bubbleRise = lerp(0, -8);
  const bubbleShift = Animated.add(travel, lerp(BUBBLE_PAD / 2, Math.max(0, (tabWidth - CIRCLE) / 2)));
  // Invisible at rest on the centre button — the raised button is its own
  // highlight — but visible the whole way there and back.
  const bubbleOpacity = circleness.interpolate({ inputRange: [0, 0.5, 0.85], outputRange: [1, 0.55, 0] });
  const centerSelected = useRef(new Animated.Value(0)).current;
  const centerIsActive = hasActiveSlot && tabs[activeIndex]?.center === true;
  useEffect(() => {
    Animated.timing(centerSelected, {
      toValue: centerIsActive ? 1 : 0,
      duration: 180,
      useNativeDriver: false,
    }).start();
  }, [centerIsActive, centerSelected]);
  const centerFill = centerSelected.interpolate({
    inputRange: [0, 1],
    outputRange: [palette.surfaceStrong, palette.primaryStrong],
  });

  return (
    <View
      ref={barRef}
      style={styles.bottomDock}
      onLayout={(event) => {
        setBarHeight(event.nativeEvent.layout.height);
        barRef.current?.measureInWindow((_x, y, _width, height) => {
          if (height) {
            reportDockTop(y);
          }
        });
      }}
    >
      <View pointerEvents="none" style={styles.bottomDockGlassLayer} />
      <View pointerEvents="none" style={styles.bottomDockGlassSheen} />
      {measured ? (
        // Slot positions are measured from the left edge in every language, so
        // the bubble lives in a left-to-right layer; otherwise in Arabic its
        // left: 0 becomes right: 0 and it slides off the end of the bar.
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { direction: "ltr" }]}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.dockBubble,
            {
              top: bubbleTop,
              width: bubbleWidth,
              height: bubbleHeight,
              borderRadius: bubbleRadius,
              opacity: hasActiveSlot ? bubbleOpacity : 0,
              transform: [{ translateX: bubbleShift }, { translateY: bubbleRise }],
            },
          ]}
        />
        </View>
      ) : null}

      {tabs.map((tab, index) => {
        const active = tab.key === activeKey;
        const onSlotLayout = (event: LayoutChangeEvent) =>
          measureSlot(index, event.nativeEvent.layout.x, event.nativeEvent.layout.width);
        if (tab.center) {
          return (
            <Pressable
              key={tab.key}
              onLayout={onSlotLayout}
              style={styles.dockTab}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              onPress={() => onSelect(tab.key)}
            >
              <Animated.View
                style={[
                  styles.dockCenterButton,
                  { backgroundColor: centerFill },
                ]}
              >
                <Ionicons name={tab.icon} size={24} color={active ? palette.white : palette.textMuted} />
              </Animated.View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={chromeLabel.minimumFontScale}
                maxFontSizeMultiplier={chromeLabel.maxFontSizeMultiplier}
                style={[styles.bottomTabText, active ? styles.bottomTabTextActive : undefined]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        }
        return (
          <Pressable
            key={tab.key}
            onLayout={onSlotLayout}
            style={styles.dockTab}
            accessibilityRole="button"
            accessibilityLabel={
              tab.badge && tab.badge > 0 ? `${tab.label}, ${tab.badge} unread` : tab.label
            }
            onPress={() => onSelect(tab.key)}
          >
            <View>
              <Ionicons
                name={tab.icon}
                size={20}
                color={active ? palette.primaryStrong : palette.textMuted}
              />
              {tab.badge && tab.badge > 0 ? (
                <View style={styles.dockBadge}>
                  <Text style={styles.dockBadgeText} maxFontSizeMultiplier={chromeLabel.maxFontSizeMultiplier} numberOfLines={1}>
                    {tab.badge > 9 ? "9+" : tab.badge}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={chromeLabel.minimumFontScale}
              maxFontSizeMultiplier={chromeLabel.maxFontSizeMultiplier}
              style={[styles.bottomTabText, active ? styles.bottomTabTextActive : undefined]}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function WalletAppShell({
  clientConfig,
  runtime,
  selectedCandidateKey,
  onSelectCandidate,
  onLogout,
  backendClient,
  backendBootstrapReady,
  walletPreferences,
  onWalletPreferencesSync,
  pendingLinkIntent,
  onConsumePendingLink,
  onOpenAppLink,
  preferences,
  preferencesLoaded,
  onUpdatePreferences,
  appleLinked,
  appleLinkedEmail,
  appleLinkBusy,
  appleLinkMessage,
  appleCanDisconnect,
  appleDisconnectDisabledReason,
  onLinkApple,
  onDisconnectApple,
  googleLinked,
  googleLinkedEmail,
  googleActionBusy,
  googleMessage,
  googleCanDisconnect,
  googleDisconnectDisabledReason,
  onLinkGoogle,
  onDisconnectGoogle,
  onRetryConnection,
  showRecoveryFundsNotice,
  onDismissRecoveryFundsNotice,
  onPolicyRequired,
  getAccessToken,
}: {
  clientConfig: AppClientConfig;
  runtime: RuntimeState;
  selectedCandidateKey?: string;
  onSelectCandidate: (key: string) => void;
  onLogout?: () => void;
  backendClient?: AppBackendClient | null;
  backendBootstrapReady: boolean;
  /**
   * The session token, for the realtime socket.
   *
   * Passed rather than taken from the backend client because the socket is not
   * an HTTP request: it presents the token itself, in its first frame, and the
   * client's own getter is private to it. See the backend's Serve for why the
   * credential travels that way.
   */
  getAccessToken: () => Promise<string | null>;
  walletPreferences: StoredWalletPreferences;
  onWalletPreferencesSync: (user: AppUser, wallets: AppWallet[]) => void;
  pendingLinkIntent: PendingLinkIntent | null;
  onConsumePendingLink: () => void;
  /** Routes a link on the app's own domain in-app. False for any other URL. */
  onOpenAppLink: (url: string) => boolean;
  preferences: AppPreferences;
  preferencesLoaded: boolean;
  onUpdatePreferences: (next: AppPreferences) => void;
  appleLinked: boolean;
  appleLinkedEmail?: string;
  appleLinkBusy: boolean;
  appleLinkMessage?: string | null;
  appleCanDisconnect: boolean;
  appleDisconnectDisabledReason?: string | null;
  onLinkApple?: () => void;
  onDisconnectApple?: () => void;
  googleLinked: boolean;
  googleLinkedEmail?: string;
  googleActionBusy: boolean;
  googleMessage?: string | null;
  googleCanDisconnect: boolean;
  googleDisconnectDisabledReason?: string | null;
  onLinkGoogle?: () => void;
  onDisconnectGoogle?: () => void;
  onRetryConnection?: () => void;
  showRecoveryFundsNotice: boolean;
  onDismissRecoveryFundsNotice: () => void;
  onPolicyRequired?: (status: AppUserPolicyStatus) => void;
}) {
  return (
    <WalletAppShellContent
      clientConfig={clientConfig}
      runtime={runtime}
      selectedCandidateKey={selectedCandidateKey}
      onSelectCandidate={onSelectCandidate}
      onLogout={onLogout}
      backendClient={backendClient}
      backendBootstrapReady={backendBootstrapReady}
      getAccessToken={getAccessToken}
      walletPreferences={walletPreferences}
      onWalletPreferencesSync={onWalletPreferencesSync}
      pendingLinkIntent={pendingLinkIntent}
      onConsumePendingLink={onConsumePendingLink}
      onOpenAppLink={onOpenAppLink}
      preferences={preferences}
      preferencesLoaded={preferencesLoaded}
      onUpdatePreferences={onUpdatePreferences}
      appleLinked={appleLinked}
      appleLinkedEmail={appleLinkedEmail}
      appleLinkBusy={appleLinkBusy}
      appleLinkMessage={appleLinkMessage}
      appleCanDisconnect={appleCanDisconnect}
      appleDisconnectDisabledReason={appleDisconnectDisabledReason}
      onLinkApple={onLinkApple}
      onDisconnectApple={onDisconnectApple}
      googleLinked={googleLinked}
      googleLinkedEmail={googleLinkedEmail}
      googleActionBusy={googleActionBusy}
      googleMessage={googleMessage}
      googleCanDisconnect={googleCanDisconnect}
      googleDisconnectDisabledReason={googleDisconnectDisabledReason}
      onLinkGoogle={onLinkGoogle}
      onDisconnectGoogle={onDisconnectGoogle}
      onRetryConnection={onRetryConnection}
      showRecoveryFundsNotice={showRecoveryFundsNotice}
      onDismissRecoveryFundsNotice={onDismissRecoveryFundsNotice}
      onPolicyRequired={onPolicyRequired}
    />
  );
}

// How long a till may sit unused before it asks which counter it is on again.
// A device left in a drawer for a week should not silently wake up live.
const MERCHANT_LOCATION_RECONFIRM_MS = 3 * 24 * 60 * 60 * 1000;

function WalletAppShellContent({
  clientConfig,
  runtime,
  selectedCandidateKey,
  onSelectCandidate,
  onLogout,
  backendClient,
  backendBootstrapReady,
  walletPreferences,
  onWalletPreferencesSync,
  pendingLinkIntent,
  onConsumePendingLink,
  onOpenAppLink,
  preferences,
  preferencesLoaded,
  onUpdatePreferences,
  appleLinked,
  appleLinkedEmail,
  appleLinkBusy,
  appleLinkMessage,
  appleCanDisconnect,
  appleDisconnectDisabledReason,
  onLinkApple,
  onDisconnectApple,
  googleLinked,
  googleLinkedEmail,
  googleActionBusy,
  googleMessage,
  googleCanDisconnect,
  googleDisconnectDisabledReason,
  onLinkGoogle,
  onDisconnectGoogle,
  onRetryConnection,
  showRecoveryFundsNotice,
  onDismissRecoveryFundsNotice,
  onPolicyRequired,
  getAccessToken,
}: {
  clientConfig: AppClientConfig;
  runtime: RuntimeState;
  selectedCandidateKey?: string;
  onSelectCandidate: (key: string) => void;
  onLogout?: () => void;
  backendClient?: AppBackendClient | null;
  backendBootstrapReady: boolean;
  /** The session token, for the realtime socket. See WalletAppShell. */
  getAccessToken: () => Promise<string | null>;
  walletPreferences: StoredWalletPreferences;
  onWalletPreferencesSync: (user: AppUser, wallets: AppWallet[]) => void;
  pendingLinkIntent: PendingLinkIntent | null;
  onConsumePendingLink: () => void;
  onOpenAppLink: (url: string) => boolean;
  preferences: AppPreferences;
  preferencesLoaded: boolean;
  onUpdatePreferences: (next: AppPreferences) => void;
  appleLinked: boolean;
  appleLinkedEmail?: string;
  appleLinkBusy: boolean;
  appleLinkMessage?: string | null;
  appleCanDisconnect: boolean;
  appleDisconnectDisabledReason?: string | null;
  onLinkApple?: () => void;
  onDisconnectApple?: () => void;
  googleLinked: boolean;
  googleLinkedEmail?: string;
  googleActionBusy: boolean;
  googleMessage?: string | null;
  googleCanDisconnect: boolean;
  googleDisconnectDisabledReason?: string | null;
  onLinkGoogle?: () => void;
  onDisconnectGoogle?: () => void;
  onRetryConnection?: () => void;
  showRecoveryFundsNotice: boolean;
  onDismissRecoveryFundsNotice: () => void;
  onPolicyRequired?: (status: AppUserPolicyStatus) => void;
}) {
  const { palette, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(palette, shadows, isDark), [palette, shadows, isDark]);
  // Back where they were after a language change (see src/i18n/returnPoint).
  const [tab, setTab] = useState<Tab>(() => (peekReturnPoint()?.tab as Tab | undefined) ?? "wallet");
  useEffect(() => {
    if (peekReturnPoint()) {
      return;
    }
    // After a restart (right-to-left switch) the point is only in storage.
    void loadReturnPoint().then((point) => {
      if (point?.tab) {
        setTab(point.tab as Tab);
      }
    });
  }, []);
  // Every screen change goes into the trail a Sentry issue carries.
  useEffect(() => {
    recordStep("navigation", `tab: ${tab}`);
  }, [tab]);
  const [walletPane, setWalletPane] = useState<WalletPane>("home");
  const walletPaneSlideDistance = Dimensions.get("window").width;
  const walletPaneTranslateX = useRef(new Animated.Value(walletPaneSlideDistance)).current;
  const walletPaneTranslateXValueRef = useRef(walletPaneSlideDistance);
  const previousWalletPaneRef = useRef<WalletPane>("home");
  const walletPaneAnimatingRef = useRef(false);
  const walletPaneAnimationIDRef = useRef(0);
  const [smartAddress, setSmartAddress] = useState("");
  /**
   * The address whose cached balance or history is on screen before discovery
   * finishes.
   * Discovery arriving with the SAME address is not a change of wallet, and
   * must not wipe the list it is about to refresh.
   */
  const seededTransactionsAddressRef = useRef<string | null>(null);
  const [smartBalance, setSmartBalance] = useState("...");
  const [walletTransactions, setWalletTransactions] = useState<AppTransaction[]>([]);
  const [activityTransactions, setActivityTransactions] = useState<AppTransaction[]>([]);
  const [walletTransactionsLoaded, setWalletTransactionsLoaded] = useState(false);
  const [activityTransactionsLoaded, setActivityTransactionsLoaded] = useState(false);
  // The payment a tapped notification was about, for Activity to open.
  const [activityFocusHash, setActivityFocusHash] = useState<string | null>(null);
  const clearActivityFocus = useCallback(() => setActivityFocusHash(null), []);
  // Leaving Activity drops it, so a payment that never showed up (say, on the
  // other wallet) does not pop open on some later visit.
  useEffect(() => {
    if (tab !== "activity") {
      setActivityFocusHash(null);
    }
  }, [tab]);
  // The last profile the server returned, if it was this person's — see
  // profileCache.ts. Read once, at mount, to seed the state below so the shell
  // draws the person's own app on its first frame; loadAppProfile replaces all
  // of it when the live profile lands.
  const bootProfile = useRef(cachedProfile<AppProfileResponse>()).current;
  const [contacts, setContacts] = useState<AppContact[]>(() => bootProfile?.contacts ?? []);
  // Every surface that draws a person uses the picture you gave them as a
  // contact; see contactOverrides.ts.
  useEffect(() => {
    publishContactOverrides(contacts);
  }, [contacts]);
  const [locations, setLocations] = useState<AppLocation[]>([]);
  // The merchants anyone may see. `locations` also carries those still in
  // setup, which the payment screen offers only as the nearest and the
  // transaction labels name, and which the map and bulletin never show.
  const listedLocations = useMemo(() => locations.filter((location) => !location.inSetup), [locations]);
  const [ownedLocations, setOwnedLocations] = useState<AppOwnedLocation[]>(() => bootProfile?.locations ?? []);
  const [backendWallets, setBackendWallets] = useState<AppWallet[]>(() => bootProfile?.wallets ?? []);
  const [merchantLabelsByAddress, setMerchantLabelsByAddress] = useState<Record<string, string>>({});
  const [appUser, setAppUser] = useState<AppUser | null>(() => bootProfile?.user ?? null);
  const [appImprover, setAppImprover] = useState<AppImprover | null>(() => bootProfile?.improver ?? null);
  /**
   * Whether the profile on screen has been confirmed by the server this
   * session. False while it is the cached copy; the top-bar spinner stays up
   * until it is true, so a cached profile is never presented as current.
   */
  const [profileFresh, setProfileFresh] = useState(false);
  const [improverRouteRequest, setImproverRouteRequest] = useState<{
    section: "workflows" | "credentials";
    nonce: number;
  }>({ section: "workflows", nonce: 0 });
  const [volunteerRouteRequest, setVolunteerRouteRequest] = useState<{
    eventId: string | null;
    nonce: number;
    /** Open the event's waiver-signing sheet once it loads. */
    signWaivers?: boolean;
  }>({ eventId: null, nonce: 0 });
  // Opening Messages at a particular thread (from a Bulletin post, a push, or
  // after paying in a chat) goes through a nonce, like the volunteer panel.
  const [messagesRouteRequest, setMessagesRouteRequest] = useState<{
    conversationId: number | null;
    nonce: number;
  }>({ conversationId: null, nonce: 0 });
  // Set while the send screen is open for a payment started in a chat, so the
  // finished transfer can be added to that conversation.
  const pendingChatPaymentRef = useRef<{ conversationId: number; recipient: string } | null>(null);
  const chatPaymentSentRef = useRef(false);

  // ── Chat routes ───────────────────────────────────────────────────────────
  //
  // A conversation, its info screen, the new-message picker and a contact card
  // are SCREENS now, not modals, so the shell has to own which one is up — it
  // is the shell that hides the top bar and the dock for them. Each is a
  // separate piece of state rather than one "route" union because they stack:
  // a chat can be open behind its info screen, which can be open behind the
  // add-people picker, and backing out of each should land on the one below.
  const [chatRoute, setChatRoute] = useState<{
    conversationId: number;
    /**
     * False when the chat was reached from a notification. Somebody who tapped
     * a message came to READ it, and opening the keyboard over what they came
     * to read is the wrong greeting.
     */
    autoFocus: boolean;
    /** The message a tapped push was about — see ChatScreen's catching-up state. */
    expectMessageId?: number;
    /** The push's title, for the header before the thread has loaded. */
    placeholderTitle?: string;
  } | null>(null);
  /** A conversation push tapped before beta access was known; opened once it is. */
  const pendingConversationRef = useRef<{ conversationId: number; messageId?: number; title?: string } | null>(
    null,
  );
  const [chatInfoRoute, setChatInfoRoute] = useState<Conversation | null>(null);
  // A message to scroll the open thread to, from a search result in Chat Info.
  const [chatJump, setChatJump] = useState<{ conversationId: number; messageId: number; nonce: number } | null>(null);
  const [newMessageRoute, setNewMessageRoute] = useState<{
    mode: "choose" | "group" | "add";
    conversationId?: number;
  } | null>(null);
  const [contactDetailRoute, setContactDetailRoute] = useState<AppContact | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTarget | null>(null);
  /**
   * An opening line to prefill the composer with, used once.
   *
   * Set when a staff member presses "Message" on a support alert: the ticket
   * card is already in the thread, and this is the sentence they edit before
   * sending. Deliberately a draft and not a sent message — the card says we
   * have the request; what we say about it should be a person's words.
   */
  const [supportReplyDraft, setSupportReplyDraft] = useState<string | null>(null);
  const [contactSupportOpen, setContactSupportOpen] = useState(false);
  // ── In-app banner state ───────────────────────────────────────────────────
  //
  // This lives here, in the shell, and not on any screen: a banner is about the
  // app, not about the tab you happen to be on. Tabs are state in this
  // component rather than mounted/unmounted routes, so a banner that is still
  // on its way out survives a tab change instead of being re-mounted and
  // replayed by the new tab.
  const [banner, setBanner] = useState<BannerNotification | null>(null);
  /**
   * Ids that have already had their banner.
   *
   * The second half of the retrigger fix. The first was identity churn in the
   * component (see InAppBanner), but an event can also genuinely arrive twice:
   * the socket reconnects and the server re-sends, or a push lands at the same
   * moment as the socket frame for the same message. Showing the same message
   * twice is wrong either way, so the id is the gate and the banner is drawn at
   * most once per distinct notification.
   *
   * Capped because this is a set that only ever grows, and a long session on a
   * busy account would otherwise hold every id it had ever seen.
   */
  const bannerSeenRef = useRef<string[]>([]);
  const showBanner = useCallback((next: BannerNotification) => {
    if (bannerSeenRef.current.includes(next.id)) {
      return;
    }
    bannerSeenRef.current = [...bannerSeenRef.current.slice(-199), next.id];
    setBanner(next);
  }, []);
  /**
   * Stable, so the banner's own effect does not re-run on every shell render.
   * An inline arrow here was the direct cause of banners replaying their entry
   * animation several times for one notification.
   */
  const dismissBanner = useCallback((id: string) => {
    setBanner((current) => (current?.id === id ? null : current));
  }, []);
  /**
   * A transaction opened from a chat card.
   *
   * The shell's own copy of the sheet the wallet and Activity already use: a
   * chat is reachable from any tab, so the sheet cannot live on one of them.
   * Same component, same payload builder — this is a third entrance, not a
   * third implementation.
   */
  const [chatTransaction, setChatTransaction] = useState<TransactionDetailPayload | null>(null);
  /** A merchant opened from a chat card, shown on the map's own sheet. */
  const [mapFocusLocationId, setMapFocusLocationId] = useState<number | null>(null);
  // Whether the profile gate has been put up this session, and where to send
  // somebody who declines it.
  const [profileGateOpen, setProfileGateOpen] = useState(false);
  const [profileExists, setProfileExists] = useState<boolean | null>(null);
  const profileGateAskedRef = useRef(false);
  const tabBeforeChatRef = useRef<Tab>("wallet");
  const [volunteerReminderPreferences, setVolunteerReminderPreferences] =
    useState<AppVolunteerReminderPreferences | null>(null);
  const [improverNotifications, setImproverNotifications] = useState<AppImproverNotificationFeed | null>(null);
  const [improverCredentialTypes, setImproverCredentialTypes] = useState<AppGlobalCredentialType[]>([]);
  const [improverCredentialRequests, setImproverCredentialRequests] = useState<AppCredentialRequest[]>([]);
  const [improverCredentialRequestsLoading, setImproverCredentialRequestsLoading] = useState(false);
  const [merchantModeInstallationID, setMerchantModeInstallationID] = useState<string | null>(null);
  const [merchantModeStatus, setMerchantModeStatus] = useState<AppMerchantModeStatus | null>(null);
  const [merchantToday, setMerchantToday] = useState<MerchantToday | null>(null);
  const [merchantTodayLoading, setMerchantTodayLoading] = useState(false);
  const [merchantTodayRefreshing, setMerchantTodayRefreshing] = useState(false);
  const [paymentReceipt, setPaymentReceipt] = useState<PaymentReceipt | null>(null);
  const [merchantModeBusy, setMerchantModeBusy] = useState(false);
  // Whether the Location Approval Form is open over the merchant gate screen.
  // Only reachable from that screen, which is only reachable by a merchant
  // account with nothing listed — so the form has exactly one entrance.
  const [merchantApplicationOpen, setMerchantApplicationOpen] = useState(false);
  const [merchantModeMessage, setMerchantModeMessage] = useState<string | null>(null);
  const [merchantModeExitPin, setMerchantModeExitPin] = useState("");
  const [merchantModeExitPinVisible, setMerchantModeExitPinVisible] = useState(false);
  const [merchantModeExitOpen, setMerchantModeExitOpen] = useState(false);
  const [merchantModeExitError, setMerchantModeExitError] = useState<string | null>(null);
  const [merchantModeLocations, setMerchantModeLocations] = useState<AppMerchantModeLocation[]>([]);
  // An empty list before the first fetch answers and an empty list after it are
  // different situations: the second one means nothing is approved yet, and the
  // setup screen has to be able to say so instead of implying it.
  const [merchantModeLocationsLoaded, setMerchantModeLocationsLoaded] = useState(false);
  const [merchantLocationChooserOpen, setMerchantLocationChooserOpen] = useState(false);
  // The shop a switch is heading for, held while the PIN is asked for.
  const [merchantSwitchLocationID, setMerchantSwitchLocationID] = useState<number | null>(null);
  const [merchantSwitchPin, setMerchantSwitchPin] = useState("");
  const [merchantSwitchPinVisible, setMerchantSwitchPinVisible] = useState(false);
  const [merchantSwitchError, setMerchantSwitchError] = useState<string | null>(null);
  // Shown once when the server has thrown this device out of merchant mode.
  const [merchantForcedExitNotice, setMerchantForcedExitNotice] = useState<string | null>(null);
  const [w9Status, setW9Status] = useState<AppW9Status | null>(null);
  const [w9Busy, setW9Busy] = useState(false);
  // Dismissing a tier is recorded on the backend, but that record does not come
  // back until the next poll — and for the blocked tier it deliberately never
  // sticks. This holds the dismissal in the meantime, and is cleared on
  // foreground so a blocked person is asked again.
  const [w9TierDismissed, setW9TierDismissed] = useState<AppW9Tier | null>(null);
  // Set when someone explicitly asks to see the form, which right now means
  // tapping the W-9 notification. That request outranks both the stored
  // acknowledgement and this session's dismissal: the tier modal is the only
  // screen carrying the form link, so honouring "seen once" here would leave
  // the tap with nowhere to go and the notification permanently inert.
  const [w9TierRequested, setW9TierRequested] = useState(false);
  // What was on hold when the form was opened, so the confirmation can say how
  // much came back. Read before rather than after: by the time the filing
  // clears the escrow has already been released and the figure is zero.
  const [w9Released, setW9Released] = useState<string | null>(null);
  // The last figure seen while money was still held, and whether the filing was
  // already cleared on the previous read.
  const w9HeldBeforeClearingRef = useRef("");
  const w9WasClearedRef = useRef<boolean | null>(null);
  // Set when somebody opens the form from here, and the reason this no longer
  // depends on catching a transition.
  //
  // Inferring "they just filed" from a false→true change means being awake for
  // the change. Opening the form backgrounds the app for as long as it takes to
  // fill in a tax form, and on the way back a foreground refresh, a resumed
  // poll and an acknowledgement all set the status within a tick of each other.
  // Miss the edge and the confirmation is simply never shown — which is what
  // happened on the first real filing, on the one screen that tells somebody
  // their money is coming back.
  //
  // State rather than a ref: it has to survive re-renders and take part in the
  // effect's dependencies, so that a filing already cleared by the time this is
  // set still counts.
  const [w9AwaitingConfirmation, setW9AwaitingConfirmation] = useState(false);
  // True while the tax form is on screen, and briefly after it closes — long
  // enough for a completion to come back, short enough that somebody who backed
  // out is not left staring at a screen that has stopped asking them for
  // anything.
  const [w9FormOpen, setW9FormOpen] = useState(false);
  const [storedPushToken, setStoredPushToken] = useState<string | null>(null);
  const [storedPushTokenLoaded, setStoredPushTokenLoaded] = useState(false);
  const [backendPushPreferenceEnabled, setBackendPushPreferenceEnabled] = useState<boolean | null>(null);
  const [pushDeviceStateChecked, setPushDeviceStateChecked] = useState(false);
  const [pushSyncState, setPushSyncState] = useState<PushSyncState>({
    permissionStatus: "unknown",
    syncState: "idle",
    addressCount: 0,
    subscribedCount: 0,
    token: null,
    message: null,
  });
  const [accountDeletionBusy, setAccountDeletionBusy] = useState(false);
  const [accountDeletionMessage, setAccountDeletionMessage] = useState<string | null>(null);
  const [pushSyncRequestVersion, setPushSyncRequestVersion] = useState(0);
  const [pushDeviceSyncRequestVersion, setPushDeviceSyncRequestVersion] = useState(0);
  const [refreshingHome, setRefreshingHome] = useState(false);
  const [refreshingActivity, setRefreshingActivity] = useState(false);
  const [loadingMoreActivity, setLoadingMoreActivity] = useState(false);
  const [activityPageCount, setActivityPageCount] = useState(1);
  const [activityHasMore, setActivityHasMore] = useState(true);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [showWalletChooser, setShowWalletChooser] = useState(false);
  const [showParticipateMenu, setShowParticipateMenu] = useState(false);
  // Incremented to ask the map to recentre; see MapScreen's recenterNonce.
  const [mapRecenterNonce, setMapRecenterNonce] = useState(0);
  const [merchantMapViewMode, setMerchantMapViewMode] = useState<"map" | "list">("map");
  const [pendingContactAddress, setPendingContactAddress] = useState<string | null>(null);
  const [sendDraft, setSendDraft] = useState<SendDraft | null>(null);
  const [sendReturnTab, setSendReturnTab] = useState<Tab | null>(null);
  const [walletPaneBackSwipeEnabled, setWalletPaneBackSwipeEnabled] = useState(true);
  const [redeemFlow, setRedeemFlow] = useState<RedeemFlowState | null>(null);
  // The event survey being taken: the third scan of a redeemed code.
  const [eventSurvey, setEventSurvey] = useState<AppEventSurvey | null>(null);
  // Ticks while a redemption is in flight, so the waiting copy can move on.
  const [redeemClock, setRedeemClock] = useState(() => Date.now());
  const [toast, setToast] = useState<ToastState | null>(null);
  // Stable for the life of the shell. It is handed to nearly every screen as
  // onToast, and as a plain function it was a new identity on every shell
  // render — so every effect a screen keyed on it re-ran with each balance
  // poll, socket frame and tab change. It only touches a state setter, which
  // never changes.
  const showToast = useCallback((message: string, tone: ToastState["tone"] = "info") => {
    setToast({
      id: Date.now(),
      tone,
      message,
    });
  }, []);
  // Toasts sit just above the dock, wherever the dock is on this phone. The
  // fixed offset they used put an error under the dock on a Home-button iPhone.
  const dockTop = useDockTop();
  const walletSurfaceRequestRef = useRef(0);
  const appIsActiveRef = useRef(AppState.currentState === "active");
  const transferRefreshTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backendAuthFailureHandledRef = useRef(false);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runtimeServiceRef = useRef<SmartWalletService | null>(runtime.service);
  const pendingPushPreferenceChangeRef = useRef<"enable" | "disable" | null>(null);
  const handledPushSyncRequestVersionRef = useRef(0);
  const initialPushActivationRequestedRef = useRef(false);
  const smartAddressRef = useRef(smartAddress);
  const handledPendingLinkIdRef = useRef<number | null>(null);
  const walletTransactionsRef = useRef<AppTransaction[]>(walletTransactions);
  const activityTransactionsRef = useRef<AppTransaction[]>(activityTransactions);
  const walletPaneGestureMaxXRef = useRef(0);
  const walletPaneGestureActiveRef = useRef(false);
  const walletOverlayPane: OverlayWalletPane | null = walletPane === "home" ? null : walletPane;
  const runtimeOffline = Boolean(runtime.offline) || isConnectivityErrorMessage(runtime.error);
  const runtimeNodeIssue = isRetryableNodeErrorMessage(runtime.error);

  const setWalletPaneTranslateX = React.useCallback(
    (value: number) => {
      const nextValue = Math.max(0, Math.min(value, walletPaneSlideDistance));
      walletPaneTranslateXValueRef.current = nextValue;
      walletPaneTranslateX.setValue(nextValue);
      return nextValue;
    },
    [walletPaneSlideDistance, walletPaneTranslateX],
  );

  const resetWalletPanePosition = React.useCallback(() => {
    walletPaneAnimationIDRef.current += 1;
    walletPaneTranslateX.stopAnimation();
    setWalletPaneTranslateX(walletPaneSlideDistance);
    walletPaneAnimatingRef.current = false;
    walletPaneGestureActiveRef.current = false;
    walletPaneGestureMaxXRef.current = 0;
  }, [setWalletPaneTranslateX, walletPaneSlideDistance, walletPaneTranslateX]);

  const closeWalletPaneToWallet = React.useCallback((fromValue?: number) => {
    if (walletPane === "home") {
      return;
    }

    const returnTab = walletPane === "send" ? sendReturnTab : null;
    if (walletPane === "send") {
      // Backing out of send drops any chat link, so a later wallet send to the
      // same person isn't attached to that chat.
      pendingChatPaymentRef.current = null;
      chatPaymentSentRef.current = false;
    }
    const animationID = walletPaneAnimationIDRef.current + 1;
    walletPaneAnimationIDRef.current = animationID;
    walletPaneGestureActiveRef.current = false;
    walletPaneGestureMaxXRef.current = 0;
    walletPaneAnimatingRef.current = true;
    setWalletPaneTranslateX(typeof fromValue === "number" ? fromValue : walletPaneTranslateXValueRef.current);
    Animated.timing(walletPaneTranslateX, {
      toValue: walletPaneSlideDistance,
      duration: 220,
      useNativeDriver: true,
    }).start(() => {
      if (walletPaneAnimationIDRef.current !== animationID) {
        return;
      }
      setWalletPaneTranslateX(walletPaneSlideDistance);
      setSendReturnTab(null);
      setWalletPane("home");
      setTab(returnTab ?? "wallet");
      walletPaneAnimatingRef.current = false;
    });
  }, [sendReturnTab, setWalletPaneTranslateX, walletPane, walletPaneSlideDistance, walletPaneTranslateX]);

  const resetWalletPaneSwipe = React.useCallback(
    (fromValue?: number) => {
      if (walletPane === "home") {
        resetWalletPanePosition();
        return;
      }

      const animationID = walletPaneAnimationIDRef.current + 1;
      walletPaneAnimationIDRef.current = animationID;
      walletPaneGestureActiveRef.current = false;
      walletPaneGestureMaxXRef.current = 0;
      walletPaneAnimatingRef.current = true;
      setWalletPaneTranslateX(typeof fromValue === "number" ? fromValue : walletPaneTranslateXValueRef.current);
      Animated.spring(walletPaneTranslateX, {
        toValue: 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 220,
        mass: 0.9,
      }).start(() => {
        if (walletPaneAnimationIDRef.current !== animationID) {
          return;
        }
        setWalletPaneTranslateX(0);
        walletPaneAnimatingRef.current = false;
      });
    },
    [resetWalletPanePosition, setWalletPaneTranslateX, walletPane, walletPaneTranslateX],
  );

  const finishWalletPaneSwipe = React.useCallback(
    (currentValue: number, velocityX = 0) => {
      const clampedValue = setWalletPaneTranslateX(currentValue);
      const maxValue = Math.max(walletPaneGestureMaxXRef.current, clampedValue);
      walletPaneGestureActiveRef.current = false;
      walletPaneGestureMaxXRef.current = 0;
      if (maxValue >= walletPaneSlideDistance * 0.25 || velocityX > 1.05) {
        closeWalletPaneToWallet(clampedValue);
        return;
      }
      resetWalletPaneSwipe(clampedValue);
    },
    [closeWalletPaneToWallet, resetWalletPaneSwipe, setWalletPaneTranslateX, walletPaneSlideDistance],
  );

  const walletPanePanResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          walletOverlayPane !== null &&
          walletPaneBackSwipeEnabled &&
          !walletPaneAnimatingRef.current &&
          // From the leading edge, toward the trailing one: the left edge
          // rightwards, or in Arabic the right edge leftwards.
          (dirSign() > 0 ? gesture.x0 <= 28 : gesture.x0 >= walletPaneSlideDistance - 28) &&
          gesture.dx * dirSign() > 10 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: () => {
          walletPaneAnimationIDRef.current += 1;
          walletPaneTranslateX.stopAnimation();
          walletPaneGestureActiveRef.current = true;
          walletPaneGestureMaxXRef.current = 0;
        },
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, gesture) => {
          const currentValue = Math.max(0, Math.min(gesture.dx * dirSign(), walletPaneSlideDistance));
          walletPaneGestureMaxXRef.current = Math.max(walletPaneGestureMaxXRef.current, currentValue);
          setWalletPaneTranslateX(currentValue);
        },
        onPanResponderRelease: (_, gesture) => {
          const currentValue = Math.max(0, Math.min(gesture.dx * dirSign(), walletPaneSlideDistance));
          finishWalletPaneSwipe(currentValue, gesture.vx * dirSign());
        },
        onPanResponderTerminate: () => {
          finishWalletPaneSwipe(walletPaneTranslateXValueRef.current);
        },
        onPanResponderReject: () => {
          if (walletPaneGestureActiveRef.current) {
            finishWalletPaneSwipe(walletPaneTranslateXValueRef.current);
          }
        },
        onShouldBlockNativeResponder: () => true,
      }),
    [
      finishWalletPaneSwipe,
      setWalletPaneTranslateX,
      walletOverlayPane,
      walletPaneBackSwipeEnabled,
      walletPaneSlideDistance,
      walletPaneTranslateX,
    ],
  );

  useEffect(() => {
    const previousWalletPane = previousWalletPaneRef.current;
    if (walletPane !== "home" && previousWalletPane !== walletPane) {
      const animationID = walletPaneAnimationIDRef.current + 1;
      walletPaneAnimationIDRef.current = animationID;
      walletPaneAnimatingRef.current = true;
      walletPaneGestureActiveRef.current = false;
      walletPaneGestureMaxXRef.current = 0;
      walletPaneTranslateX.stopAnimation();
      setWalletPaneTranslateX(walletPaneSlideDistance);
      Animated.spring(walletPaneTranslateX, {
        toValue: 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 220,
        mass: 0.9,
      }).start(() => {
        if (walletPaneAnimationIDRef.current !== animationID) {
          return;
        }
        setWalletPaneTranslateX(0);
        walletPaneAnimatingRef.current = false;
      });
    }
    if (walletPane === "home") {
      resetWalletPanePosition();
    }
    previousWalletPaneRef.current = walletPane;
  }, [resetWalletPanePosition, setWalletPaneTranslateX, walletPane, walletPaneSlideDistance, walletPaneTranslateX]);

  useEffect(() => {
    if (walletPane !== "send" && !walletPaneBackSwipeEnabled) {
      setWalletPaneBackSwipeEnabled(true);
    }
  }, [walletPane, walletPaneBackSwipeEnabled]);

  const merchantLabelsRef = useRef<Record<string, string>>(merchantLabelsByAddress);
  const walletCandidates = runtime.discovery?.candidates ?? [];
  const hiddenWalletSet = useMemo(
    () => new Set(walletPreferences.hiddenWalletAddresses.map((address) => address.toLowerCase())),
    [walletPreferences.hiddenWalletAddresses],
  );
  const selectedCandidate = useMemo(
    () => walletCandidates.find((candidate) => candidate.key === selectedCandidateKey) ?? walletCandidates[0],
    [selectedCandidateKey, walletCandidates],
  );
  const walletChooserCandidates = useMemo(() => {
    const selectedKey = selectedCandidate?.key;
    const normalizedDefaultWallet = walletPreferences.defaultWalletAddress?.toLowerCase();
    return walletCandidates.filter((candidate) => {
      const normalizedAddress = candidate.accountAddress.toLowerCase();
      if (!hiddenWalletSet.has(normalizedAddress)) {
        return true;
      }
      return candidate.key === selectedKey || normalizedAddress === normalizedDefaultWallet;
    });
  }, [hiddenWalletSet, selectedCandidate?.key, walletCandidates, walletPreferences.defaultWalletAddress]);
  const settingsWallets = useMemo(() => sortWalletsForSettings(backendWallets), [backendWallets]);
  const selectedWalletLabel = useMemo(
    () =>
      selectedCandidate
        ? walletDisplayName(backendWallets, selectedCandidate.accountAddress, selectedCandidate.smartIndex)
        : undefined,
    [backendWallets, selectedCandidate],
  );
  const isPrimaryWallet = useMemo(() => {
    const primary = appUser?.primaryWalletAddress?.trim().toLowerCase();
    return Boolean(primary && smartAddress && primary === smartAddress.trim().toLowerCase());
  }, [appUser?.primaryWalletAddress, smartAddress]);
  const canAccessImproverPanel = Boolean(appUser?.isImprover || appImprover?.status === "approved");
  const showImproverNav = canAccessImproverPanel && preferences.showImproverPanel;
  // The volunteer portal is open to every signed-in user, but only once the
  // backend says it can serve it — the tab must never point at a 404.
  const canAccessVolunteerPanel = Boolean(appUser) && clientConfig.features.volunteerEventsEnabled;
  /**
   * Which beta surfaces this account may use.
   *
   * Fetched rather than read from /config, because the answer is per-user: two
   * people on the same backend get different docks. The server has already
   * combined its own master switch with this person's grant, so there is one
   * answer here rather than two to reconcile.
   *
   * Defaults to nothing and falls back to nothing on failure. That is the safe
   * direction: hiding a tab somebody is entitled to is a missing feature,
   * while showing one they are not is a screen full of refusals.
   */
  const [betaAccess, setBetaAccess] = useState<AppBetaAccess>(
    // Synchronous, from the mirror warmed during boot. This is what keeps the
    // dock still: the first render already knows how many tabs there are.
    () => cachedBetaFor(appUser?.id) ?? emptyBetaAccess,
  );

  // The user can arrive after this component mounts, in which case the
  // initializer above had nothing to key on. Applied once their id is known,
  // and only over an empty state so it cannot undo a fetch that already landed.
  const betaUserId = appUser?.id ?? null;
  useEffect(() => {
    if (!betaUserId) {
      return;
    }
    const cached = cachedBetaFor(betaUserId);
    if (!cached) {
      return;
    }
    setBetaAccess((current) => (Object.keys(current.available).length === 0 ? cached : current));
  }, [betaUserId]);

  useEffect(() => {
    if (!backendClient || !betaUserId) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const access = await backendClient.getMyBetaAccess();
        if (cancelled) {
          return;
        }
        // An empty answer is what a failed read returns, not "no betas": the
        // server always names every surface. Applying it would hide tabs and
        // overwrite a good cache with nothing.
        if (Object.keys(access.available).length === 0) {
          return;
        }
        setBetaAccess(access);
        void saveBetaCache(betaUserId, access);
      } catch {
        // Deliberately keeps what is on screen. Clearing here would turn a
        // dropped request into the dock rearranging itself, which is the thing
        // the cache exists to prevent — and the server refuses anything the
        // person is not entitled to regardless of what is drawn.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [backendClient, betaUserId]);

  // Separate, because they are separate decisions: somebody can be in the
  // bulletin beta and not the chat beta. Messages took the dock slot Contacts
  // used to hold, so chat being off is what brings Contacts back — the bulletin
  // has no such side effect.
  const bulletinEnabled = betaAccess.available.bulletin === true;
  const chatEnabled = betaAccess.available.chat === true;
  /** Whether the answer above is real yet, from the cache or the server. */
  const betaKnown = Object.keys(betaAccess.available).length > 0;


  // ── The live connection ───────────────────────────────────────────────────
  //
  // Held for as long as the app is foregrounded and somebody is signed in. NOT
  // gated on chatEnabled: one of the things it carries is "your beta access
  // changed", and a socket that required the beta could never deliver the event
  // saying you now have it. See the backend's ServeRealtime.
  const { subscribe: subscribeRealtime, sendTyping, connected: socketConnected } = useRealtime({
    baseURL: mobileConfig.appBackendURL,
    getToken: getAccessToken,
    // The id this phone's push subscription is registered under, so the server
    // skips the push only here while the app is open, not on the person's
    // other devices.
    getInstallationId: getOrCreateAppInstallationID,
    enabled: Boolean(appUser) && Boolean(backendClient),
  });

  // Keeps the module-level flag the notification handler reads in step with the
  // socket, so a push arriving while we are connected does not draw a system
  // banner on top of the in-app one. See setNotificationHandler above.
  useEffect(() => {
    setSocketLive(socketConnected);
    return () => setSocketLive(false);
  }, [socketConnected]);

  const showVolunteerNav = canAccessVolunteerPanel && preferences.showVolunteerPanel;
  // Participate is one slot leading to one or two panels. With both available
  // it opens a chooser; with one it goes straight there; with neither the slot
  // is dropped rather than left as a button that does nothing.
  const participateTargets = useMemo<Array<Extract<Tab, "volunteer" | "improver">>>(() => {
    const targets: Array<Extract<Tab, "volunteer" | "improver">> = [];
    if (showVolunteerNav) {
      targets.push("volunteer");
    }
    if (showImproverNav) {
      targets.push("improver");
    }
    return targets;
  }, [showImproverNav, showVolunteerNav]);
  const participateActive = tab === "volunteer" || tab === "improver";
  const canChooseWallet = walletChooserCandidates.length > 1;
  const merchantModeDevice = merchantModeStatus?.device?.merchantModeEnabled ? merchantModeStatus.device : null;
  const merchantModeActive = Boolean(merchantModeDevice);
  // A merchant account is always in merchant mode. The signup answer decides
  // it, not isMerchant, which only says a shop of theirs is live — the two come
  // apart while a first location is being reviewed, and that gap is exactly the
  // case this screen has to handle rather than fall through to the wallet.
  const merchantAccount = appUser?.accountType === "merchant";
  const merchantDeviceSetupPending = merchantAccount && !merchantModeActive;
  // Kept true while the list is still loading so the chrome does not flash the
  // consumer dock on the way to the setup screen.
  const merchantDeviceEnrollable =
    merchantDeviceSetupPending && (!merchantModeLocationsLoaded || merchantModeLocations.length > 0);
  // What this account has actually filed for, which the merchant-mode location
  // list cannot answer: that only ever returns approved shops, because its job
  // is enrolling a till. Telling "never applied" from "waiting on review" needs
  // the pending rows, and the two put a merchant on different screens.
  const merchantPendingLocation = useMemo(
    () => ownedLocations.find((location) => location.approval === null || location.approval === undefined) ?? null,
    [ownedLocations],
  );
  const merchantHasApprovedLocation = useMemo(
    () => ownedLocations.some((location) => location.approval === true),
    [ownedLocations],
  );
  // A merchant account never gets the ordinary app on a phone. Before there is
  // a till to run it sees one of two screens and nothing else: the application
  // form, or the wait. The old behaviour handed them the whole dock with the
  // wallet tab swapped, which is an app whose every write the server refuses.
  //
  // Rejected-only counts as "start": nothing is on the map and the way forward
  // is another application.
  const merchantOnboardingState: "start" | "pending" | null =
    merchantDeviceSetupPending && !merchantDeviceEnrollable && !merchantHasApprovedLocation
      ? merchantPendingLocation
        ? "pending"
        : "start"
      : null;
  // Till chrome: no dock, no tabs, no notifications. Covers a live till, the
  // short first-run flow that turns this device into one, and the two screens
  // before either exists — a merchant account is never given the dock.
  const merchantKiosk =
    merchantModeActive || merchantDeviceEnrollable || merchantOnboardingState !== null;
  // A null status means the merchant-mode calls have not answered yet, which is
  // a different thing from a merchant with no PIN. Non-merchants never get one.
  const merchantSetupReady =
    merchantModeLocationsLoaded && (merchantModeStatus !== null || !appUser?.isMerchant);
  /**
   * Whether we can yet tell which of the three apps this account gets.
   *
   * A merchant account is never given the ordinary dock — it gets a till, or
   * the application screen, or the wait. But that is decided from the profile
   * and then from the merchant-mode calls, and until both have answered the
   * only thing to render is the default layout, which is the one layout a
   * merchant must never see. It flashed on every sign-in.
   *
   * The profile half covers every account, merchant or not: before it lands,
   * nobody's dock is worth showing, and a spinner is the honest answer to
   * "which app is this".
   */
  const accountRoutingUnresolved =
    (Boolean(backendClient) && !appUser && !runtime.error) ||
    (merchantAccount && !merchantModeActive && !merchantSetupReady) ||
    // An owner whose shop is live may be holding a till. Until this device's
    // merchant-mode answer is in, it is not known whether to show the till or
    // the owner's own app — and the profile cache now puts appUser on screen
    // before the bootstrap, so without this a till opened as the owner's
    // personal app, chats and Send included, on every cold start.
    (Boolean(appUser?.isMerchant) && merchantModeStatus === null);

  // Asked as soon as a merchant profile is on screen, cached or not, rather
  // than after the wallet bootstrap — so the cover above lasts one round trip,
  // as it did before the profile was cached.
  useEffect(() => {
    if (!backendClient || !appUser?.isMerchant || merchantModeStatus !== null) {
      return;
    }
    void refreshMerchantModeStatus(appUser).catch((error) => {
      console.warn("Unable to load merchant mode status", error);
    });
    // Once per merchant profile and client; the poll keeps it current after.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appUser?.id, appUser?.isMerchant, backendClient]);

  // ── Shared from another app ───────────────────────────────────────────────
  //
  // "SFLuv" in another app's share sheet hands a photo, file, link or text to
  // the app, which opens the same share sheet used for sharing a merchant or an
  // event — pick chats, add a note, send. One sheet, so sharing in and sharing
  // out look and behave the same.
  //
  // resetOnBackground is off: the default wipes a share whenever the app goes
  // inactive, and a sign-in sheet, a Face ID prompt or the document picker all
  // do that — the share would be gone before anybody saw it. It is held in the
  // native store until it can be handled, copied into state, and reset here.
  //
  // Held until beta access is known, so a cold start does not answer "Messages
  // isn't available" for somebody who has it and whose access simply has not
  // loaded yet.
  //
  // Not on a till. A device in merchant mode is a shop counter that anybody
  // can pick up, and a share would hand them the account's chats — and, from
  // a chat, its payments.
  //
  // If beta access never resolves (a failed /me/beta on a first launch, with
  // nothing cached), the share is not held for the whole session: after a few
  // seconds it is answered with what is known.
  const { hasShareIntent, shareIntent, resetShareIntent } = useShareIntent({ resetOnBackground: false });
  const sharedFileUris = useRef<string[]>([]);
  const [shareWaitExpired, setShareWaitExpired] = useState(false);
  useEffect(() => {
    if (!hasShareIntent || betaKnown) {
      setShareWaitExpired(false);
      return;
    }
    const timer = setTimeout(() => setShareWaitExpired(true), 6000);
    return () => clearTimeout(timer);
  }, [betaKnown, hasShareIntent]);
  useEffect(() => {
    if (!hasShareIntent || (!betaKnown && !shareWaitExpired)) {
      return;
    }
    const target = shareTargetFromIntent(shareIntent);
    resetShareIntent();
    if (!target) {
      return;
    }
    const incomingFiles = target.kind === "files" ? target.files.map((file) => file.uri) : [];
    if (merchantKiosk || merchantModeActive) {
      showToast(t("app.sharingToChatsIsOff"), "info");
      discardSharedFiles(incomingFiles);
      return;
    }
    if (!chatEnabled) {
      showToast(
        betaKnown
          ? t("app.messagesIsnTOnFor")
          : t("app.couldnTReachMessagesTo"),
        "info",
      );
      discardSharedFiles(incomingFiles);
      return;
    }
    // A second share while the sheet is open replaces the first; its copies go.
    discardSharedFiles(sharedFileUris.current);
    sharedFileUris.current = incomingFiles;
    setShareTarget(target);
  }, [
    betaKnown,
    chatEnabled,
    hasShareIntent,
    merchantKiosk,
    merchantModeActive,
    resetShareIntent,
    shareIntent,
    shareWaitExpired,
    showToast,
  ]);

  // A cover that can outlive its answer is just a hang, and merchantSetupReady
  // has no timeout of its own — a failed merchant-mode call leaves it false for
  // good. So the cover expires and lets the app render rather than holding the
  // whole account behind a spinner nothing will clear.
  const [accountRoutingTimedOut, setAccountRoutingTimedOut] = useState(false);
  useEffect(() => {
    if (!accountRoutingUnresolved) {
      setAccountRoutingTimedOut(false);
      return;
    }
    const timer = setTimeout(() => setAccountRoutingTimedOut(true), 10000);
    return () => clearTimeout(timer);
  }, [accountRoutingUnresolved]);
  const accountRoutingPending = accountRoutingUnresolved && !accountRoutingTimedOut;
  /**
   * Every state between signing in and having a working till or a live app.
   *
   * Covers the routing spinner, the application form, the two lock screens
   * before and after filing it, and the PIN-and-location first run. Through all
   * of them the top-right control is Log out, because none of them can reach
   * settings: the content branch renders the setup screen instead, so the
   * settings button was a control that visibly did nothing. Worse, on the
   * first-run screens it was hidden entirely, which left a half-enrolled device
   * with no way out of the account in the chrome at all.
   *
   * A live till is excluded: its lock button opens the merchant-mode sheet,
   * which already carries a sign out.
   */
  const merchantSetupFlow =
    accountRoutingPending || merchantDeviceEnrollable || merchantOnboardingState !== null;
  const walletSyncReady = backendBootstrapReady && Boolean(appUser) && Boolean(runtime.discovery);
  // Not while a chat covers the screen. Opening a chat does not change the
  // tab, so a chat opened from a banner over Wallet kept the two-second
  // history poll running underneath — re-rendering everything, the open
  // thread included, every two seconds. Closing the chat re-enables the poll,
  // and the poll's effect fetches immediately, so nothing is left stale.
  const chatCovering = Boolean(chatRoute || chatInfoRoute || newMessageRoute || contactDetailRoute);
  const walletHistoryActive = tab === "wallet" && walletPane === "home" && !chatCovering;
  const activityHistoryActive = tab === "activity" && !chatCovering;

  // The wallet used to be re-pinned here on every render while merchant mode was
  // on, which made the selection impossible to change: selectedCandidateKey was
  // both read inside the effect and listed as a dependency, so choosing a wallet
  // immediately re-triggered the effect that reverted it. Merchant mode no longer
  // shows a wallet at all — it shows the day — so there is nothing to pin. The
  // receive QR reads the device's own wallet address directly.

  const notificationAddresses = useMemo(() => {
    const seen = new Set<string>();
    const addresses: string[] = [];
    const backendNotificationAddresses = new Map<string, string>();
    for (const wallet of backendWallets) {
      const address = wallet.smartAddress ?? wallet.eoaAddress;
      if (!address || wallet.isEoa) {
        continue;
      }
      const normalized = address.toLowerCase();
      backendNotificationAddresses.set(normalized, address);
    }
    const addAddress = (address: string) => {
      const normalized = address.toLowerCase();
      if (seen.has(normalized)) {
        return;
      }
      seen.add(normalized);
      addresses.push(address);
    };
    const selectedBackendAddress = smartAddress
      ? backendNotificationAddresses.get(smartAddress.toLowerCase())
      : undefined;
    if (selectedBackendAddress) {
      addAddress(selectedBackendAddress);
    }
    for (const address of backendNotificationAddresses.values()) {
      addAddress(address);
    }
    return addresses;
  }, [backendWallets, smartAddress]);

  const publicBackendClient = useMemo(
    () => backendClient ?? new AppBackendClient(async () => null),
    [backendClient],
  );

  useEffect(() => {
    runtimeServiceRef.current = runtime.service;
  }, [runtime.service]);

  useEffect(() => {
    smartAddressRef.current = smartAddress;
  }, [smartAddress]);

  useEffect(() => {
    walletTransactionsRef.current = walletTransactions;
  }, [walletTransactions]);

  useEffect(() => {
    activityTransactionsRef.current = activityTransactions;
  }, [activityTransactions]);

  useEffect(() => {
    merchantLabelsRef.current = merchantLabelsByAddress;
  }, [merchantLabelsByAddress]);

  useEffect(() => {
    if (!appUser && (tab === "improver" || tab === "volunteer")) {
      setTab("wallet");
    }
  }, [appUser, tab]);

  // Bounce only when the panel genuinely cannot be shown. The display
  // preference governs dock placement, not reachability: a reminder deep link
  // must still open its event for someone who hid the tab.
  useEffect(() => {
    if (tab === "volunteer" && !canAccessVolunteerPanel) {
      setTab("wallet");
    }
  }, [canAccessVolunteerPanel, tab]);

  useEffect(() => {
    if (participateTargets.length < 2 && showParticipateMenu) {
      setShowParticipateMenu(false);
    }
  }, [participateTargets, showParticipateMenu]);

  useEffect(() => {
    if (!toast) {
      return;
    }

    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }

    toastTimeoutRef.current = setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
      toastTimeoutRef.current = null;
    }, 2600);

    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
        toastTimeoutRef.current = null;
      }
    };
  }, [toast]);


  useEffect(() => {
    setMerchantLabelsByAddress((current) => {
      let changed = false;
      const next = { ...current };
      for (const location of locations) {
        if (!location.payToAddress) {
          continue;
        }
        const normalizedAddress = location.payToAddress.toLowerCase();
        const normalizedName = location.name.trim();
        if (!normalizedName || next[normalizedAddress] === normalizedName) {
          continue;
        }
        next[normalizedAddress] = normalizedName;
        changed = true;
      }
      return changed ? next : current;
    });
  }, [locations]);

  useEffect(() => {
    let cancelled = false;

    AsyncStorage.getItem(PUSH_TOKEN_STORAGE_KEY)
      .then((value) => {
        if (!cancelled) {
          setStoredPushToken(value);
          setPushSyncState((current) => ({
            ...current,
            token: value,
          }));
        }
      })
      .catch((error) => {
        console.warn("Unable to load saved push token", error);
      })
      .finally(() => {
        if (!cancelled) {
          setStoredPushTokenLoaded(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    void readPushPermissionStatus().then((permissionStatus) => {
      if (cancelled) {
        return;
      }
      setPushSyncState((current) => ({
        ...current,
        permissionStatus,
      }));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPushSyncState((current) => ({
      ...current,
      addressCount: notificationAddresses.length,
    }));
  }, [notificationAddresses.length]);

  useEffect(() => {
    if (initialPushActivationRequestedRef.current) {
      return;
    }
    if (
      !preferencesLoaded ||
      !backendClient ||
      !appUser ||
      !preferences.notificationsEnabled ||
      backendPushPreferenceEnabled === false ||
      !pushDeviceStateChecked ||
      !walletSyncReady ||
      notificationAddresses.length === 0
    ) {
      return;
    }
    if (
      pushSyncState.permissionStatus !== "undetermined" &&
      pushSyncState.permissionStatus !== "granted"
    ) {
      return;
    }

    initialPushActivationRequestedRef.current = true;
    pendingPushPreferenceChangeRef.current = "enable";
    setPushSyncRequestVersion((current) => current + 1);
  }, [
    appUser,
    backendClient,
    backendPushPreferenceEnabled,
    notificationAddresses.length,
    preferences.notificationsEnabled,
    preferencesLoaded,
    pushDeviceStateChecked,
    pushSyncState.permissionStatus,
    walletSyncReady,
  ]);

  useEffect(() => {
    if (!backendClient || !appUser || !storedPushTokenLoaded) {
      return;
    }

    let cancelled = false;
    setPushDeviceStateChecked(false);
    const applyBackendPreference = (preferenceEnabled: boolean | undefined) => {
      setBackendPushPreferenceEnabled(preferenceEnabled ?? null);
      const userPreferenceChangePending =
        pendingPushPreferenceChangeRef.current !== null ||
        pushSyncRequestVersion !== handledPushSyncRequestVersionRef.current;
      // Only ever adopt "on" from the backend: with the switch gone from
      // Settings, adopting "off" would silence the phone with no way back.
      if (
        !userPreferenceChangePending &&
        preferenceEnabled === true &&
        preferenceEnabled !== preferences.notificationsEnabled
      ) {
        onUpdatePreferences({ ...preferences, notificationsEnabled: preferenceEnabled });
      }
    };

    const runPushDeviceStateSync = async () => {
      try {
        const registration = await readCurrentPushRegistration();
        const syncToken = registration.token ?? storedPushToken;
        const backendRegistrations = syncToken
          ? await backendClient.getPushNotificationRegistrations(syncToken)
          : [];
        if (cancelled) {
          return;
        }
        setPushDeviceStateChecked(true);

        const backendState = summarizePushRegistrations(backendRegistrations, syncToken);
        applyBackendPreference(backendState.preferenceEnabled);

        if (registration.token && registration.token !== storedPushToken) {
          if (storedPushToken) {
            await backendClient.syncPushNotifications(storedPushToken, [], {
              installationID: await getOrCreateAppInstallationID(),
              deviceRegistered: false,
            });
            if (cancelled) {
              return;
            }
          }
          await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, registration.token);
          if (cancelled) {
            return;
          }
          setStoredPushToken(registration.token);
        }

        let latestRegistrations = backendRegistrations;
        let deviceStateSynced = false;
        if (syncToken && backendState.deviceRegistered !== registration.deviceRegistered) {
          const shouldRestorePushSubscriptions =
            registration.deviceRegistered &&
            preferences.notificationsEnabled &&
            backendState.preferenceEnabled !== false &&
            walletSyncReady &&
            notificationAddresses.length > 0;
          await backendClient.syncPushNotifications(
            syncToken,
            shouldRestorePushSubscriptions ? notificationAddresses : [],
            {
              installationID: await getOrCreateAppInstallationID(),
              ...(shouldRestorePushSubscriptions ? { preferenceEnabled: true } : {}),
              deviceRegistered: registration.deviceRegistered,
            },
          );
          latestRegistrations = await backendClient.getPushNotificationRegistrations(syncToken);
          deviceStateSynced = true;
          if (cancelled) {
            return;
          }
          const latestBackendState = summarizePushRegistrations(latestRegistrations, syncToken);
          applyBackendPreference(latestBackendState.preferenceEnabled);
        }

        const subscribedCount = countPushSubscriptionsForAddresses(
          latestRegistrations,
          notificationAddresses,
          syncToken,
        );
        setPushSyncState((current) => ({
          ...current,
          permissionStatus: registration.permissionStatus,
          addressCount: notificationAddresses.length,
          subscribedCount,
          token: syncToken ?? null,
          syncState: deviceStateSynced ? "success" : current.syncState,
          message: deviceStateSynced
            ? registration.deviceRegistered
              ? t("app.pushNotificationDeviceStatusIs")
              : t("app.pushNotificationsAreDisabledIn")
            : current.message,
          lastSyncedAt: deviceStateSynced ? Date.now() : current.lastSyncedAt,
        }));
      } catch (error) {
        if (!cancelled) {
          console.warn("Unable to sync push notification device state", error);
        }
      }
    };

    void runPushDeviceStateSync();

    return () => {
      cancelled = true;
    };
  }, [
    appUser,
    backendClient,
    notificationAddresses,
    onUpdatePreferences,
    preferences,
    pushDeviceSyncRequestVersion,
    pushSyncRequestVersion,
    storedPushToken,
    storedPushTokenLoaded,
    walletSyncReady,
  ]);

  const loadPublicLocations = async () => {
    try {
      const nextLocations = await publicBackendClient.getPublicLocations();
      setLocations(nextLocations);
      void AsyncStorage.setItem(PUBLIC_LOCATIONS_CACHE_KEY, JSON.stringify(nextLocations)).catch(() => {});
    } catch (error) {
      console.warn("Unable to load public locations", error);
    }
  };

  const refreshMerchantModeStatus = async (userOverride?: AppUser | null) => {
    const currentUser = userOverride ?? appUser;
    if (!backendClient || !currentUser?.isMerchant) {
      setMerchantModeStatus(null);
      return null;
    }

    const installationID = merchantModeInstallationID ?? (await getOrCreateAppInstallationID());
    if (!merchantModeInstallationID) {
      setMerchantModeInstallationID(installationID);
    }
    const status = await backendClient.getMerchantModeStatus(installationID);
    // Kept when unchanged: this polls every fifteen seconds for merchants, and a
    // fresh object every poll re-rendered the whole shell for nothing.
    setMerchantModeStatus((current) =>
      current && JSON.stringify(current) === JSON.stringify(status) ? current : status,
    );

    // The server turns merchant mode off when the shop closes, loses approval,
    // or loses its payment wallet. The device finds out here, on its next poll,
    // and says so rather than just dropping back to the wallet unexplained.
    if (status.forcedExitReason) {
      setMerchantForcedExitNotice(status.forcedExitReason);
      setMerchantLocationChooserOpen(false);
      setWalletPane("home");
      setTab("wallet");
      return status;
    }

    // A device that has sat unused for days should not quietly wake up as a
    // live till. It stays in merchant mode, but asks which counter it is on
    // before the first sale. last_seen_at is read before the server stamps it,
    // so this is the gap since the previous poll.
    //
    // Deliberately still PIN-free. Switching counters now costs the PIN, but
    // this prompt is answered by tapping the shop the device is already on,
    // which is not a switch. A tablet that spent the weekend in a drawer is back
    // to taking payments in one tap, and nobody has to find the owner.
    if (status.device?.merchantModeEnabled && status.device.lastSeenAt) {
      const lastSeen = Date.parse(status.device.lastSeenAt);
      if (Number.isFinite(lastSeen) && Date.now() - lastSeen > MERCHANT_LOCATION_RECONFIRM_MS) {
        setMerchantLocationChooserOpen(true);
      }
    }

    return status;
  };

  const refreshW9Status = async () => {
    if (!backendClient || !appUser) {
      setW9Status(null);
      return;
    }
    try {
      const next = await backendClient.getW9Status();
      // Replaced only when it changed. This polls every eight seconds, and a
      // fresh object each time re-rendered the whole shell on every poll.
      setW9Status((current) => (current && JSON.stringify(current) === JSON.stringify(next) ? current : next));
    } catch {
      // Keeps the last good answer. Clearing it made a dropped request look
      // like "no W-9 situation": the tax card vanished and the tier modal
      // closed, then both came back on the next good poll — a network blip
      // made the modal flap. A failed load must never break a panel, and
      // neither should it rewrite one.
    }
  };

  /**
   * Which tier modal to show, if any.
   *
   * The first three tiers are answered once: dismissing records an
   * acknowledgement and they do not return that year. Blocked is the exception
   * and deliberately so — money is already held and there is still no form, so
   * the modal is the only thing standing between this person and being paid. It
   * ignores the stored acknowledgement and comes back on the next foreground
   * and on every refused payout.
   */
  const visibleW9Tier: AppW9Tier | null = (() => {
    if (!w9Status || w9Status.cleared) return null;
    const tier = w9Status.tier;
    if (!tier) return null;
    // The confirmation owns the screen once it is up. It renders in the view
    // tree while this is a UIKit presentation, so a tier modal left visible
    // would sit on top of it — the congratulation hidden behind the warning it
    // replaces.
    if (w9Released !== null) return null;

    // Away filling the form in, so nothing to nag about.
    //
    // The tier modal is behind the browser sheet rather than replaced by it, so
    // closing the sheet reveals it again and it stays up until the cleared
    // status arrives a second or so later. Somebody who has just finished a tax
    // form is told in red that they need to fill out a tax form, and then
    // congratulated for it.
    //
    // Deliberately NOT tied to having opened the form at all. Somebody can open
    // it, not understand it, and close it again without filing — and they must
    // get the prompt back, or the one route to the form is gone. So this lasts
    // while the sheet is up and for a breath afterwards, and no longer.
    // Asked for, so shown — regardless of what has been acknowledged before,
    // and checked ahead of the form-open suppression deliberately: the
    // notification-bell entry is then an unconditional way back to this
    // modal, whatever state the form flow was left in.
    if (w9TierRequested) return tier;
    if (w9FormOpen) return null;
    // Blocked is decided by the stored acknowledgement alone, and checked
    // before the session flag rather than after it.
    //
    // The server re-arms this tier on every refused payout, so an
    // unacknowledged blocked tier means a refusal has happened since the last
    // time somebody put the modal away. Letting the session flag win meant the
    // second refusal was silent: the reward was declined at a live event and
    // the app said nothing, which is the one outcome that costs a person money
    // without telling them. A refusal nobody sees is worse than a repeated
    // modal, however often it repeats.
    if (tier === "blocked") return w9Status.tierAcknowledged ? null : tier;
    if (tier === w9TierDismissed) return null;
    return w9Status.tierAcknowledged ? null : tier;
  })();

  /**
   * Congratulates on the filing clearing, however it happened.
   *
   * Driven by the status rather than by the button, because the button is not
   * the only way to get here: somebody can file on another device, or close
   * the sheet before the callback lands, or be released by an admin. Tying the
   * confirmation to one code path means the people who took a different route
   * watch their money reappear with no explanation.
   *
   * The held figure is captured while it is still held. By the time the filing
   * clears the escrow has already been released and the amount reads zero,
   * which is exactly the number nobody wants to be shown.
   */
  useEffect(() => {
    if (!w9Status) return;

    if (!w9Status.cleared) {
      // Held figures are only true while they are held; by the time the filing
      // clears the escrow has drained and the amount reads zero.
      w9HeldBeforeClearingRef.current = w9Status.escrowedSfluv ?? "";
      w9WasClearedRef.current = false;
      return;
    }

    const was = w9WasClearedRef.current;
    w9WasClearedRef.current = true;

    // Two ways to deserve this. Either they opened the form from here, whatever
    // the app went through afterwards — or the filing cleared while we were
    // watching, which covers filing on another device or an admin release.
    //
    // `was === null` is the app opening with a filing already on file, and gets
    // nothing: congratulating somebody for something they did last week is how
    // this kind of message stops meaning anything.
    if (!w9AwaitingConfirmation && was !== false) return;

    setW9AwaitingConfirmation(false);
    setW9Released(w9HeldBeforeClearingRef.current);
    void refreshEverything();
  }, [w9Status?.cleared, w9Status?.escrowedSfluv, w9AwaitingConfirmation]);

  /**
   * Records that the outstanding tier has been answered — by explicitly
   * dismissing it. Opening the form is deliberately NOT an answer: the only
   * other thing that retires a tier is the filing actually clearing, at which
   * point the server stops reporting one.
   */
  const acknowledgeW9Tier = (tier: AppW9Tier | null) => {
    setW9TierRequested(false);
    if (!tier) return;
    setW9TierDismissed(tier);
    // Recorded locally as well as sent, because blocked now reads the stored
    // acknowledgement directly: without this the next poll lands before the
    // POST does, still says unacknowledged, and reopens the modal that was
    // just closed.
    setW9Status((current) => (current ? { ...current, tierAcknowledged: true } : current));
    void backendClient?.acknowledgeW9Tier(tier).catch(() => undefined);
    // Putting the modal away is exactly when the badge has to start carrying
    // it, so the feed is re-read now rather than on its own timer a minute
    // later. Without this the count arrives long after the thing it counts.
    void refreshImproverNotifications();
  };

  /**
   * The minted form URL waiting for the tier modal to leave the screen, and
   * the fallback that presents anyway if no dismissal is ever reported.
   */
  const w9PendingFormUrlRef = useRef<string | null>(null);
  const w9PresentFallbackRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  /**
   * Presents the vendor's tax form, once the way is clear.
   *
   * Called from the tier modal's own dismissal callback — the point at which
   * the platform is provably done animating — with a timer as fallback for
   * the cases that never report one. Guarded by the stashed URL, so whichever
   * of the two fires first presents and the other finds nothing to do.
   *
   * History, because this exact seam has now produced three distinct
   * failures: presenting a Safari sheet while the tier modal is still
   * mid-dismissal either leaves the sheet presented-but-invisible over a
   * frozen app (the accessibility tree showed the whole browser chrome
   * rendering nothing), or UIKit refuses it and openBrowserAsync never
   * settles — killing everything sequenced after the await, which is how the
   * modal once vanished with no way back to the form. A timed guess at the
   * dismissal merely shrank the window. So: no guessing, and nothing vital
   * sequenced after an await that may never settle.
   */
  const presentW9Form = async () => {
    const formUrl = w9PendingFormUrlRef.current;
    console.error("[w9] presentW9Form:", formUrl ? "have url" : "nothing pending");
    if (!formUrl) return;
    w9PendingFormUrlRef.current = null;
    if (w9PresentFallbackRef.current) {
      clearTimeout(w9PresentFallbackRef.current);
      w9PresentFallbackRef.current = null;
    }
    if (!backendClient) return;

    // The form opens in the EXTERNAL Safari app, not an in-app sheet.
    //
    // expo-web-browser's in-app SFSafariViewController failed three distinct
    // ways on this stack, all traced to presenting a sheet inside the app's
    // own window: presented-but-invisible over a frozen app; refused by UIKit
    // with a promise that never settles; and stalled mid-presentation in a
    // state that silently blocked every LATER present — including the tier
    // modal itself, which is how "the bell won't reopen it" happened. Handing
    // the URL to the system leaves nothing to present in-app, so there is
    // nothing to stall, freeze, or lose. Safari also shows the full address
    // bar, which is the point of using a real browser for an SSN form.
    try {
      await Linking.openURL(formUrl);
      console.error("[w9] Safari handoff succeeded");
      // Off filing in Safari; the app is about to background. The grace keeps
      // the tier modal down through the handoff, and somebody who comes back
      // without filing finds the prompt up again — deliberately.
      setTimeout(() => setW9FormOpen(false), W9_FORM_CLOSE_GRACE_MS);
    } catch (error) {
      console.error("[w9] Safari handoff FAILED:", (error as Error)?.message);
      // Safari never opened. Put everything back — most importantly the tier
      // modal, which returns the moment w9FormOpen drops, so the way to the
      // form is never lost.
      setW9FormOpen(false);
      setW9AwaitingConfirmation(false);
      showToast(t("app.couldNotOpenTheTax"), "error");
      return;
    }

    // Poll while they file, so the cleared status — and the confirmation that
    // hangs off it — lands moments after the vendor's callback rather than on
    // the next scheduled refresh. Timers pause while the app is backgrounded
    // and resume on return, which is exactly the moment the answer matters.
    void (async () => {
      for (let attempt = 0; attempt < 40; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, attempt < 12 ? 1000 : 3000));
        const status = await backendClient.getW9Status().catch(() => null);
        if (!status) continue;
        setW9Status(status);
        if (status.cleared) return;
      }
    })();
  };

  /**
   * Opens the vendor's tax form in the system browser.
   *
   * Deliberately not a WebView. The page collects a tax identification number,
   * and an embedded browser means we could technically read it — which is
   * exactly the liability the vendor is paid to absorb. The system browser also
   * shows the address bar, so someone can see whose site they are typing an SSN
   * into before they do it.
   *
   * A plain browser, not an auth session. openAuthSessionAsync closes itself
   * on a redirect, which is convenient, but iOS puts a consent sheet in front
   * of it first — «"SFLuv" Wants to Use "localhost" to Sign In» — and that is
   * both an extra tap and a lie: nobody is signing in, they are filing a tax
   * form. Worse, it is the system dialog people have learned to refuse. So the
   * form goes to the system browser plainly, and the app takes its answer from
   * the backend's status instead — a better signal than a redirect anyway,
   * because a redirect proves the page navigated, not that the vendor
   * recorded anything.
   */
  const handleStartW9 = async () => {
    if (!backendClient || w9Busy) return;
    console.error("[w9] start: minting form link");
    setW9Busy(true);
    try {
      const formUrl = await backendClient.startW9();
      console.error("[w9] start: minted", formUrl);
      // Pin what the confirmation will need, now, while it is still true.
      //
      // Somebody tapping this is by definition not cleared yet and may have
      // money held. Both facts are recorded here rather than inferred later,
      // because the sheet is about to take the app into the background and
      // whatever happens while it is there — a foreground refresh, a deep
      // link, a status arriving out of order — must not be able to make the
      // confirmation look like it has already been shown.
      w9WasClearedRef.current = false;
      w9HeldBeforeClearingRef.current = w9Status?.escrowedSfluv ?? "";
      setW9AwaitingConfirmation(true);

      // Stash the URL and start the tier modal's dismissal. Presentation
      // happens in presentW9Form when the modal reports itself gone; the
      // timer exists only for a dismissal that is never reported.
      w9PendingFormUrlRef.current = formUrl;
      setW9FormOpen(true);
      w9PresentFallbackRef.current = setTimeout(() => {
        console.error("[w9] presenting via fallback timer");
        void presentW9Form();
      }, 1200);
    } catch (error) {
      showToast((error as Error)?.message || t("app.couldNotOpenTheTax2"), "error");
    } finally {
      // Only ever guarded the mint; presentation has its own failure path.
      setW9Busy(false);
    }
  };

  const refreshMerchantModeLocations = async () => {
    if (!backendClient || !appUser?.isMerchant) {
      setMerchantModeLocations([]);
      setMerchantModeLocationsLoaded(true);
      return;
    }
    try {
      setMerchantModeLocations(await backendClient.listMerchantModeLocations());
    } catch {
      // A failed list only costs the switcher; it must never break the till.
      setMerchantModeLocations([]);
    } finally {
      setMerchantModeLocationsLoaded(true);
    }
  };

  useEffect(() => {
    if (!appUser?.isMerchant) {
      setMerchantModeLocations([]);
      setMerchantModeLocationsLoaded(Boolean(appUser?.id));
      return;
    }
    void refreshMerchantModeLocations();
    // Re-read after a switch so the toggle reflects the shop actually in use.
  }, [appUser?.id, appUser?.isMerchant, merchantModeStatus?.device?.locationId]);

  useEffect(() => {
    void refreshW9Status();
  }, [appUser?.id]);

  // Money arriving is the event both the modal and the badge care about, so
  // neither waits for its own timer. The balance is already polled every couple
  // of seconds for the wallet, and a change in it is the same instant a tier is
  // crossed -- which is when the modal should appear, not up to a poll later.
  //
  // Not sufficient on its own, which is why the poll below stays: the crossing
  // payment is *held*, so the balance does not move for the one tier that
  // matters most. That case still needs asking.
  const lastSeenBalanceRef = useRef<string | null>(null);
  useEffect(() => {
    if (!backendClient || !appUser || smartBalance === "...") {
      return;
    }
    const previous = lastSeenBalanceRef.current;
    lastSeenBalanceRef.current = smartBalance;
    if (previous === null || previous === smartBalance) {
      return;
    }
    void refreshW9Status();
    void refreshImproverNotifications();
  }, [appUser, backendClient, smartBalance]);

  // A new tier is news the badge should carry at once, rather than whenever the
  // feed next happens to poll.
  const lastSeenTierRef = useRef<string | null>(null);
  useEffect(() => {
    const tier = w9Status?.tier ?? null;
    if (lastSeenTierRef.current === tier) {
      return;
    }
    lastSeenTierRef.current = tier;
    if (tier) {
      void refreshImproverNotifications();
    }
  }, [w9Status?.tier]);

  // Polled, because most money does not arrive through this app.
  //
  // The status was only re-read on mount, on foreground, and after a redeem
  // this app performed itself. Every other way a payout lands -- somebody else
  // scanning the QR, a workflow bounty, an affiliate run -- left the app
  // holding a stale status, so the tier modal could not appear until the
  // person happened to background and reopen. That is exactly the moment the
  // modal exists for: the reward that just crossed a line, or was just held.
  //
  // Foreground only, matching the notification feed beside it: a background
  // timer spends battery on a modal nobody can be shown.
  useEffect(() => {
    if (!backendClient || !appUser) {
      return;
    }
    const interval = setInterval(() => {
      if (appIsActiveRef.current) {
        void refreshW9Status();
      }
    }, W9_STATUS_POLL_MS);
    return () => clearInterval(interval);
  }, [appUser, backendClient]);

  const refreshMerchantToday = async (options?: { silent?: boolean }) => {
    if (!backendClient || !merchantModeInstallationID) {
      return;
    }
    if (options?.silent) {
      setMerchantTodayRefreshing(true);
    } else {
      setMerchantTodayLoading(true);
    }
    try {
      setMerchantToday(await backendClient.getMerchantToday(merchantModeInstallationID));
    } catch (error) {
      console.warn("Unable to load today's takings", error);
    } finally {
      setMerchantTodayLoading(false);
      setMerchantTodayRefreshing(false);
    }
  };

  const merchantTodayRef = useRef(refreshMerchantToday);
  merchantTodayRef.current = refreshMerchantToday;

  // Load once when the till opens. There is no poll: the confirmation and the
  // refresh are both driven by the incoming-payment push, so the figures move at
  // the moment the money lands rather than at the top of some interval.
  useEffect(() => {
    if (!merchantModeActive || !merchantModeInstallationID) {
      return;
    }
    void merchantTodayRef.current();
  }, [merchantModeActive, merchantModeInstallationID]);

  // The incoming-payment push is the trigger. Same notification the backend
  // already sends from the ponder callback, filtered to this till's wallet, so a
  // payment to another of the owner's wallets cannot flash a confirmation here.
  useEffect(() => {
    if (!merchantModeActive || !merchantModeDevice?.walletAddress) {
      return;
    }
    const tillWallet = merchantModeDevice.walletAddress.toLowerCase();

    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
      const to = typeof data.to === "string" ? data.to.toLowerCase() : "";
      if (to !== tillWallet) {
        return;
      }

      const amount = typeof data.amount === "string" ? data.amount : "";
      setPaymentReceipt({
        amount: amount || "",
        tokenSymbol: clientConfig.tokenSymbol,
        detail: notification.request.content.title ?? undefined,
      });
      // Pull the day again so the totals and the new line are already correct
      // behind the confirmation when it clears.
      void merchantTodayRef.current({ silent: true });
    });

    return () => subscription.remove();
  }, [merchantModeActive, merchantModeDevice?.walletAddress, clientConfig.tokenSymbol]);

  const loadAppProfile = async () => {
    if (!backendClient) {
      return;
    }

    try {
      const profile = await backendClient.ensureUser();
      setAppUser(profile.user);
      setAppImprover(profile.improver);
      setBackendWallets(profile.wallets);
      setOwnedLocations(profile.locations);
      onWalletPreferencesSync(profile.user, profile.wallets);
      setContacts(profile.contacts);
      setProfileFresh(true);
      // Filed under the profile's own user, not whoever is signed in when the
      // response lands — a load that resolves after a sign-out and a different
      // sign-in must not seed the next person's app with this one's.
      saveProfileCache(profile.user.id, profile);
      if (profile.user.isMerchant) {
        void refreshMerchantModeStatus(profile.user).catch((error) => {
          console.warn("Unable to load merchant mode status", error);
        });
      } else {
        setMerchantModeStatus(null);
      }
      setSyncNotice(null);
      backendAuthFailureHandledRef.current = false;
    } catch (error) {
      console.warn("Unable to load app profile", error);
      // Settled, if not fresh: the spinner is for work in flight, and a failed
      // read is not in flight. The next foreground retries it.
      setProfileFresh(true);
      if (error instanceof AppBackendPolicyRequiredError && error.policyStatus) {
        setSyncNotice(null);
        onPolicyRequired?.(error.policyStatus);
        return;
      }
      const message = describeAppBackendIssue(error);
      setSyncNotice(message);
      if (error instanceof AppBackendAuthError && onLogout && !backendAuthFailureHandledRef.current) {
        backendAuthFailureHandledRef.current = true;
        Alert.alert(t("app.signInAgain"), message, [
          {
            text: "OK",
            onPress: () => {
              handleLogout();
            },
          },
        ]);
      }
    }
  };

  const openImproverPanel = useCallback((section: "workflows" | "credentials" = "workflows") => {
    setImproverRouteRequest((current) => ({ section, nonce: current.nonce + 1 }));
    setTab("improver");
  }, []);

  /**
   * Conversations with something unread in them, shown on the Messages tab.
   *
   * Messages are the one notification kind with no row in the notification
   * ledger — they would be the third place counting the same thing, after the
   * thread itself and the inbox's own dots — so this is where they are counted
   * instead, and the bell stays the count of everything else.
   *
   * Three things keep it honest, and the cheapest one does most of the work:
   * the Messages screen reports its own count from the inbox it already polls,
   * an arriving push bumps it immediately, and a slow poll covers the case
   * where no push can arrive at all.
   *
   * Each of those reports which conversations are unread, not just how many,
   * so a chat read here comes off the count the moment it is opened, before
   * the server has heard (pendingReads.ts). `items` is null from a server too
   * old to list them, and then the count is shown as it came.
   *
   * It counts messages, as each inbox row's bubble does. It used to count
   * conversations, so ten messages from one person showed 1 here and 10 on
   * the row, and the badge looked stuck.
   */
  const [messagesUnreadSource, setMessagesUnreadSource] = useState<{ count: number; items: UnreadItem[] | null }>({
    count: 0,
    items: [],
  });
  /** Whether the count above has been heard from a server yet — see iconBadge. */
  const messagesUnreadKnown = useRef(false);
  // Stable: the Messages screen's inbox load depends on it, and a new identity
  // on every shell render would re-run that load just as often.
  const handleInboxUnread = useCallback((items: UnreadItem[]) => {
    messagesUnreadKnown.current = true;
    setMessagesUnreadSource({ count: items.length, items });
  }, []);
  const pendingReadsVersion = usePendingReadsVersion();
  const messagesUnread = useMemo(
    () => (messagesUnreadSource.items ? countUnread(messagesUnreadSource.items) : messagesUnreadSource.count),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [messagesUnreadSource, pendingReadsVersion],
  );
  // Read by the poll without becoming one of its dependencies: a ref, so
  // changing tabs does not tear down and restart the interval.
  const messagesScreenOpenRef = useRef(false);
  messagesScreenOpenRef.current = tab === "messages" || tab === "contacts";

  const dockTabs = useMemo<DockTab[]>(() => {
    const tabs: DockTab[] = [];
    if (participateTargets.length > 0) {
      // No unread dot. Notifications are counted in exactly one place — the
      // bell — and a second indicator elsewhere either says the same thing
      // twice or, worse, disagrees with it: this one was improver-only, so a
      // volunteer's tax notice lit nothing here while the bell showed one.
      tabs.push({
        key: "participate",
        label: t("app.participate"),
        icon: participateActive ? "people-circle" : "people-circle-outline",
      });
    }
    tabs.push({ key: "map", label: t("app.map"), icon: tab === "map" ? "map" : "map-outline" });
    tabs.push({ key: "wallet", label: t("app.wallet"), icon: "wallet", center: true });
    // The dock is five slots, always. Each beta surface SWAPS the tab already
    // in its slot rather than adding one: Bulletin takes Activity's, Messages
    // takes Contacts'. Turning a beta on therefore changes what a slot leads
    // to and never how many there are, so the row does not reflow around
    // somebody's thumb when their access changes.
    if (bulletinEnabled) {
      tabs.push({ key: "bulletin", label: t("app.bulletin"), icon: tab === "bulletin" ? "newspaper" : "newspaper-outline" });
    } else {
      // Activity is still reachable from the wallet's "See all" when Bulletin
      // has the slot — this is a second way in, not the only one.
      tabs.push({ key: "activity", label: t("app.activity"), icon: tab === "activity" ? "pulse" : "pulse-outline" });
    }
    if (chatEnabled) {
      // The one dock tab with its own indicator, and for the same reason the
      // Participate tab has none: a notification is counted in exactly one
      // place. Messages are the kind that is not in the bell's ledger at all —
      // they are pushed to the phone and then counted here — so this is that one
      // place for them, and nothing above says it twice.
      tabs.push({
        key: "messages",
        label: t("app.messages"),
        icon: tab === "messages" || tab === "contacts" ? "chatbubbles" : "chatbubbles-outline",
        badge: messagesUnread,
      });
    } else {
      // Contacts holds the slot when Messages does not. It has to: Messages is
      // where Contacts lives, so without it the only remaining way in is an
      // addcontact deep link, and a screen reachable solely by link is a
      // screen nobody finds.
      tabs.push({ key: "contacts", label: t("app.contacts"), icon: tab === "contacts" ? "people" : "people-outline" });
    }
    return tabs;
  }, [bulletinEnabled, chatEnabled, messagesUnread, participateActive, participateTargets, tab]);

  const activeDockKey = useMemo<DockTabKey | null>(() => {
    if (participateActive) {
      return "participate";
    }
    if (tab === "map" || tab === "wallet") {
      return tab;
    }
    if (bulletinEnabled && tab === "bulletin") {
      return tab;
    }
    if (!bulletinEnabled && tab === "activity") {
      return "activity";
    }
    if (chatEnabled && tab === "messages") {
      return tab;
    }
    // Activity has its own slot while Bulletin does not, and otherwise lights
    // the wallet it is reached from. Contacts is part of Messages while chat is
    // on, and its own slot when it is off.
    if (tab === "activity") {
      return bulletinEnabled ? "wallet" : "activity";
    }
    if (tab === "contacts") {
      return chatEnabled ? "messages" : "contacts";
    }
    return null;
  }, [bulletinEnabled, chatEnabled, participateActive, tab]);

  // The tab as of now, for checks that run after a render or two.
  const currentTabRef = useRef(tab);
  currentTabRef.current = tab;
  // Recent tab changes, for "did that tap land?". Judged on whether the tab
  // was reached and stayed, not on where the person is when the check runs:
  // checking the current tab reported every quick Wallet → Map → Participate
  // as a dead tap. A bounce straight back (the push bug) never stays.
  const tabVisitsRef = useRef<Array<{ tab: string; at: number }>>([]);
  useEffect(() => {
    tabVisitsRef.current = [...tabVisitsRef.current.slice(-9), { tab, at: Date.now() }];
  }, [tab]);
  // Recent dock taps. Leaving a tab by tapping the dock is the person moving
  // on, not a bounce, so that visit counts as landed however short it was:
  // tapping Activity then Messages within 400 ms was reported as a dead tap.
  const dockTapsRef = useRef<number[]>([]);
  const landedOn = useCallback((expected: string, since: number) => {
    const visits = tabVisitsRef.current;
    return visits.some((visit, index) => {
      if (visit.tab !== expected || visit.at < since - 50) {
        return false;
      }
      const next = visits[index + 1];
      const leftAt = next?.at ?? Date.now();
      if (leftAt - visit.at >= TAB_SETTLED_MS) {
        return true;
      }
      return next !== undefined && dockTapsRef.current.some((at) => at >= visit.at && at <= leftAt);
    });
  }, []);

  const handleDockSelect = useCallback(
    (key: DockTabKey) => {
      dockTapsRef.current = [...dockTapsRef.current.slice(-9), Date.now()];
      const expected = key === "participate" ? (participateTargets.length === 1 ? participateTargets[0] : null) : key;
      if (expected && expected !== tab) {
        const tappedAt = Date.now();
        expectArrival(`dock: ${key}`, () => landedOn(expected, tappedAt), { from: tab });
      }
      if (key === "participate") {
        // One destination goes straight there; two offers the choice, in the
        // same sheet style the displaced tabs used to use.
        if (participateTargets.length === 1) {
          setTab(participateTargets[0]);
          return;
        }
        setShowParticipateMenu(true);
        return;
      }
      if (key === "wallet") {
        setTab("wallet");
        setWalletPane("home");
        return;
      }
      if (key === "map") {
        setMerchantMapViewMode("map");
        // Tapping the tab you are already on means "take me back to the start":
        // out of the list, and back to a sensible view of the map. Arriving
        // from another tab does not need it — the map frames itself on mount.
        if (tab === "map") {
          setMapRecenterNonce((current) => current + 1);
        }
      }
      setTab(key);
    },
    [landedOn, participateTargets, tab],
  );

  // Tab content slides in from the side the new screen sits on, so a tab change
  // reads as lateral movement rather than an instant swap.
  const tabSlideX = useRef(new Animated.Value(0)).current;
  const tabFade = useRef(new Animated.Value(1)).current;
  const previousTabOrderRef = useRef(TAB_SLIDE_ORDER.indexOf("wallet"));
  // A layout effect, so the start position is set BEFORE the new tab is
  // painted. As an ordinary effect it ran after the commit, and whenever React
  // did not flush it synchronously — a tab change from a notification, a link,
  // anything async — the new screen painted one frame at rest, then jumped
  // sideways and dimmed, then slid back: a flicker on the change itself.
  useLayoutEffect(() => {
    const nextOrder = TAB_SLIDE_ORDER.indexOf(tab);
    const previousOrder = previousTabOrderRef.current;
    if (nextOrder < 0 || nextOrder === previousOrder) {
      return;
    }
    previousTabOrderRef.current = nextOrder;
    tabSlideX.setValue(nextOrder > previousOrder ? TAB_SLIDE_DISTANCE : -TAB_SLIDE_DISTANCE);
    tabFade.setValue(0.4);
    Animated.parallel([
      Animated.spring(tabSlideX, { toValue: 0, useNativeDriver: true, friction: 10, tension: 90 }),
      Animated.timing(tabFade, { toValue: 1, duration: 180, useNativeDriver: true }),
    ]).start();
  }, [tab, tabFade, tabSlideX]);

  // Notifications are a screen now, not a modal over one. That removes a
  // workaround rather than moving it: the panel used to stash a tapped
  // notification's intent and run it from the modal's dismissal callback,
  // because asking iOS to present the W-9 tier modal while the panel was still
  // mid-dismissal made it silently drop the presentation and never retry.
  // Navigating between tabs has no such race, so the deferral is gone.

  const openVolunteerPanel = useCallback((eventId: string | null = null, signWaivers = false) => {
    setVolunteerRouteRequest((current) => ({ eventId, nonce: current.nonce + 1, signWaivers }));
    setTab("volunteer");
  }, []);

  /**
   * Opens a conversation as a screen.
   *
   * Remembers which tab we came from, because the chat covers the whole screen
   * including the dock — backing out of it has to land somewhere, and "wherever
   * you were" is the only answer that is right for a chat reached from a push,
   * from the Bulletin, and from the inbox alike.
   */
  const openChat = useCallback(
    (
      conversationId: number,
      options?: { autoFocus?: boolean; expectMessageId?: number; placeholderTitle?: string },
    ) => {
      if (!conversationId) {
        return;
      }
      setChatRoute({
        conversationId,
        autoFocus: options?.autoFocus ?? true,
        expectMessageId: options?.expectMessageId,
        placeholderTitle: options?.placeholderTitle,
      });
      // Everything that draws above a chat. A banner can now be tapped while
      // any of these is open, and the chat it opens must land on top rather
      // than underneath them.
      setChatInfoRoute(null);
      setNewMessageRoute(null);
      setContactDetailRoute(null);
    },
    [],
  );

  const openConversation = useCallback(
    (conversationId: number | null, hints?: { messageId?: number; title?: string }) => {
      if (!conversationId) {
        setMessagesRouteRequest((current) => ({ conversationId: null, nonce: current.nonce + 1 }));
        setTab("messages");
        return;
      }
      // Reached from a push or a deep link: they came to READ it, so the
      // keyboard stays down. See ChatScreen's note on autoFocus.
      tabBeforeChatRef.current = tab === "messages" || tab === "contacts" ? "messages" : tab;
      openChat(conversationId, {
        autoFocus: false,
        expectMessageId: hints?.messageId,
        placeholderTitle: hints?.title,
      });
    },
    [openChat, tab],
  );

  // A push tapped while beta access was still loading, released once it is
  // known: opened if chat is on for this person, dropped if it is not.
  useEffect(() => {
    const pending = pendingConversationRef.current;
    if (!pending || !betaKnown) {
      return;
    }
    pendingConversationRef.current = null;
    if (chatEnabled) {
      openConversation(pending.conversationId, pending);
    }
  }, [betaKnown, chatEnabled, openConversation]);

  /** Backs out of the chat stack, one layer at a time. */
  const closeChatRoute = useCallback(() => {
    setChatRoute(null);
    // The tab underneath was never changed, so there is nothing to restore
    // unless the chat was opened from outside Messages — in which case go to
    // the inbox rather than back to, say, the map, which would make a push feel
    // like it had done nothing.
    setTab((current) =>
      current === "messages" || current === "contacts" ? current : chatEnabled ? "messages" : current,
    );
  }, [chatEnabled]);

  /** Opens, or reopens, a direct thread with somebody and shows it. */
  const startConversationWith = useCallback(
    async (userId: string) => {
      if (!backendClient) {
        return;
      }
      const finished = watchForStuck("messages: start conversation");
      try {
        const conversation = await backendClient.startConversation(userId, null);
        setNewMessageRoute(null);
        openChat(conversation.id, { autoFocus: true });
      } catch (error) {
        if (error instanceof BulletinRequestError && error.code === "profile_required") {
          // The gate, not an error: they have no public profile yet, and the
          // modal is what fixes it.
          setProfileGateOpen(true);
          return;
        }
        // An answer, not a fault: the other person does not have chat yet,
        // and the message says what to do about it.
        if (!(error instanceof BulletinRequestError && error.code === "chat_not_enabled")) {
          reportHandledError("messages: start conversation", error);
        }
        showToast(
          error instanceof BulletinRequestError ? error.message : t("app.couldnTStartAConversation"),
          "error",
        );
      } finally {
        finished();
      }
    },
    [backendClient, openChat],
  );

  // Whether this account has a public profile. Read once per session, and
  // again after the gate saves one, because it decides whether the gate fires.
  useEffect(() => {
    if (!backendClient || !appUser || !chatEnabled) {
      return;
    }
    let cancelled = false;
    void backendClient
      .getMyProfile()
      .then((profile) => {
        if (!cancelled) {
          setProfileExists(profile.exists);
        }
      })
      .catch(() => {
        // Unknown rather than false: guessing "no profile" would put the gate
        // in front of somebody who already has one, on a dropped request.
        if (!cancelled) {
          setProfileExists(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appUser, backendClient, chatEnabled]);

  /**
   * The Chats tab was looked at. Puts the profile gate up the first time, if
   * there is no public profile yet.
   *
   * Asked once per launch rather than every visit: somebody who declined has
   * said so, and re-asking on every tap would be nagging. The gate comes back
   * on the next launch, and the Profile tab can set one up at any time.
   */
  const handleChatsOpened = useCallback(() => {
    if (!chatEnabled || profileGateAskedRef.current || profileExists !== false) {
      return;
    }
    profileGateAskedRef.current = true;
    setProfileGateOpen(true);
  }, [chatEnabled, profileExists]);

  const navigateToNotificationTarget = useCallback(
    (target: NotificationTarget) => {
      switch (target.kind) {
        case "volunteer-event":
          if (canAccessVolunteerPanel) {
            openVolunteerPanel(target.eventId, target.signWaivers === true);
          }
          return;
        case "volunteer":
          if (canAccessVolunteerPanel) {
            openVolunteerPanel();
          }
          return;
        case "improver":
          if (canAccessImproverPanel) {
            openImproverPanel("workflows");
          }
          return;
        case "tax":
          console.error("[w9] tax target: requesting tier modal");
          // Owing a W-9 is not tied to a role, so this cannot open a role
          // panel. The wallet is where the money is and where every signed-in
          // user can go; the escrow card refreshes with it.
          setTab("wallet");
          setWalletPane("home");
          // Clearing the dismissal is what makes the modal reopen. Someone who
          // tapped this notification is asking about the form, so putting it
          // back in front of them is the whole point of the tap.
          setW9TierDismissed(null);
          setW9TierRequested(true);
          void refreshW9Status();
          return;
        case "activity":
          setTab("activity");
          setActivityFocusHash(target.txHash ?? null);
          return;
        case "conversation":
          // Same shape as the role panels above: a push can outlive the switch
          // that showed its screen, so an arrival for a surface that is off is
          // dropped rather than sent to a tab the dock no longer has.
          //
          // But "not known yet" is not "off". On a cold start from the push,
          // beta access can still be loading, and the tap — marked handled
          // either way — was thrown away for good. It is held until the answer
          // arrives, and then opened or dropped on that answer.
          if (chatEnabled) {
            openConversation(target.conversationId, target);
          } else if (!betaKnown) {
            pendingConversationRef.current = target;
          }
          return;
        case "bulletin":
          if (bulletinEnabled) {
            setTab("bulletin");
          }
          return;
        case "url":
          // A page on our own domain is routed in-app: given to the OS it
          // would come straight back here, the app being its handler.
          if (onOpenAppLink(target.url)) {
            return;
          }
          // Leaving the app is the point here, so there is no in-app state to
          // set. A link the OS refuses to open fails silently rather than
          // throwing into a tap handler.
          void Linking.openURL(target.url).catch(() => {});
          return;
        default:
          return;
      }
    },
    [
      canAccessImproverPanel,
      betaKnown,
      bulletinEnabled,
      canAccessImproverPanel,
      canAccessVolunteerPanel,
      chatEnabled,
      onOpenAppLink,
      openConversation,
      openImproverPanel,
      openVolunteerPanel,
      refreshW9Status,
    ],
  );

  // Only the tray half of this hook is still wanted. Its list of received
  // pushes used to be added to the badge, and cannot be any more: every
  // notification the server sends now also writes a ledger row, so the two
  // describe the same arrivals and adding them counted each one twice.
  const { resolveTarget: resolveNotificationTarget } = useNotificationInbox({
    onNavigate: navigateToNotificationTarget,
  });


  // Reading a message handles its notification, the same way tapping the push
  // would: the shade clears with the unread dot rather than keeping something
  // the person has already read. Stable, because the screen calls it from an
  // effect.
  const handleConversationOpened = useCallback(
    (conversationId: number) => {
      resolveNotificationTarget({ kind: "conversation", conversationId });
      // The OS tray itself, too: see dismissConversationFromTray for why the
      // list above is not enough.
      void dismissConversationFromTray(conversationId);
    },
    [resolveNotificationTarget],
  );

  const openChatId = chatRoute?.conversationId ?? null;
  useEffect(() => {
    setOpenConversation(openChatId);
    return () => setOpenConversation(null);
  }, [openChatId]);

  /**
   * The server-side notification ledger behind the Notifications screen.
   *
   * Kept beside the local push mirror rather than replacing it, because the
   * two do different jobs. The mirror knows about the OS tray — what is still
   * sitting in the notification shade, and how to clear it — which the server
   * cannot know. The ledger is the history, and the only place internal alerts
   * exist at all.
   */
  const {
    feed: notificationFeed,
    loading: notificationsLoading,
    loadingMore: notificationsLoadingMore,
    error: notificationsError,
    unseenCount: serverUnseenCount,
    refresh: refreshNotificationFeed,
    loadMore: loadMoreNotifications,
    markSeen: markNotificationsSeen,
    runAction: runNotificationAction,
  } = useNotificationFeed({
    client: backendClient ?? null,
    userId: appUser?.id ?? null,
    isActive: useCallback(() => appIsActiveRef.current, []),
  });

  /**
   * The screen's feed, with the derived condition entries folded in.
   *
   * Two sources have to meet here because they are stored differently and
   * neither can be moved. The ledger is rows in a table, so it has history and
   * pagination. The W-9 and payout entries are derived from live state on every
   * request — nothing is stored but a seen marker — so they have no history at
   * all and can only ever be active. Folding them in as active rows is the
   * honest representation of that: they appear while their condition holds and
   * they do not accumulate anywhere afterwards.
   *
   * Their ids are negated so they cannot collide with a ledger row's id, which
   * the list uses as its key and the seen call uses as its subject.
   *
   * The `seen` filter is what makes the two acking rules meet. A payout entry
   * acks on view, so the server marks it and it stops arriving here — correct,
   * because it has no history row to drop into and nothing is being asked of
   * anybody. A tax entry never reports itself seen, however many times it has
   * been looked at, so it keeps arriving and stays at the top until the W-9 is
   * on file. The rule lives on the server (structs.NotificationAcksOnView);
   * this filter just honours whatever it says.
   */
  const screenNotificationFeed = useMemo<AppNotificationFeed | null>(() => {
    if (!notificationFeed) {
      return null;
    }
    const derived = (improverNotifications?.notifications ?? [])
      .filter((entry) => !entry.seen)
      .map((entry, index) => ({
        id: -(index + 1),
        kind: entry.type,
        title: entry.title,
        body: entry.body,
        createdAt: entry.createdAt * 1000,
        // Routed by the entry's own type, which is the same string a real push
        // of this kind carries — so targetFromData sends a tap to the same
        // place either way, and neither has to know about the other.
        data: { type: entry.type } as Record<string, string>,
        seen: false,
        internal: null,
      }));
    if (derived.length === 0) {
      return notificationFeed;
    }
    return {
      ...notificationFeed,
      active: [...notificationFeed.active, ...derived],
      unseenCount: notificationFeed.unseenCount + derived.length,
    };
  }, [improverNotifications, notificationFeed]);

  // Spinners that should never spin for long: a feed or a history that never
  // arrives is reported rather than left as a screen that "loads forever".
  useStuckWatch("notifications: load feed", tab === "notifications" && notificationsLoading && !screenNotificationFeed);
  useStuckWatch("activity: load transactions", tab === "activity" && !activityTransactionsLoaded);

  /**
   * What the bell's badge counts.
   *
   * Outstanding things, not unread ones — but what counts as outstanding now
   * differs by kind, and that is the change this screen brought. An ordinary
   * notification stops counting once it has been looked at. An internal alert
   * keeps counting until it is dealt with, however many times somebody has
   * scrolled past it, because a merchant waiting on approval is still waiting.
   *
   * A tax notice is the strictest case: it is outstanding from the moment it
   * is raised until the form is filed, and no amount of looking at it counts.
   *
   * One source, deliberately. The server's number covers the whole ledger
   * rather than the page in hand, and every notification that reaches a device
   * is in it.
   */
  const panelNotificationCount = screenNotificationFeed?.unseenCount ?? serverUnseenCount;

  /**
   * The number on the app's icon: everything waiting — unread messages, as
   * the dock's Messages badge counts them, and what the bell counts.
   *
   * iOS draws no count on an icon unless something sets one, and nothing did,
   * so the icon stayed bare however much was waiting. Pushes now carry the
   * number while the app is closed (push_badge.go in the backend). This keeps
   * it right while the app runs and the counts move with no push to say so: a
   * chat read, a notification looked at.
   *
   * Only once both counts have been heard from the server. Before that they
   * read 0, and an app woken in the background — to send a reply typed into a
   * notification, say — would clear a correct number and could be suspended
   * before putting it back.
   */
  const iconBadge = (chatEnabled ? messagesUnread : 0) + panelNotificationCount;
  const iconBadgeKnown =
    Boolean(appUser) &&
    (notificationFeed !== null || screenNotificationFeed != null) &&
    (!chatEnabled || messagesUnreadKnown.current);
  useEffect(() => {
    if (!iconBadgeKnown) {
      return;
    }
    void Notifications.setBadgeCountAsync(iconBadge).catch(() => {});
  }, [iconBadge, iconBadgeKnown]);
  // And again every time the app comes back to the front. A push that landed
  // while it was in the background put its own number on the icon, and the
  // effect above runs only when the app's count moves — so with the count
  // already right (0, say) the push's 1 stayed however often the app was
  // opened, until something else changed.
  const iconBadgeRef = useRef<number | null>(null);
  iconBadgeRef.current = iconBadgeKnown ? iconBadge : null;
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active" && iconBadgeRef.current !== null) {
        void Notifications.setBadgeCountAsync(iconBadgeRef.current).catch(() => {});
      }
    });
    return () => subscription.remove();
  }, []);

  // Reaching a screen under your own steam handles the notification for it just
  // as tapping it would, so it clears from our list and the OS tray together.
  useEffect(() => {
    if (tab === "activity") {
      resolveNotificationTarget({ kind: "activity" });
    }
    if (tab === "improver") {
      resolveNotificationTarget({ kind: "improver" });
    }
  }, [resolveNotificationTarget, tab]);

  useEffect(() => {
    if (tab === "volunteer" && volunteerRouteRequest.eventId) {
      resolveNotificationTarget({ kind: "volunteer-event", eventId: volunteerRouteRequest.eventId });
    }
  }, [resolveNotificationTarget, tab, volunteerRouteRequest.eventId]);

  // Volunteer pushes (reminders, organizer blasts) carry {type, event_id}, so a
  // tap lands on the event rather than the tab. Matching the `volunteer_event_`
  // prefix rather than an explicit list means a new kind routes correctly
  // without an app release. Covers a warm tap and the cold start where the
  // notification is what launched the app.
  //
  // Each tap is routed once. The OS keeps answering getLastNotificationResponse
  // with the notification that launched the app for as long as the app runs,
  // and the callbacks below are rebuilt on most renders, so without this every
  // tab change re-ran the launch tap and pulled the person straight back to
  // where it pointed: the dock looked dead after opening a payment push.
  // A notification that points at a tab should leave the person on it.
  const expectNotificationArrival = useCallback((target: NotificationTarget, from: "push" | "list") => {
    const expected =
      target.kind === "activity" ? "activity" : target.kind === "tax" ? "wallet" : target.kind === "bulletin" ? "bulletin" : null;
    if (expected && expected !== currentTabRef.current) {
      const tappedAt = Date.now();
      expectArrival(`notification: ${target.kind}`, () => landedOn(expected, tappedAt), { from });
    }
  }, [landedOn]);
  const routedNotificationResponsesRef = useRef(new Set<string>());
  // Read when a reply arrives rather than listed below: the listener should not
  // be torn down and re-added every time the client is rebuilt.
  const replyClientRef = useRef(backendClient);
  replyClientRef.current = backendClient;
  useEffect(() => {
    const routeFromResponse = (response: Notifications.NotificationResponse | null) => {
      if (!response) {
        return;
      }
      const key = `${response.notification.request.identifier}:${response.actionIdentifier}`;
      if (routedNotificationResponsesRef.current.has(key)) {
        return;
      }
      routedNotificationResponsesRef.current.add(key);
      // A reply typed into the push is sent, not opened: the point of
      // answering from the banner is not having to come into the app.
      if (isNotificationReply(response)) {
        recordStep("notification", "replied from a push");
        const client = replyClientRef.current;
        void sendNotificationReply(
          response,
          client ? (conversationId, body) => client.sendConversationMessage(conversationId, body, null) : null,
        );
        return;
      }
      const data = response.notification.request.content.data as Record<string, unknown> | undefined;
      const parsed = targetFromData(data);
      // The push's own title — the person, or the group — for the chat header
      // while the thread is still loading.
      const pushTitle = response.notification.request.content.title?.trim();
      const target =
        parsed.kind === "conversation" && pushTitle ? { ...parsed, title: pushTitle } : parsed;
      recordStep("notification", "opened from a push", { target: target.kind });
      expectNotificationArrival(target, "push");
      navigateToNotificationTarget(target);
      resolveNotificationTarget(target);
    };

    void Notifications.getLastNotificationResponseAsync()
      .then(routeFromResponse)
      .catch(() => {
        // No launch notification, or the module is unavailable in this runtime.
      });
    const subscription = Notifications.addNotificationResponseReceivedListener(routeFromResponse);
    return () => subscription.remove();
  }, [expectNotificationArrival, navigateToNotificationTarget, resolveNotificationTarget]);

  const handleImproverUpdated = useCallback((nextImprover: AppImprover) => {
    setAppImprover(nextImprover);
    if (nextImprover.status === "approved") {
      setAppUser((current) => (current ? { ...current, isImprover: true } : current));
    }
  }, []);

  const handleImproverCredentialDataUpdated = useCallback(
    (payload: { credentialTypes: AppGlobalCredentialType[]; credentialRequests: AppCredentialRequest[] }) => {
      setImproverCredentialTypes(payload.credentialTypes);
      setImproverCredentialRequests(payload.credentialRequests);
    },
    [],
  );

  const refreshImproverCredentialRequests = useCallback(async () => {
    if (!backendClient || !canAccessImproverPanel) {
      setImproverCredentialTypes([]);
      setImproverCredentialRequests([]);
      setImproverCredentialRequestsLoading(false);
      return;
    }

    setImproverCredentialRequestsLoading(true);
    try {
      const [nextCredentialTypes, nextCredentialRequests] = await Promise.all([
        backendClient.getCredentialTypes(),
        backendClient.getImproverCredentialRequests(),
      ]);
      setImproverCredentialTypes(nextCredentialTypes);
      setImproverCredentialRequests(nextCredentialRequests);
    } catch (error) {
      console.warn("Unable to load pending improver credential requests", error);
    } finally {
      setImproverCredentialRequestsLoading(false);
    }
  }, [backendClient, canAccessImproverPanel]);

  useEffect(() => {
    void refreshImproverCredentialRequests();
  }, [refreshImproverCredentialRequests]);

  const refreshImproverNotifications = useCallback(async () => {
    // Loaded for every signed-in user, not just improvers.
    //
    // The feed used to be improver-only because workflow payouts were the only
    // thing in it. Tax notices are not role-scoped — anyone who earns past the
    // reporting threshold gets one — and the server-side query already filters
    // workflow rows by assignment, so a non-improver simply receives none of
    // them rather than someone else's.
    if (!backendClient || !appUser) {
      setImproverNotifications(null);
      return;
    }
    try {
      setImproverNotifications(await backendClient.getImproverNotifications());
    } catch (error) {
      // A notification feed is never worth interrupting the panel for.
      console.warn("Unable to load notifications", error);
    }
  }, [backendClient, appUser]);

  useEffect(() => {
    void refreshImproverNotifications();
  }, [refreshImproverNotifications]);

  // Keeps the badge and the tab dot honest while the app is open — the feed is
  // derived from live state, so entries resolve themselves without any action.
  // Only polls while foregrounded, matching the transaction pollers: a
  // backgrounded timer burns battery and network for a badge nobody can see,
  // and the AppState listener re-syncs on the way back in anyway.
  useEffect(() => {
    // Polled for every signed-in user, matching the fetch above: a merchant who
    // owes a W-9 needs the badge to keep up just as much as an improver does.
    if (!backendClient || !appUser) {
      return;
    }
    const interval = setInterval(() => {
      if (appIsActiveRef.current) {
        void refreshImproverNotifications();
      }
    }, IMPROVER_NOTIFICATION_POLL_MS);
    return () => clearInterval(interval);
  }, [appUser, backendClient, refreshImproverNotifications]);

  const messagesUnreadSeq = useRef(0);
  const refreshMessagesUnread = useCallback(async () => {
    // Nothing shows this count when the tab is gone, so asking for it is a
    // request made for nobody. Gated here rather than at the call sites so the
    // one-shot and the interval cannot disagree.
    if (!backendClient || !appUser || !chatEnabled) {
      setMessagesUnreadSource({ count: 0, items: [] });
      return;
    }
    // The newest request wins. A read's confirmation asks again, and the answer
    // to a request sent before it must not land last and put the read back.
    const seq = ++messagesUnreadSeq.current;
    try {
      const summary = await backendClient.getMessagingSummary();
      if (seq !== messagesUnreadSeq.current) {
        return;
      }
      messagesUnreadKnown.current = true;
      setMessagesUnreadSource({ count: summary.unread_conversations, items: summary.unread ?? null });
    } catch {
      // Left at its last value. A failed request is not evidence that nothing
      // is waiting, and clearing the badge on a dropped connection is the one
      // wrong answer here.
    }
  }, [appUser, backendClient, chatEnabled]);

  useEffect(() => {
    void refreshMessagesUnread();
  }, [refreshMessagesUnread]);

  // Reads go to the server from pendingReads.ts, through whoever is signed in.
  useEffect(() => {
    if (!backendClient || !appUser) {
      bindReadSender(null);
      return;
    }
    bindReadSender((conversationId, upTo) => backendClient.markConversationRead(conversationId, upTo));
    return () => bindReadSender(null);
  }, [appUser, backendClient]);

  // Once the server has a read, its count agrees, so it is asked again. Not
  // while the Messages screen is up: the server tells this device about its
  // own read over the socket, and that screen re-reads the inbox on it.
  useEffect(
    () =>
      onReadConfirmed(() => {
        if (!messagesScreenOpenRef.current) {
          void refreshMessagesUnread();
        }
      }),
    [refreshMessagesUnread],
  );

  useEffect(() => {
    if (!backendClient || !appUser || !chatEnabled) {
      return;
    }
    const interval = setInterval(() => {
      // Not while the Messages screen is up: it polls the inbox every fifteen
      // seconds and reports the count from that, so this would be a second
      // request for an answer already on screen.
      if (appIsActiveRef.current && !messagesScreenOpenRef.current) {
        void refreshMessagesUnread();
      }
    }, MESSAGES_UNREAD_POLL_MS);
    return () => clearInterval(interval);
  }, [appUser, backendClient, chatEnabled, refreshMessagesUnread]);

  // The badge, for a device with no live socket.
  //
  // This was the main path. It is now the fallback: the backend suppresses a
  // message push for any device holding a socket, and the socket's own handler
  // moves the badge instead. What is left for this is the device that has just
  // been woken, or whose socket has dropped without reconnecting yet — which is
  // exactly the case a push is for.
  //
  // Both paths re-read the server's count rather than incrementing, because two
  // messages in one conversation are one unread conversation and only the
  // server knows that.
  useEffect(() => {
    if (!backendClient || !appUser) {
      return;
    }
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
      if (data.type !== "bulletin_message") {
        return;
      }
      // Counted by the server rather than incremented here: two messages in
      // one conversation are one unread conversation, which only the server
      // knows.
      void refreshMessagesUnread();
    });
    return () => subscription.remove();
  }, [appUser, backendClient, refreshMessagesUnread]);

  // A silent "this was handled" push that lands while the app is open. The
  // background task covers a closed app; in the foreground it does not run.
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener((notification) => {
      const dismissal = dismissalFromPayload(notification.request.content.data);
      if (!dismissal) {
        return;
      }
      if (dismissal.internalId) {
        dismissBanner(`internal:${dismissal.internalId}`);
      }
      void dismissTeamNotificationFromTray(dismissal.alertKey, dismissal.internalId);
      void refreshNotificationFeed({ silent: true });
    });
    return () => subscription.remove();
  }, [dismissBanner, refreshNotificationFeed]);

  // Each time the list is fetched, the tray is held to it: a team notification
  // in the tray that is no longer live was handled while its silent push was
  // lost (iOS rations them), and goes. Ten seconds of margin, so one that
  // arrived while the list was loading is not mistaken for handled.
  useEffect(() => {
    if (!notificationFeed) {
      return;
    }
    const live = new Set<number>();
    for (const item of notificationFeed.active) {
      if (item.internal && !item.internal.resolved) {
        live.add(item.internal.id);
      }
    }
    void dismissSettledTeamNotifications(live, Date.now() - 10_000);
  }, [notificationFeed]);

  // ── In-app banners ────────────────────────────────────────────────────────
  //
  // The backend suppresses a push for any device holding a live socket and
  // sends the event here instead, so this is where a notification becomes
  // visible while the app is open. Two rules decide whether a banner is drawn:
  //
  //   1. Never for a message in the conversation that is already on screen.
  //      That is the whole point — a banner over the chat you are reading is
  //      the thing the system notification was doing wrong.
  //   2. Never for something you did. The server already excludes the actor
  //      from a message fan-out; this covers the rest.
  //
  // A tap routes through the same navigateToNotificationTarget a real push
  // does, so there is one destination table and both paths use it.
  // ── Why the handler is a ref and the subscription has one dependency ───────
  //
  // Written the obvious way, this effect depended on the open conversation, on
  // openConversation (which depends on the current tab) and on half a dozen
  // other callbacks — so it tore down and re-subscribed on every tab change and
  // every chat open. Nothing was replayed by that, since subscribe() does not
  // buffer, but it put the one piece of notification state that has to outlive
  // a tab change on the same lifecycle as the tab.
  //
  // Holding the body in a ref that is refreshed on every render instead gives
  // both halves: the handler always reads current values, and the socket is
  // subscribed once for the life of the connection.
  const bannerHandlerRef = useRef<(event: RealtimeEvent) => void>(() => {});
  bannerHandlerRef.current = (event) => {
      if (event.kind === "message.new") {
        const message = event.data as ChatMessage | undefined;
        const conversationId = event.conversation_id;
        if (!message || !conversationId) {
          return;
        }
        // Rule 1.
        if (chatRoute?.conversationId === conversationId) {
          return;
        }
        // The badge. This used to be the push listener's job, and the backend
        // now suppresses that push for any device holding this socket — so
        // without this line the count simply stops moving for anybody with the
        // app open, which is everybody this event reaches.
        void refreshMessagesUnread();
        // Into the thread's cached copy, so opening it — from the banner below,
        // or the inbox — shows this message at once.
        mergeIntoCachedThread(conversationId, message);

        // A muted thread still counts — the badge above — but does not
        // interrupt. The server marks it, by the same rules its push follows.
        if (event.notice?.silent) {
          return;
        }

        // Worded by the server, the same title and line its push carries —
        // Telegram's shape, with the group as the title and "Maria: " on the
        // line in a group, the person as the title in a direct thread. The
        // fallback is only for a server too old to send a notice.
        const notice = event.notice;
        const fallbackLine =
          message.kind === "payment" ? "Sent you SFLUV" : message.body?.trim() || "Sent an attachment";
        let title = notice?.title || message.sender_name?.trim() || t("app.newMessage");
        let body = notice?.body || fallbackLine;
        let spoken = notice?.spoken;
        // What you saved the sender as, if you did — as their push now says
        // too (noticeAsCalled, on the server). The notice is one wording for
        // every member of the thread, so it carries their profile name; only
        // the name is swapped, where the server put it.
        const senderId = notice?.sender_id || message.sender_id;
        const profileName = notice?.sender_name || message.sender_name?.trim() || "";
        const calledName = contactNameFor(senderId, profileName);
        if (profileName && calledName !== profileName) {
          if (notice?.is_group) {
            if (body.startsWith(`${profileName}: `)) {
              body = `${calledName}: ${body.slice(profileName.length + 2)}`;
            }
          } else if (title === profileName) {
            title = calledName;
          }
          if (spoken?.startsWith(`${profileName} `)) {
            spoken = `${calledName}${spoken.slice(profileName.length)}`;
          }
        }
        // Keyed on the message row, which is the same key the push path uses,
        // so a message that arrives down both is banner'd once.
        showBanner({
          id: `message:${message.id}`,
          title,
          body,
          spoken,
          hint: notice?.is_group ? t("app.inOpensTheConversation", { title }) : t("app.opensTheConversation"),
          // The group's picture for a group, the person's for a direct thread.
          avatar: notice?.is_group
            ? { name: title, conversationId, iconAttachmentId: notice.icon_attachment_id }
            : {
                name: calledName || title,
                userId: senderId,
              },
          // The message it announced travels with the tap, so a thread whose
          // cached copy lacks it catches up rather than opening without it.
          onPress: () => openConversation(conversationId, { messageId: message.id, title }),
        });
        return;
      }

      if (event.kind === "notification.resolved") {
        // Somebody handled a team notification this person also got: gone
        // from the list, any banner showing it, and the phone's tray, now.
        const resolved = event.data as { internal_id?: number; alert_key?: string } | undefined;
        const internalId = resolved?.internal_id ? String(resolved.internal_id) : "";
        if (internalId) {
          dismissBanner(`internal:${internalId}`);
        }
        void refreshNotificationFeed({ silent: true });
        void dismissTeamNotificationFromTray(resolved?.alert_key ?? "", internalId);
        return;
      }

      if (event.kind === "notification") {
        const payload = event.data as
          | { title?: string; body?: string; data?: Record<string, string> }
          | undefined;
        if (!payload?.title && !payload?.body) {
          return;
        }
        // The list and its count catch up whether or not a banner is drawn.
        void refreshNotificationFeed({ silent: true });
        const target = targetFromData(payload?.data);
        // Already where it points: the list it lands in is on screen.
        if (tab === "notifications") {
          return;
        }
        if (target.kind === "conversation" && chatRoute?.conversationId === target.conversationId) {
          return;
        }
        // Keyed on the server's own id where the event carries one, so the
        // banner can be taken down again when the notification is handled.
        // Otherwise not Date.now(): an id minted from the clock is unique by
        // construction, which defeats the dedupe below it. The id is then the
        // content, bucketed by the minute: a re-send lands in the same bucket
        // and is dropped, while the same text genuinely sent again later still
        // gets its banner.
        const bucket = Math.floor(Date.now() / 60_000);
        const internalId = payload?.data?.internal_id;
        const notificationId = payload?.data?.notification_id;
        showBanner({
          id: internalId
            ? `internal:${internalId}`
            : notificationId
              ? `notification:${notificationId}`
              : `notification:${bucket}:${payload?.title ?? ""}:${payload?.body ?? ""}`,
          title: payload?.title || "SFLuv",
          body: payload?.body || "",
          icon: "notifications",
          onPress: () => {
            // The banner shows over a chat now, and these targets are tabs: the
            // chat stack is closed first, or the navigation happens invisibly
            // underneath it and closing the chat then sends you to Messages.
            setChatRoute(null);
            setChatInfoRoute(null);
            setNewMessageRoute(null);
            setContactDetailRoute(null);
            navigateToNotificationTarget(target);
            resolveNotificationTarget(target);
          },
        });
        return;
      }

      if (event.kind === "beta.changed") {
        // Messaging turning on mid-session. Re-read rather than trusting the
        // event's list, so the dock is built from the same source it always is.
        void (async () => {
          if (!backendClient || !betaUserId) {
            return;
          }
          try {
            const access = await backendClient.getMyBetaAccess();
            setBetaAccess(access);
            void saveBetaCache(betaUserId, access);
          } catch {
            // The next launch picks it up.
          }
        })();
      }
  };

  useEffect(() => {
    return subscribeRealtime((event) => bannerHandlerRef.current(event));
  }, [subscribeRealtime]);


  const handleMarkImproverNotificationsSeen = useCallback(async () => {
    // Ungated for the same reason the fetch is: a non-improver can hold a tax
    // notice, and a badge that will not clear is worse than no badge.
    if (!backendClient || !appUser) {
      return;
    }
    try {
      // The POST returns the updated feed, so there is no follow-up read.
      setImproverNotifications(await backendClient.markImproverNotificationsSeen());
    } catch (error) {
      console.warn("Unable to mark improver notifications seen", error);
    }
  }, [appUser, backendClient]);

  /**
   * Opens the Notifications screen.
   *
   * Viewing it marks ordinary notifications seen, which is the rule for them:
   * a receipt for a payment has done its job once it has been read, and a
   * badge that will not clear for notifications somebody has read teaches
   * people to ignore the badge.
   *
   * Two kinds are explicitly not covered, and the server is what refuses
   * them rather than this call: internal alerts, so a merchant waiting on
   * approval is still waiting after somebody has scrolled past it; and the
   * W-9 notices, which are answered by filing the form and by nothing else.
   */
  const openNotificationPanel = useCallback(() => {
    setTab("notifications");
    // Two sources, two seen records. The ledger's and the derived feed's are
    // separate tables and neither call covers the other.
    void refreshNotificationFeed({ silent: true }).then(() => markNotificationsSeen());
    void refreshImproverNotifications().then(() => handleMarkImproverNotificationsSeen());
  }, [
    handleMarkImproverNotificationsSeen,
    markNotificationsSeen,
    refreshImproverNotifications,
    refreshNotificationFeed,
  ]);

  // Reminder settings live on the backend, not in device preferences, because
  // the backend is what sends the push at a time this app may not be running.
  useEffect(() => {
    if (!backendClient || !canAccessVolunteerPanel) {
      setVolunteerReminderPreferences(null);
      return;
    }
    let cancelled = false;
    void backendClient
      .getVolunteerReminderPreferences()
      .then((next) => {
        if (!cancelled) {
          setVolunteerReminderPreferences(next);
        }
      })
      .catch((error) => {
        console.warn("Unable to load volunteer reminder settings", error);
      });
    return () => {
      cancelled = true;
    };
  }, [backendClient, canAccessVolunteerPanel]);

  const handleUpdateVolunteerReminderPreferences = useCallback(
    async (next: AppVolunteerReminderPreferences) => {
      if (!backendClient) {
        return;
      }
      const previous = volunteerReminderPreferences;
      setVolunteerReminderPreferences(next);
      try {
        const saved = await backendClient.updateVolunteerReminderPreferences(next);
        setVolunteerReminderPreferences(saved);
      } catch (error) {
        // Roll back rather than leave a toggle showing a state the server rejected.
        setVolunteerReminderPreferences(previous);
        showToast(describeAppBackendIssue(error), "error");
      }
    },
    [backendClient, volunteerReminderPreferences],
  );

  useEffect(() => {
    if (!backendClient || !appUser?.isMerchant) {
      return;
    }

    let cancelled = false;
    const pollMerchantModeStatus = async () => {
      if (cancelled || !appIsActiveRef.current) {
        return;
      }

      try {
        await refreshMerchantModeStatus();
      } catch (error) {
        console.warn("Unable to refresh merchant mode status", error);
      }
    };

    const interval = setInterval(() => {
      void pollMerchantModeStatus();
    }, MERCHANT_MODE_STATUS_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [appUser?.isMerchant, backendClient, merchantModeInstallationID]);

  const ensureTransactionMerchantLabels = async (transactions: AppTransaction[]) => {
    if (!backendClient || transactions.length === 0) {
      return;
    }

    const contactAddresses = new Set(contacts.map((contact) => contact.address.toLowerCase()));
    const knownMerchantAddresses = new Set(
      locations
        .map((location) => location.payToAddress?.toLowerCase())
        .filter((address): address is string => Boolean(address)),
    );

    const uniqueAddresses = new Set<string>();
    for (const tx of transactions) {
      uniqueAddresses.add(tx.from.toLowerCase());
      uniqueAddresses.add(tx.to.toLowerCase());
    }

    const toLookup = Array.from(uniqueAddresses).filter((address) => {
      if (contactAddresses.has(address) || knownMerchantAddresses.has(address)) {
        return false;
      }
      return !Object.prototype.hasOwnProperty.call(merchantLabelsRef.current, address);
    });

    if (toLookup.length === 0) {
      return;
    }

    const resolvedLabels = await Promise.all(
      toLookup.map(async (address) => ({
        address,
        label: await backendClient.lookupMerchantWalletLabel(address),
      })),
    );

    setMerchantLabelsByAddress((current) => {
      const next = { ...current };
      for (const entry of resolvedLabels) {
        next[entry.address] = entry.label?.trim() || "";
      }
      return next;
    });
  };

  const openSendDraft = (draft: SendDraft, options?: SendDraftOptions) => {
    setSendDraft(draft);
    setSendReturnTab(options?.returnTab ?? null);
    setTab("wallet");
    setWalletPane("send");
  };

  const openRedeemFlowForCode = React.useCallback((code: string) => {
    setTab("wallet");
    setWalletPane("home");
    const normalizedCode = code.trim().toLowerCase();
    setRedeemFlow((current) => {
      if (
        current &&
        current.code.trim().toLowerCase() === normalizedCode &&
        (current.stage === "awaiting_wallet" ||
          current.stage === "redeeming" ||
          current.stage === "pending" ||
          current.stage === "success")
      ) {
        return current;
      }

      return {
        code,
        stage: "awaiting_wallet",
      };
    });
  }, []);

  const [emailLinkFlow, setEmailLinkFlow] = useState<EmailLinkFlow | null>(null);
  const emailLinkFlowIdRef = useRef(0);
  /**
   * An invitation refused because it went to another address, held for this
   * session: verifying an address is what fixes that, and the verification
   * link lands here too.
   */
  const joinAwaitingEmailRef = useRef<string | null>(null);
  const startEmailLinkFlow = useCallback((kind: EmailLinkFlow["kind"], token: string, workingBody?: string) => {
    emailLinkFlowIdRef.current += 1;
    setEmailLinkFlow({
      id: emailLinkFlowIdRef.current,
      kind,
      token,
      stage: "waiting",
      card: workingCard(kind, workingBody),
    });
  }, []);

  useEffect(() => {
    if (!pendingLinkIntent) {
      return;
    }
    if (handledPendingLinkIdRef.current === pendingLinkIntent.id) {
      return;
    }
    handledPendingLinkIdRef.current = pendingLinkIntent.id;

    const { link } = pendingLinkIntent;
    if (link.type === "pay") {
      if (merchantModeActive) {
        Alert.alert(t("app.merchantMode"), t("app.sendingIsDisabledOnThis"));
        onConsumePendingLink();
        return;
      }
      openSendDraft({
        recipient: link.address,
        recipientKind: "payment-link",
        source: "sfluv-link",
      });
      onConsumePendingLink();
      return;
    }

    if (link.type === "request") {
      if (merchantModeActive) {
        Alert.alert(t("app.merchantMode"), t("app.sendingIsDisabledOnThis"));
        onConsumePendingLink();
        return;
      }
      openSendDraft({
        recipient: link.address,
        amount: link.amount,
        memo: link.memo,
        tipToAddress: link.tipToAddress,
        recipientKind: "payment-link",
        source: "sfluv-link",
      });
      onConsumePendingLink();
      return;
    }

    if (link.type === "addcontact") {
      setPendingContactAddress(link.address);
      setTab("contacts");
      onConsumePendingLink();
      return;
    }

    // ── Reference links ─────────────────────────────────────────────────────
    //
    // Someone shared a thing with us. Each lands on the surface that already
    // shows that thing rather than on a copy of it.
    if (link.type === "event") {
      openVolunteerPanel(link.eventId);
      onConsumePendingLink();
      return;
    }

    if (link.type === "merchant") {
      // Opens the map's own merchant sheet, which is the one place a listing is
      // shown. Harmless if the id is not in `locations` — MapScreen simply
      // finds nothing and the map opens unfocused.
      setMapFocusLocationId(link.locationId);
      setTab("map");
      onConsumePendingLink();
      return;
    }

    if (link.type === "transaction") {
      // Only the recipient's own transfers are in their history, so a shared
      // transaction usually is not — Activity, with a word about why, beats a
      // sheet that cannot be filled in.
      setTab("activity");
      showToast(t("app.openingYourActivitySharedTransactions"), "info");
      onConsumePendingLink();
      return;
    }

    // ── Links from SFLuv's emails ───────────────────────────────────────────
    //
    // Finished here rather than handed to the web page, because the app is
    // where the link landed and is already signed in.
    if (link.type === "orgjoin" || link.type === "verifyemail") {
      if (merchantModeActive) {
        Alert.alert(t("app.merchantMode"), t("emailLinks.merchantModeOn"));
        onConsumePendingLink();
        return;
      }
      startEmailLinkFlow(link.type === "orgjoin" ? "join" : "verify", link.token);
      onConsumePendingLink();
      return;
    }

    if (link.type === "screen") {
      // A till keeps its own screen; the kiosk effect would put it back anyway.
      if (!merchantModeActive) {
        setTab(link.screen);
        if (link.screen === "wallet") {
          setWalletPane("home");
        }
      }
      onConsumePendingLink();
      return;
    }

    // Opened by the root before they reach here; kept so nothing is dropped.
    if (link.type === "web") {
      void openWebPage(link.href);
      onConsumePendingLink();
      return;
    }
    if (link.type === "home") {
      onConsumePendingLink();
      return;
    }

    // Everything left is a redeem code; the checks above are exhaustive over
    // the rest, so this is reached only for that one.
    openRedeemFlowForCode(link.code);
    onConsumePendingLink();
  }, [
    merchantModeActive,
    onConsumePendingLink,
    openRedeemFlowForCode,
    openVolunteerPanel,
    pendingLinkIntent,
    startEmailLinkFlow,
  ]);

  /**
   * Runs a waiting email link once it can run.
   *
   * Verifying needs no session, so it goes at once. Joining waits for the
   * account bootstrap: the backend refuses an account it has not finished
   * creating, and on a cold start from the email that is a few seconds after
   * sign-in. A bootstrap that failed is said plainly, with a way to try again.
   */
  useEffect(() => {
    if (!emailLinkFlow || emailLinkFlow.stage !== "waiting") {
      return;
    }
    const flow = emailLinkFlow;
    if (flow.kind === "join") {
      if (!backendBootstrapReady && runtime.error) {
        setEmailLinkFlow({
          ...flow,
          stage: "done",
          card: { tone: "error", title: t("emailLinks.offlineTitle"), body: runtime.error, retry: true },
        });
        return;
      }
      if (!backendClient || !backendBootstrapReady) {
        return;
      }
    }

    setEmailLinkFlow({ ...flow, stage: "running" });
    const finish = (card: EmailLinkCard) => {
      setEmailLinkFlow((current) => (current && current.id === flow.id ? { ...current, stage: "done", card } : current));
    };

    if (flow.kind === "verify") {
      void publicBackendClient
        .verifyEmailToken(flow.token)
        .then((outcome) => {
          // An invitation refused for its address, and now an address verified:
          // very likely the one it was sent to, so it is tried again rather than
          // leaving the person to find the invite email a second time.
          const heldJoin = joinAwaitingEmailRef.current;
          if (outcome.status === "verified" && heldJoin && backendClient) {
            joinAwaitingEmailRef.current = null;
            startEmailLinkFlow("join", heldJoin, t("emailLinks.verifiedThenJoining"));
            return;
          }
          finish(verifyOutcomeCard(outcome));
        })
        .catch(() => finish(verifyOutcomeCard({ status: "failed" })));
      return;
    }

    void (async () => {
      try {
        const outcome = await backendClient!.joinOrganization(flow.token);
        if (outcome.status === "wrong_email") {
          joinAwaitingEmailRef.current = flow.token;
        } else {
          joinAwaitingEmailRef.current = null;
        }
        if (outcome.status === "joined") {
          // Membership brings the organization's roles with it; the profile
          // carries them.
          void loadAppProfile();
        }
        finish(joinOutcomeCard(outcome));
      } catch (error) {
        if (error instanceof AppBackendPolicyRequiredError && error.policyStatus) {
          setEmailLinkFlow((current) => (current && current.id === flow.id ? null : current));
          onPolicyRequired?.(error.policyStatus);
          return;
        }
        finish(
          error instanceof AppBackendAuthError
            ? { tone: "error", title: t("app.signInAgain"), body: t("emailLinks.sessionEndedBody") }
            : joinOutcomeCard({ status: "failed" }),
        );
      }
    })();
    // loadAppProfile is a plain function, new each render; it is called, not watched.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backendBootstrapReady, backendClient, emailLinkFlow, publicBackendClient, runtime.error, startEmailLinkFlow]);

  const retryEmailLinkFlow = useCallback(() => {
    if (!emailLinkFlow) {
      return;
    }
    if (runtime.error && !backendBootstrapReady) {
      onRetryConnection?.();
    }
    startEmailLinkFlow(emailLinkFlow.kind, emailLinkFlow.token);
  }, [backendBootstrapReady, emailLinkFlow, onRetryConnection, runtime.error, startEmailLinkFlow]);

  const openEmailLinkWebPage = useCallback(
    (path: string) => {
      setEmailLinkFlow(null);
      void openWebPage(webAppURL(path, clientConfig));
    },
    [clientConfig],
  );

  useEffect(() => {
    if (!redeemFlow || redeemFlow.stage !== "awaiting_wallet") {
      return;
    }
    if (runtime.error) {
      setRedeemFlow({
        code: redeemFlow.code,
        stage: "error",
        message: runtime.error,
      });
      return;
    }
    if (!runtime.service) {
      return;
    }

    let cancelled = false;
    const prepareRedeem = async () => {
      try {
        const walletAddress = await runtime.service?.smartAccountAddress();
        if (!walletAddress || cancelled) {
          return;
        }
        setRedeemFlow((current) =>
          current && current.code === redeemFlow.code && current.stage === "awaiting_wallet"
            ? {
                code: current.code,
                stage: "redeeming",
                walletAddress,
                startedAt: Date.now(),
              }
            : current,
        );
      } catch (error) {
        if (cancelled) {
          return;
        }
        setRedeemFlow((current) =>
          current && current.code === redeemFlow.code
            ? {
                code: current.code,
                stage: "error",
                message: (error as Error)?.message || t("app.unableToPrepareThisReward"),
              }
            : current,
        );
      }
    };

    void prepareRedeem();
    return () => {
      cancelled = true;
    };
  }, [redeemFlow, runtime.error, runtime.service]);

  useEffect(() => {
    if (redeemFlow?.stage !== "redeeming") {
      return;
    }
    setRedeemClock(Date.now());
    const interval = setInterval(() => setRedeemClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [redeemFlow?.stage]);

  useEffect(() => {
    if (!redeemFlow || redeemFlow.stage !== "redeeming") {
      return;
    }
    if (!redeemFlow.walletAddress) {
      return;
    }

    let cancelled = false;
    const code = redeemFlow.code;
    const payoutAddress = redeemFlow.walletAddress;
    const redeem = async () => {
      try {
        const outcome = await publicBackendClient.redeemCode(code, payoutAddress);
        if (cancelled) {
          return;
        }

        // The outcome was previously discarded, so a held reward told people it
        // had been sent. It has not been — say what actually happened.
        if (outcome.status === "blocked") {
          // Refused, and the code was handed back. Clearing the dismissal makes
          // the blocked modal appear at the moment of the failure rather than
          // some time after it.
          setW9TierDismissed(null);
          setRedeemFlow((current) =>
            current && current.code === code && current.stage === "redeeming"
              ? { code, stage: "error", walletAddress: payoutAddress, message: outcome.message }
              : current,
          );
          void refreshW9Status();
          return;
        }

        // Not settled yet. Neither a success nor a failure: the perk may be on
        // its way, or the code may open back up if it never went out.
        if (outcome.status === "pending") {
          setRedeemFlow((current) =>
            current && current.code === code && current.stage === "redeeming"
              ? { code, stage: "pending", walletAddress: payoutAddress, message: outcome.message }
              : current,
          );
          void refreshWalletSurface();
          return;
        }

        if (outcome.status === "escrowed") {
          setRedeemFlow((current) =>
            current && current.code === code && current.stage === "redeeming"
              ? { code, stage: "success", walletAddress: payoutAddress, message: outcome.message }
              : current,
          );
          void refreshW9Status();
          return;
        }

        setRedeemFlow((current) =>
          current && current.code === code && current.stage === "redeeming"
            ? {
                code,
                stage: "success",
                walletAddress: payoutAddress,
                message: t("app.yourPerkWasSentTo", { tokenSymbol: clientConfig.tokenSymbol }),
              }
            : current,
        );
        // Offer the event's survey, if it has one, on the success screen.
        if (backendClient) {
          void backendClient
            .getEventSurveyByCode(code)
            .then((survey) => {
              if (!survey || survey.status !== "open") return;
              setRedeemFlow((current) =>
                current && current.code === code && current.stage === "success" ? { ...current, survey } : current,
              );
            })
            .catch(() => undefined);
        }
        await refreshWalletSurface();
        await loadAppProfile();
      } catch (error) {
        if (cancelled) {
          return;
        }
        // The third scan: already redeemed for this event, and the event has a
        // survey for this person. Open it instead of the error.
        if (error instanceof AlreadyRedeemedError && backendClient) {
          const survey = await backendClient.getEventSurveyByCode(code).catch(() => null);
          if (cancelled) {
            return;
          }
          if (survey && surveyNeedsAction(survey)) {
            setRedeemFlow((current) => (current && current.code === code ? null : current));
            setEventSurvey(survey);
            return;
          }
        }
        setRedeemFlow((current) =>
          current && current.code === code
            ? {
                code,
                stage: "error",
                walletAddress: payoutAddress,
                message: (error as Error)?.message || t("app.unableToRedeemThisQr"),
              }
            : current,
        );
      }
    };

    void redeem();
    return () => {
      cancelled = true;
    };
  }, [publicBackendClient, redeemFlow]);

  const refreshSelectedWalletBalance = async (options?: {
    requestID?: number;
    service?: SmartWalletService | null;
    silent?: boolean;
  }) => {
    const service = options?.service ?? runtimeServiceRef.current;
    if (!service) {
      return;
    }

    const requestID = options?.requestID ?? walletSurfaceRequestRef.current;
    try {
      const balance = await service.smartAccountBalance();
      if (walletSurfaceRequestRef.current !== requestID || runtimeServiceRef.current !== service) {
        return;
      }
      const rawBalance = balance.trim();
      setSmartBalance(rawBalance);
      const activeAddress = smartAddressRef.current || (await service.smartAccountAddress());
      void AsyncStorage.setItem(walletBalanceCacheKey(activeAddress), rawBalance).catch((storageError) => {
        console.warn("Unable to cache wallet balance", storageError);
      });
    } catch (error) {
      if (!options?.silent) {
        console.warn("Unable to load wallet balance", error);
      }
    }
  };

  const refreshWalletTransactionsFromBackend = async (address: string, options?: { silent?: boolean }) => {
    if (!backendClient) {
      return false;
    }

    try {
      const nextTransactions = await backendClient.getTransactions(address, 0, WALLET_TRANSACTION_LIMIT);
      const normalizedAddress = address.toLowerCase();
      const activeAddress = smartAddressRef.current.toLowerCase();
      if (activeAddress && activeAddress !== normalizedAddress) {
        return false;
      }

      setWalletTransactionsLoaded(true);
      void ensureTransactionMerchantLabels(nextTransactions);
      const foundNewTransactions = hasNewTransactions(walletTransactionsRef.current, nextTransactions);
      setWalletTransactions((current) => mergeTransactions(current, nextTransactions, WALLET_TRANSACTION_LIMIT));
      if (foundNewTransactions) {
        await refreshSelectedWalletBalance({ silent: true });
      }
      return foundNewTransactions;
    } catch (error) {
      if (!options?.silent) {
        console.warn("Unable to load wallet transaction history from app backend", error);
      }
      return false;
    }
  };

  const refreshActivityTransactionsFromBackend = async (address: string, options?: { silent?: boolean }) => {
    if (!backendClient) {
      return false;
    }

    try {
      const nextTransactions = await backendClient.getTransactions(address, 0, ACTIVITY_TRANSACTION_PAGE_SIZE);
      const normalizedAddress = address.toLowerCase();
      const activeAddress = smartAddressRef.current.toLowerCase();
      if (activeAddress && activeAddress !== normalizedAddress) {
        return false;
      }

      setActivityTransactionsLoaded(true);
      void ensureTransactionMerchantLabels(nextTransactions);
      const foundNewTransactions = hasNewTransactions(activityTransactionsRef.current, nextTransactions);
      const currentVisibleCount = Math.max(ACTIVITY_TRANSACTION_PAGE_SIZE, activityPageCount * ACTIVITY_TRANSACTION_PAGE_SIZE);
      setActivityTransactions((current) => mergeTransactions(current, nextTransactions, currentVisibleCount));
      if (activityPageCount === 1) {
        setActivityHasMore(nextTransactions.length === ACTIVITY_TRANSACTION_PAGE_SIZE);
      }
      if (foundNewTransactions) {
        await refreshSelectedWalletBalance({ silent: true });
      }
      return foundNewTransactions;
    } catch (error) {
      if (!options?.silent) {
        console.warn("Unable to load activity transaction history from app backend", error);
      }
      return false;
    }
  };

  const loadMoreActivityTransactions = async () => {
    if (!backendClient || !smartAddress || loadingMoreActivity || !activityHasMore) {
      return;
    }

    const nextPage = activityPageCount;
    const normalizedAddress = smartAddress.toLowerCase();
    setLoadingMoreActivity(true);
    try {
      const nextTransactions = await backendClient.getTransactions(smartAddress, nextPage, ACTIVITY_TRANSACTION_PAGE_SIZE);
      if (smartAddressRef.current.toLowerCase() !== normalizedAddress) {
        return;
      }

      if (nextTransactions.length > 0) {
        const nextPageCount = activityPageCount + 1;
        setActivityTransactions((current) =>
          mergeTransactions(current, nextTransactions, nextPageCount * ACTIVITY_TRANSACTION_PAGE_SIZE),
        );
        setActivityPageCount(nextPageCount);
      }
      setActivityHasMore(nextTransactions.length === ACTIVITY_TRANSACTION_PAGE_SIZE);
    } catch (error) {
      console.warn("Unable to load more transaction history", error);
    } finally {
      setLoadingMoreActivity(false);
    }
  };

  const refreshWalletSurface = async () => {
    const requestID = walletSurfaceRequestRef.current + 1;
    walletSurfaceRequestRef.current = requestID;

    if (!runtime.service) {
      // Still booting, with cached figures painted from the early seed: keep
      // them. This branch re-runs whenever the effect does before the wallet
      // exists — a candidate key settling, the app coming to the front — and
      // clearing here wiped a correct cached balance and history back to a
      // spinner for the rest of the bootstrap.
      if (seededTransactionsAddressRef.current) {
        return;
      }
      setSmartAddress("");
      setSmartBalance("...");
      setWalletTransactions([]);
      setActivityTransactions([]);
      setWalletTransactionsLoaded(false);
      setActivityTransactionsLoaded(false);
      setActivityPageCount(1);
      setActivityHasMore(true);
      return;
    }

    try {
      const service = runtime.service;
      const address = await service.smartAccountAddress();
      if (walletSurfaceRequestRef.current !== requestID) {
        return;
      }

      const nextAddress = ethers.utils.getAddress(address);
      const previousAddress = smartAddressRef.current;
      const addressChanged = previousAddress.toLowerCase() !== nextAddress.toLowerCase();
      setSmartAddress(nextAddress);
      // A real change of wallet starts the history over. Discovery landing on
      // the address the cached history was painted from is not one — wiping
      // there would replace a correct list with a spinner for one round trip.
      const keepSeededHistory = seededTransactionsAddressRef.current === nextAddress.toLowerCase();
      seededTransactionsAddressRef.current = null;
      if (addressChanged && !keepSeededHistory) {
        setWalletTransactions([]);
        setActivityTransactions([]);
        setWalletTransactionsLoaded(false);
        setActivityTransactionsLoaded(false);
        setActivityPageCount(1);
        setActivityHasMore(true);
        setLoadingMoreActivity(false);
        setRefreshingActivity(false);
      }

      if (addressChanged || smartBalance === "...") {
        try {
          const cachedBalance = await AsyncStorage.getItem(walletBalanceCacheKey(nextAddress));
          if (walletSurfaceRequestRef.current !== requestID) {
            return;
          }
          setSmartBalance(cachedBalance?.trim() || "...");
        } catch (error) {
          console.warn("Unable to load cached wallet balance", error);
          setSmartBalance("...");
        }
      }
      void refreshSelectedWalletBalance({ requestID, service, silent: true });
    } catch (error) {
      console.warn("Unable to refresh wallet surface", error);
      setSyncNotice(describeAppBackendIssue(error));
    }
  };

  useEffect(() => {
    // The cached pins first, so the map is never empty on open; the fetch
    // replaces them. Applied only over an empty list, so a fetch that somehow
    // landed first is never overwritten by the older copy.
    void AsyncStorage.getItem(PUBLIC_LOCATIONS_CACHE_KEY)
      .then((raw) => {
        const cached = raw ? (JSON.parse(raw) as AppLocation[]) : null;
        if (Array.isArray(cached) && cached.length > 0) {
          setLocations((current) => (current.length > 0 ? current : cached));
        }
      })
      .catch(() => {});
    void loadPublicLocations();
  }, []);

  // The newest page of history, written back whenever it actually changes —
  // which, since mergeTransactions keeps its identity when nothing moved, is
  // only when something did.
  useEffect(() => {
    if (!smartAddress || !walletTransactionsLoaded || walletTransactions.length === 0) {
      return;
    }
    void AsyncStorage.setItem(
      walletTransactionsCacheKey(smartAddress),
      JSON.stringify(walletTransactions.slice(0, WALLET_TRANSACTION_LIMIT)),
    ).catch(() => {});
  }, [smartAddress, walletTransactions, walletTransactionsLoaded]);

  useEffect(() => {
    if (!backendBootstrapReady) {
      return;
    }
    void loadAppProfile();
  }, [backendBootstrapReady, backendClient]);

  useEffect(() => {
    void refreshWalletSurface();
  }, [runtime.service, runtime.discovery, selectedCandidateKey, backendClient]);

  useEffect(() => {
    if (!backendClient || !smartAddress || !walletHistoryActive) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      if (cancelled) {
        return;
      }
      await refreshWalletTransactionsFromBackend(smartAddress, { silent: true });
    };

    void poll();
    const interval = setInterval(() => {
      if (appIsActiveRef.current) {
        void poll();
      }
    }, TRANSACTION_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [backendClient, smartAddress, walletHistoryActive]);

  useEffect(() => {
    if (!backendClient || !smartAddress || !activityHistoryActive) {
      return;
    }

    let cancelled = false;
    const poll = async () => {
      if (cancelled) {
        return;
      }
      await refreshActivityTransactionsFromBackend(smartAddress, { silent: true });
    };

    void poll();
    const interval = setInterval(() => {
      if (appIsActiveRef.current) {
        void poll();
      }
    }, TRANSACTION_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activityHistoryActive, activityPageCount, backendClient, smartAddress]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      const isActive = nextState === "active";
      const wasActive = appIsActiveRef.current;
      appIsActiveRef.current = isActive;

      if (!wasActive && isActive) {
        // Back in the app, so the tax form is not on screen — whatever
        // openBrowserAsync did or did not report.
        //
        // A safety net rather than the main path: the form opens in an in-app
        // sheet, which does not background the app, so this only fires when
        // somebody genuinely left. It costs nothing and it is the one signal
        // that cannot be lost to a promise that never settles.
        setW9FormOpen(false);
        // Blocked is re-asked every time the app is opened. The first three
        // tiers are protected by the acknowledgement the backend stores, so
        // clearing this does not resurrect them.
        setW9TierDismissed(null);
        void refreshW9Status();
        void refreshWalletSurface();
        if (smartAddressRef.current) {
          if (walletHistoryActive) {
            void refreshWalletTransactionsFromBackend(smartAddressRef.current, { silent: true });
          }
          if (activityHistoryActive) {
            void refreshActivityTransactionsFromBackend(smartAddressRef.current, { silent: true });
          }
        }
        if (backendBootstrapReady) {
          void loadAppProfile();
        }
        void loadPublicLocations();
        // A payout may have landed while the app was away, so the badge and the
        // tab dot must be re-derived before the user looks at them.
        void refreshImproverNotifications();
        // Messages that arrived while the app was away were pushed to the
        // phone, not to the foreground listener, so the Messages badge is
        // re-read here rather than waiting for the next poll.
        void refreshMessagesUnread();
        setPushDeviceSyncRequestVersion((current) => current + 1);
      }
    });

    return () => {
      subscription.remove();
    };
  }, [
    activityHistoryActive,
    backendBootstrapReady,
    backendClient,
    publicBackendClient,
    refreshImproverNotifications,
    refreshMessagesUnread,
    runtime.service,
    runtime.discovery,
    selectedCandidateKey,
    walletHistoryActive,
  ]);

  useEffect(() => {
    if (!runtime.service) {
      return;
    }

    const service = runtime.service;
    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    const watchTransfers = async () => {
      try {
        unsubscribe = await service.watchSmartAccountTransfers(() => {
          if (!appIsActiveRef.current) {
            return;
          }
          if (transferRefreshTimeoutRef.current) {
            clearTimeout(transferRefreshTimeoutRef.current);
          }
          transferRefreshTimeoutRef.current = setTimeout(() => {
            transferRefreshTimeoutRef.current = null;
            if (!cancelled) {
              void refreshWalletSurface();
              if (smartAddressRef.current) {
                if (walletHistoryActive) {
                  void refreshWalletTransactionsFromBackend(smartAddressRef.current, { silent: true });
                }
                if (activityHistoryActive) {
                  void refreshActivityTransactionsFromBackend(smartAddressRef.current, { silent: true });
                }
              }
            }
          }, TRANSFER_REFRESH_DEBOUNCE_MS);
        });
      } catch (error) {
        if (!cancelled) {
          console.warn("Unable to watch wallet transfers", error);
        }
      }
    };

    void watchTransfers();

    return () => {
      cancelled = true;
      if (transferRefreshTimeoutRef.current) {
        clearTimeout(transferRefreshTimeoutRef.current);
        transferRefreshTimeoutRef.current = null;
      }
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [activityHistoryActive, runtime.service, runtime.discovery, selectedCandidateKey, walletHistoryActive]);

  useEffect(() => {
    return () => {
      if (transferRefreshTimeoutRef.current) {
        clearTimeout(transferRefreshTimeoutRef.current);
        transferRefreshTimeoutRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!runtime.service || !appIsActiveRef.current) {
      return;
    }
    void refreshWalletSurface();
  }, [runtime.service, selectedCandidateKey]);

  useEffect(() => {
    if (!backendClient || !appUser) {
      return;
    }

    const hasPendingExplicitSync = pushSyncRequestVersion !== handledPushSyncRequestVersionRef.current;
    const shouldSyncEnabledAddresses =
      preferences.notificationsEnabled && (hasPendingExplicitSync || backendPushPreferenceEnabled === true);
    const shouldSyncDisabledPreference = !preferences.notificationsEnabled && hasPendingExplicitSync;
    if (!shouldSyncEnabledAddresses && !shouldSyncDisabledPreference) {
      return;
    }

    if (preferences.notificationsEnabled && !walletSyncReady) {
      return;
    }

    let cancelled = false;

    const runPushNotificationSync = async () => {
      const addressCount = notificationAddresses.length;
      const baseState = {
        addressCount,
        syncState: "syncing" as const,
        message: preferences.notificationsEnabled ? t("app.syncingPushNotifications") : t("app.removingPushNotifications"),
      };

      setPushSyncState((current) => ({
        ...current,
        ...baseState,
      }));

      if (!preferences.notificationsEnabled) {
        try {
          const registration = await readCurrentPushRegistration();
          const syncToken = storedPushToken ?? registration.token;
          if (cancelled) {
            return;
          }

          setPushSyncState((current) => ({
            ...current,
            permissionStatus: registration.permissionStatus,
            token: syncToken ?? null,
          }));

          if (!syncToken) {
            setPushSyncState((current) => ({
              ...current,
              syncState: "error",
              addressCount,
              subscribedCount: 0,
              token: null,
              message: t("app.unableToFindThisDevice"),
            }));
            handledPushSyncRequestVersionRef.current = pushSyncRequestVersion;
            pendingPushPreferenceChangeRef.current = null;
            return;
          }

          await backendClient.syncPushNotifications(syncToken, [], {
            installationID: await getOrCreateAppInstallationID(),
            preferenceEnabled: false,
          });
          const registrations = await backendClient.getPushNotificationRegistrations(syncToken);
          if (cancelled) {
            return;
          }
          setBackendPushPreferenceEnabled(false);
          handledPushSyncRequestVersionRef.current = pushSyncRequestVersion;
          pendingPushPreferenceChangeRef.current = null;
          setPushSyncState((current) => ({
            ...current,
            permissionStatus: registration.permissionStatus,
            syncState: "success",
            token: syncToken,
            addressCount,
            subscribedCount: countPushSubscriptionsForAddresses(registrations, notificationAddresses, syncToken),
            message: t("app.pushNotificationsAreOffFor"),
            lastSyncedAt: Date.now(),
          }));
        } catch (error) {
          if (cancelled) {
            return;
          }
          console.warn("Unable to disable push notifications", error);
          setPushSyncState((current) => ({
            ...current,
            syncState: "error",
            addressCount,
            message: (error as Error)?.message || t("app.unableToDisablePushNotifications"),
          }));
        }
        return;
      }

      const requestPermission = hasPendingExplicitSync;
      const registration = requestPermission ? await ensurePushRegistration() : await readCurrentPushRegistration();
      const syncToken = registration.token ?? storedPushToken;

      if (cancelled) {
        return;
      }

      setPushSyncState((current) => ({
        ...current,
        permissionStatus: registration.permissionStatus,
        token: syncToken ?? null,
      }));

      if (!registration.token) {
        if (pendingPushPreferenceChangeRef.current === "enable" && syncToken) {
          try {
            await backendClient.syncPushNotifications(syncToken, [], {
              installationID: await getOrCreateAppInstallationID(),
              preferenceEnabled: true,
              deviceRegistered: false,
            });
            if (cancelled) {
              return;
            }
            setBackendPushPreferenceEnabled(true);
            handledPushSyncRequestVersionRef.current = pushSyncRequestVersion;
            pendingPushPreferenceChangeRef.current = null;
            setPushSyncState((current) => ({
              ...current,
              syncState: "success",
              addressCount,
              subscribedCount: 0,
              token: syncToken,
              message:
                registration.error ||
                t("app.pushNotificationsAreBlockedIn"),
              lastSyncedAt: Date.now(),
            }));
          } catch (error) {
            if (cancelled) {
              return;
            }
            console.warn("Unable to preserve push notification preference", error);
            setPushSyncState((current) => ({
              ...current,
              syncState: "error",
              addressCount,
              message: (error as Error)?.message || t("app.unableToSaveYourPush"),
            }));
          }
          return;
        }

        setPushSyncState((current) => ({
          ...current,
          syncState: requestPermission ? "error" : current.syncState,
          addressCount,
          subscribedCount: 0,
          token: syncToken ?? null,
          message: requestPermission
            ? registration.error || t("app.unableToRegisterThisDevice2")
            : current.message,
        }));
        if (hasPendingExplicitSync) {
          handledPushSyncRequestVersionRef.current = pushSyncRequestVersion;
          pendingPushPreferenceChangeRef.current = null;
        }
        return;
      }

      if (storedPushToken && storedPushToken !== registration.token) {
        await backendClient.syncPushNotifications(storedPushToken, [], {
          installationID: await getOrCreateAppInstallationID(),
          deviceRegistered: false,
        });
        if (cancelled) {
          return;
        }
      }

      await AsyncStorage.setItem(PUSH_TOKEN_STORAGE_KEY, registration.token);
      if (cancelled) {
        return;
      }
      setStoredPushToken(registration.token);

      if (addressCount === 0) {
        setPushSyncState((current) => ({
          ...current,
          syncState: "idle",
          addressCount,
          subscribedCount: 0,
          token: registration.token,
          message: t("app.pushPermissionIsReadyWaiting"),
        }));
        return;
      }

      try {
        await backendClient.syncPushNotifications(registration.token, notificationAddresses, {
          installationID: await getOrCreateAppInstallationID(),
          preferenceEnabled: true,
          deviceRegistered: registration.deviceRegistered,
        });
        const registrations = await backendClient.getPushNotificationRegistrations(registration.token);
        if (cancelled) {
          return;
        }
        const subscribedCount = countPushSubscriptionsForAddresses(
          registrations,
          notificationAddresses,
          registration.token,
        );
        setBackendPushPreferenceEnabled(true);
        handledPushSyncRequestVersionRef.current = pushSyncRequestVersion;
        pendingPushPreferenceChangeRef.current = null;
        setPushSyncState((current) => ({
          ...current,
          permissionStatus: registration.permissionStatus,
          syncState: "success",
          addressCount,
          subscribedCount,
          token: registration.token,
          message:
            subscribedCount > 0
              ? t("app.pushActiveForWallets", { count: subscribedCount })
              : t("app.thisDeviceHasPermissionTo"),
          lastSyncedAt: Date.now(),
        }));
      } catch (error) {
        if (cancelled) {
          return;
        }
        console.warn("Unable to sync push notifications", error);
        setPushSyncState((current) => ({
          ...current,
          permissionStatus: registration.permissionStatus,
          syncState: "error",
          addressCount,
          message: (error as Error)?.message || t("app.unableToSyncPushNotifications"),
        }));
      }
    };

    void runPushNotificationSync();

    return () => {
      cancelled = true;
    };
  }, [
    appUser,
    backendClient,
    backendPushPreferenceEnabled,
    notificationAddresses,
    preferences.notificationsEnabled,
    pushSyncRequestVersion,
    storedPushToken,
    walletSyncReady,
  ]);

  const handleUpdatePreferences = (next: AppPreferences) => {
    if (next.notificationsEnabled !== preferences.notificationsEnabled) {
      pendingPushPreferenceChangeRef.current = next.notificationsEnabled ? "enable" : "disable";
      setPushSyncRequestVersion((current) => current + 1);
    }
    onUpdatePreferences(next);
  };

  const handleSyncPushNotifications = () => {
    if (!backendClient || !appUser) {
      setPushSyncState((current) => ({
        ...current,
        syncState: "idle",
        message: t("app.signInFullyBeforeSyncing"),
      }));
      return;
    }

    if (preferences.notificationsEnabled && !walletSyncReady) {
      setPushSyncState((current) => ({
        ...current,
        syncState: "idle",
        addressCount: notificationAddresses.length,
        message: t("app.waitingForYourWalletsTo"),
      }));
      return;
    }

    pendingPushPreferenceChangeRef.current = preferences.notificationsEnabled ? "enable" : "disable";
    setPushSyncRequestVersion((current) => current + 1);
  };

  const handleLogout = () => {
    void (async () => {
      if (backendClient) {
        try {
          const registration = await readCurrentPushRegistration();
          let backendTokens: Array<string | undefined> = [];
          try {
            backendTokens = (await backendClient.getPushNotificationRegistrations()).map((item) => item.token);
          } catch (error) {
            console.warn("Unable to load push notification tokens before logout", error);
          }
          const logoutTokens = Array.from(
            new Set(
              [registration.token, storedPushToken, ...backendTokens]
                .filter((token): token is string => Boolean(token)),
            ),
          );
          for (const syncToken of logoutTokens) {
            await backendClient.syncPushNotifications(syncToken, [], {
              installationID: await getOrCreateAppInstallationID(),
              // ponytail: logout is device state, not a user preference change.
              deviceRegistered: false,
            });
          }
        } catch (error) {
          console.warn("Unable to disable push notifications before logout", error);
        }
      }
      // Somebody else may sign in on this phone next. Their inbox must not be
      // the first thing they see, nor this person's photos be in the cache.
      void clearChatCache(null);
      clearAttachmentCache();
      void clearProfileCache();
      void clearLinkPreviews();
      void clearPendingReads();
      // The icon's count was theirs too.
      void Notifications.setBadgeCountAsync(0).catch(() => {});
      // This person's transaction history, under whichever addresses it was
      // cached for.
      void AsyncStorage.getAllKeys()
        .then((keys) => AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(TRANSACTION_CACHE_STORAGE_KEY_PREFIX))))
        .catch(() => {});
      onLogout?.();
    })();
  };

  /**
   * Logging out, with a chance to say no.
   *
   * The same Alert the till's sign-out already uses, so the one destructive
   * action in the app asks the same way wherever it is reached. Every logout
   * outside merchant mode now goes through here — the top bar during setup and
   * the quiet links on the setup screens themselves — because a control that
   * signs somebody out on a single mistaken tap is a bad control regardless of
   * which screen it sits on.
   */
  const confirmLogout = () => {
    Alert.alert(t("app.logOut"), t("app.youWillNeedToSign"), [
      { text: t("app.cancel"), style: "cancel" },
      { text: t("app.logOut2"), style: "destructive", onPress: () => handleLogout() },
    ]);
  };

  const handleSetMerchantModePin = async (pin: string, currentPin?: string) => {
    if (!backendClient) {
      throw new Error(t("app.backendNotConfigured"));
    }
    setMerchantModeBusy(true);
    setMerchantModeMessage(null);
    try {
      const status = await backendClient.setMerchantModePin(pin, currentPin);
      // The PIN endpoint answers without an installation ID, so its status
      // carries no device. Keeping the one already in hand stops a PIN change
      // from looking like this till has just dropped out of merchant mode.
      setMerchantModeStatus((current) =>
        current?.device && !status.device ? { ...status, device: current.device } : status,
      );
      setMerchantModeMessage(t("app.merchantModePinSaved"));
    } finally {
      setMerchantModeBusy(false);
    }
  };

  const handleEnableMerchantMode = async (locationID: number) => {
    if (!backendClient) {
      throw new Error(t("app.backendNotConfigured"));
    }
    const installationID = merchantModeInstallationID ?? (await getOrCreateAppInstallationID());
    if (!merchantModeInstallationID) {
      setMerchantModeInstallationID(installationID);
    }

    setMerchantModeBusy(true);
    setMerchantModeMessage(null);
    try {
      const status = await backendClient.enableMerchantMode({
        installationID,
        locationID,
        displayName: Device.deviceName || Device.modelName || t("app.storeDevice"),
        platform: Platform.OS,
        appVersion: Constants.expoConfig?.version || Constants.nativeAppVersion || "",
      });
      setMerchantModeStatus(status);
      setMerchantModeMessage(t("app.merchantModeEnabledOnThis"));
      setWalletPane("home");
      setTab("wallet");
      await refreshEverything();
    } finally {
      setMerchantModeBusy(false);
    }
  };

  /**
   * Moves this device to another of the merchant's shops, behind the PIN.
   *
   * Re-enrolling the same installation is the whole operation: the server
   * rebinds the device to the new location and the wallet follows, because the
   * till resolves its wallet from the shop on every poll.
   *
   * The PIN reverses the original call that switching counters is "a shift
   * change, not a privileged act" — the product owner has confirmed the reversal
   * with the team, so read this as a decision and not a regression. The argument
   * that changed it: the shop the device is bound to decides where its payments
   * land, so anyone holding the tablet could redirect a day's takings into
   * another of the owner's businesses. Choosing that is the owner's, not the
   * shift's. Re-confirming the counter the device is already on is not a change
   * and still costs nothing — see the idle re-confirm in
   * refreshMerchantModeStatus.
   */
  const handleSwitchMerchantLocation = async (locationID: number, pin: string) => {
    if (!backendClient || merchantModeBusy) {
      return;
    }
    // Without a stored PIN the confirm call below would be taken as setting a
    // first one, and would accept anything typed. A device in merchant mode
    // always has one, so this is a guard against a state that should not exist.
    if (!merchantModeStatus?.passcodeSet) {
      setMerchantSwitchError(t("app.noMerchantModePinIs"));
      return;
    }
    if (!/^\d{6}$/.test(pin)) {
      setMerchantSwitchError(t("app.enterThe6DigitMerchant"));
      return;
    }
    const installationID = merchantModeInstallationID ?? (await getOrCreateAppInstallationID());
    if (!merchantModeInstallationID) {
      setMerchantModeInstallationID(installationID);
    }

    setMerchantModeBusy(true);
    setMerchantSwitchError(null);
    try {
      await backendClient.confirmMerchantModePin(pin);
      const status = await backendClient.enableMerchantMode({
        installationID,
        locationID,
        displayName: Device.deviceName || Device.modelName || t("app.storeDevice"),
        platform: Platform.OS,
        appVersion: Constants.expoConfig?.version || Constants.nativeAppVersion || "",
      });
      setMerchantModeStatus(status);
      setMerchantSwitchLocationID(null);
      setMerchantSwitchPin("");
      setMerchantLocationChooserOpen(false);
      // The previous shop's takings must not linger on screen next to the new
      // shop's name, so the day is cleared and refetched rather than reused.
      setMerchantToday(null);
      await refreshMerchantToday();
    } catch (error) {
      setMerchantSwitchError((error as Error)?.message || t("app.unableToSwitchLocation"));
    } finally {
      setMerchantModeBusy(false);
    }
  };

  // Abandoning the prompt clears the digits: a half-typed PIN left on a counter
  // tablet is a PIN someone else gets to finish.
  const closeMerchantSwitchPrompt = () => {
    setMerchantSwitchLocationID(null);
    setMerchantSwitchPin("");
    setMerchantSwitchError(null);
  };

  /**
   * First run on a device for a merchant account: prove the PIN, then pick a
   * counter. The PIN is checked before the location list is offered so a device
   * cannot be pointed at a shop by whoever happens to be holding it.
   */
  const handleConfirmMerchantModePin = async (pin: string) => {
    if (!backendClient) {
      throw new Error(t("app.backendNotConfigured"));
    }
    if (!merchantModeStatus?.passcodeSet) {
      throw new Error(t("app.noMerchantModePinIs"));
    }
    setMerchantModeBusy(true);
    try {
      await backendClient.confirmMerchantModePin(pin);
    } finally {
      setMerchantModeBusy(false);
    }
  };

  const handleDisableMerchantMode = async () => {
    if (!backendClient) {
      setMerchantModeExitError(t("app.backendNotConfigured"));
      return;
    }
    // A merchant account has no consumer app to be let out into, so the exit is
    // not offered to one and must not be reachable by any other route either.
    if (merchantAccount) {
      setMerchantModeExitError(t("app.merchantAccountsStayInMerchant"));
      return;
    }
    if (!/^\d{6}$/.test(merchantModeExitPin)) {
      setMerchantModeExitError(t("app.enterThe6DigitMerchant"));
      return;
    }

    const installationID = merchantModeInstallationID ?? (await getOrCreateAppInstallationID());
    if (!merchantModeInstallationID) {
      setMerchantModeInstallationID(installationID);
    }

    setMerchantModeBusy(true);
    setMerchantModeExitError(null);
    try {
      const status = await backendClient.disableMerchantMode({
        installationID,
        pin: merchantModeExitPin,
      });
      setMerchantModeStatus(status);
      setMerchantModeExitPin("");
      setMerchantModeExitOpen(false);
      setMerchantModeMessage(t("app.merchantModeExitedOnThis"));
    } catch (error) {
      setMerchantModeExitError((error as Error)?.message || t("app.unableToExitMerchantMode"));
    } finally {
      setMerchantModeBusy(false);
    }
  };

  const finishSendFlow = () => {
    closeWalletPaneToWallet();
  };

  const completeSendFlow = () => {
    setSendReturnTab(null);
    setWalletPane("home");
    if (chatPaymentSentRef.current && pendingChatPaymentRef.current) {
      // A payment made from a chat goes back to that chat.
      const { conversationId } = pendingChatPaymentRef.current;
      chatPaymentSentRef.current = false;
      pendingChatPaymentRef.current = null;
      openConversation(conversationId);
      return;
    }
    pendingChatPaymentRef.current = null;
    setTab("wallet");
  };

  const handleRenameWallet = async (wallet: AppWallet, nextName: string) => {
    if (!backendClient) {
      throw new Error(t("app.backendNotConfigured"));
    }
    await backendClient.updateWallet({
      ...wallet,
      name: nextName.trim(),
    });
    await loadAppProfile();
  };

  const handleSetWalletVisibility = async (wallet: AppWallet, shouldShow: boolean) => {
    if (!backendClient) {
      throw new Error(t("app.backendNotConfigured"));
    }
    await backendClient.updateWallet({
      ...wallet,
      isHidden: !shouldShow,
    });
    await loadAppProfile();
  };

  const handleSetPrimaryWallet = async (address: string) => {
    if (!backendClient) {
      throw new Error(t("app.backendNotConfigured"));
    }
    await backendClient.updatePrimaryWallet(address);
    await loadAppProfile();
  };

  const handleDeleteAccount = async () => {
    if (!backendClient) {
      setAccountDeletionMessage(t("app.backendNotConfigured"));
      return;
    }
    const service = runtime.service;
    if (!service) {
      setAccountDeletionMessage(t("app.walletServiceIsStillLoading"));
      return;
    }

    setAccountDeletionBusy(true);
    setAccountDeletionMessage(null);
    try {
      const preview = await backendClient.getDeleteAccountPreview();
      Alert.alert(
        t("app.deleteAccount"),
        t("app.beforeTheDeleteRequestIs", { preview: buildDeleteAccountPreviewMessage(preview), tokenSymbol: clientConfig.tokenSymbol, ACCOUNT_RECOVERY_CONTACT }),
        [
          {
            text: t("app.keepAccount"),
            style: "cancel",
            onPress: () => {
              setAccountDeletionBusy(false);
            },
          },
          {
            text: t("app.deleteAccount"),
            style: "destructive",
            onPress: () => {
              void (async () => {
                try {
                  setAccountDeletionMessage(
                    t("app.transferringOutOfYourAccessible", { tokenSymbol: clientConfig.tokenSymbol }),
                  );
                  await sweepAccessibleSFLUVToAdmin({
                    service,
                    backendWallets,
                    discovery: runtime.discovery,
                  });
                  setAccountDeletionMessage(
                    t("app.submittingYourDeletionRequestIf", { ACCOUNT_RECOVERY_CONTACT }),
                  );
                  const status = await backendClient.deleteAccount();
                  const deleteDateLabel =
                    formatDeletionDateLabel(status.deleteDate) ||
                    getDeletionFallbackDateLabel();
                  Alert.alert(
                    t("app.accountScheduledForDeletion"),
                    t("app.thisAccountIsInactiveAnd", { deleteDateLabel, ACCOUNT_RECOVERY_CONTACT, tokenSymbol: clientConfig.tokenSymbol }),
                    [
                      {
                        text: "OK",
                        onPress: () => {
                          handleLogout();
                        },
                      },
                    ],
                  );
                } catch (error) {
                  setAccountDeletionMessage(describeAppBackendIssue(error));
                } finally {
                  setAccountDeletionBusy(false);
                }
              })();
            },
          },
        ],
      );
    } catch (error) {
      setAccountDeletionBusy(false);
      setAccountDeletionMessage(describeAppBackendIssue(error));
    }
  };

  /** Bring the balance and Activity up to date with a payment that went out, or may have. */
  const refreshAfterPayment = () => {
    const activeAddress = smartAddressRef.current || selectedCandidate?.accountAddress || "";
    void refreshSelectedWalletBalance({ silent: true });
    if (activeAddress) {
      void refreshWalletTransactionsFromBackend(activeAddress, { silent: true });
      void refreshActivityTransactionsFromBackend(activeAddress, { silent: true });
    }
  };

  /**
   * A transfer, timed and reported. Confirmation polls for up to two minutes,
   * so "stuck" here means well past that; a failure the user sees as an error
   * is reported with the trail of UserOperation steps that led to it.
   */
  const sendWatched = async <T,>(label: string, send: () => Promise<T>): Promise<T> => {
    const finished = watchForStuck(label, undefined, 150_000);
    try {
      return await send();
    } catch (error) {
      reportHandledError(label, error);
      if (error instanceof PaymentUnconfirmedError) {
        // They are told to look in Activity, so it has to be up to date.
        refreshAfterPayment();
      }
      throw error;
    } finally {
      finished();
    }
  };

  const handleSend = async (recipient: string, amount: string, unit: "wei" | "token", memo: string) => {
    if (!runtime.service) {
      throw new Error(t("app.walletSignerIsNotReady"));
    }

    const result = await sendWatched("payment: send", () => runtime.service!.sendSFLUV(recipient, amount, unit));
    const chatPayment = pendingChatPaymentRef.current;
    if (
      chatPayment &&
      result.txHash &&
      backendClient &&
      chatPayment.recipient.toLowerCase() === recipient.toLowerCase()
    ) {
      chatPaymentSentRef.current = true;
      // The server checks the transfer against the indexer; a not-yet-indexed
      // transfer is stored as pending and confirmed when the chat is next read.
      void backendClient.attachConversationPayment(chatPayment.conversationId, result.txHash).catch(() => {
        showToast(t("app.paymentSentButItCouldn"), "error");
      });
    }
    if (memo.trim() && result.txHash && backendClient) {
      void backendClient.saveTransactionMemo(result.txHash, memo).catch(() => {
        // Memo save failure should not block the transfer UX.
      });
    }
    refreshAfterPayment();
    void loadAppProfile();
    return result;
  };

  /**
   * The Apple-Cash-style send: an amount typed in the chat composer.
   *
   * Reuses handleSend above, which is what makes "paid in chat" and "paid
   * through the wallet screen" the same transfer with the same verification —
   * the only difference is where the number was typed. The claimed amount goes
   * up alongside the hash so the bubble can show a figure while the indexer
   * catches up; the server replaces it with the indexed one.
   *
   * Direct threads only. The server refuses it in a group, so this does not
   * have to — but the composer does not offer it there either, because a
   * control that returns an error is worse than no control.
   */
  const handleSendInChat = async ({
    conversationId,
    payAddress,
    amount,
    note,
  }: {
    conversationId: number;
    payAddress: string;
    amount: string;
    note: string;
  }) => {
    if (!runtime.service) {
      throw new Error(t("app.yourWalletIsnTReady"));
    }
    if (!backendClient) {
      throw new Error(t("app.youReNotSignedIn"));
    }

    // Marked BEFORE the transfer, so handleSend's own attach path knows this
    // one is already accounted for and does not attach it twice.
    pendingChatPaymentRef.current = null;
    chatPaymentSentRef.current = true;

    const result = await sendWatched("payment: send in chat", () => runtime.service!.sendSFLUV(payAddress, amount, "token"));
    if (!result.txHash) {
      // The receipt showed the transfer and left out its hash.
      throw new PaymentUnconfirmedError("The payment was confirmed without a transaction hash.");
    }

    try {
      // Base units, which is what the server stores, read from the digits typed:
      // 2.01 * 1_000_000 is 2009999.9999999998.
      const claimed = ethers.utils.parseUnits(amount.trim(), clientConfig.tokenDecimals).toString();
      await backendClient.attachConversationPayment(conversationId, result.txHash, {
        amountSfluvBase: claimed,
        note,
      });
    } catch {
      // The money moved; only the chat bubble failed. Saying so is important —
      // somebody who sees nothing in the thread will send again.
      showToast(t("app.paymentSentButItCouldn"), "error");
    }

    refreshAfterPayment();
  };

  const refreshEverything = async () => {
    const activeAddress = smartAddressRef.current;
    await refreshSelectedWalletBalance({ silent: true });
    if (activeAddress) {
      await Promise.all([
        refreshWalletTransactionsFromBackend(activeAddress, { silent: true }),
        refreshActivityTransactionsFromBackend(activeAddress, { silent: true }),
      ]);
    }
    if (backendBootstrapReady) {
      await loadAppProfile();
    }
    await loadPublicLocations();

    // The merchant's location list has to be re-fetched explicitly, not left to
    // the effect that normally maintains it.
    //
    // That effect is keyed on the user id, the merchant flag and the bound
    // device's location — none of which change when support attaches a missing
    // wallet, or when a failed request earlier left the list empty. Without
    // this, the "Check again" button on the device setup screen was a no-op
    // forever: an approved merchant waiting on a wallet could only escape by
    // restarting the app.
    await refreshMerchantModeLocations();
  };

  useEffect(() => {
    if (!merchantKiosk) {
      return;
    }
    if (tab !== "wallet") {
      setTab("wallet");
    }
    if (walletPane === "send") {
      setWalletPane("home");
    }
  }, [merchantKiosk, tab, walletPane]);

  const activeTitle =
    merchantModeActive
      ? t("app.merchantMode")
      : merchantDeviceSetupPending
      ? t("app.merchantSetup")
      : tab === "wallet"
      ? walletPane === "send"
        ? t("app.send")
        : walletPane === "receive"
          ? t("app.receive")
          : t("app.wallet")
      : tab === "activity"
        ? t("app.activity")
      : tab === "improver"
        ? t("app.improver")
      : tab === "volunteer"
        ? t("app.volunteer")
      : tab === "map"
        ? t("app.merchantMap")
      : tab === "bulletin"
        ? t("app.bulletin")
      : tab === "messages" || tab === "contacts"
        ? t("app.messages")
      : tab === "notifications"
        ? t("app.notifications")
          : t("app.settings");
  /**
   * Whether the wallet signer is still being prepared.
   *
   * ── Why this no longer blocks the whole app ─────────────────────────────────
   *
   * It used to replace the entire content area with a centred spinner over
   * "Preparing your wallet…", for every tab, until the signer was ready. The
   * dock was drawn and tappable, so the app looked open — and then every tab
   * showed the same spinner, which is worse than looking closed.
   *
   * Most of the app does not need the signer. The map, Activity, the Bulletin,
   * Messages, Contacts and Settings all need `backendClient`, which exists as
   * soon as Privy has answered. Only sending needs a signer, so only the wallet
   * waits for one — and it waits behind its own content, with whatever balance
   * was cached, rather than behind a blank screen.
   *
   * The case this most matters for is a message notification. Opening one used
   * to land on the spinner and sit there until the wallet finished bootstrapping
   * — a second or more of nothing, to read a message that needed none of it. The
   * chat stack is now rendered before this check is reached at all, so a tapped
   * notification goes straight to the thread.
   */
  const walletSignerPending = runtime.loading && !runtime.service;
  /**
   * Nothing blocks on the signer any more.
   *
   * This was `walletSignerPending && tab === "wallet"`, which still meant the
   * wallet — the tab the app opens on — showed a spinner over "Finding your
   * smart wallet…" for as long as discovery took. That message is an
   * implementation detail of ours, and the screen behind it is one we already
   * have the numbers for: the balance is cached per address and the recent
   * transactions are cached too.
   *
   * So the wallet paints from that cache immediately and the figures correct
   * themselves when the live values land. The only thing genuinely unavailable
   * before the signer exists is SENDING, and that is gated at the send button
   * rather than by hiding the whole screen.
   *
   * What makes this honest rather than a lie about fresh data is the spinner in
   * the top bar: the bell becomes one while anything is still arriving, so a
   * cached figure is never presented as confirmed.
   */
  const showBlockingWalletState = false;
  /**
   * Anything still loading in the background, for the quiet spinner in the top
   * bar. Deliberately NOT a blocking state: it is there so that an app showing
   * cached data is honest about the fact, not so that somebody waits for it.
   */
  const backgroundLoading = walletSignerPending || !backendBootstrapReady || !profileFresh;
  // A boot that never finishes is indistinguishable from a crash to the user.
  // After a grace period the blocking spinner offers the same way out the error
  // state does, so a wedged startup can always be escaped.
  const [bootStalled, setBootStalled] = useState(false);
  useEffect(() => {
    if (!showBlockingWalletState) {
      setBootStalled(false);
      return;
    }
    const timeout = setTimeout(() => setBootStalled(true), 12000);
    return () => clearTimeout(timeout);
  }, [showBlockingWalletState]);
  // The send pane keeps the header (it is not a separate context) but takes the
  // dock's space, since its keypad reaches the bottom of the screen.
  const sendPaneActive = tab === "wallet" && walletPane === "send";

  /**
   * The chat stack, innermost first. Each of these is a full screen with its own
   * header, so the shell's top bar and dock are both hidden for them.
   *
   * Hiding the top bar is the point of doing it this way. A chat that kept it
   * had two headers — the app's brand row above the conversation's own — which
   * is what the old modal did and what made it look like a sheet over the app
   * rather than a place in it.
   */
  const chatStackActive = Boolean(
    chatRoute || chatInfoRoute || newMessageRoute || contactDetailRoute,
  );
  // The same maps Activity and the wallet build, so a transaction opened from a
  // chat card labels its parties identically to the same transfer opened from
  // the history list.
  const { contactNameByAddress, merchantNameByAddress } = useMemo(
    () => buildAddressNameMaps(contacts, locations, merchantLabelsByAddress),
    [contacts, locations, merchantLabelsByAddress],
  );
  const showStandardChrome = !chatStackActive;
  const dockVisible = showStandardChrome && !sendPaneActive;
  /**
   * Always a SafeAreaView, including for the chat stack.
   *
   * showStandardChrome decides whether the TOP BAR and the DOCK are drawn. It
   * must not also decide whether the screen respects the safe area, which is a
   * different question with a different answer: the chat stack has no top bar,
   * but it does have its own header with a back button in it, and without the
   * inset that header renders under the status bar and the notch.
   *
   * The `View` branch this replaces was unreachable — showStandardChrome was a
   * hardcoded `true` until the chat stack needed it — so it had never been
   * seen to be wrong.
   */
  const RootContainer = SafeAreaView;
  /**
   * Shares a transaction into a chat.
   *
   * One handler for every entrance — the wallet's recent list, Activity, and a
   * card in a chat — so the sheet it opens is the same from all of them.
   */
  const shareTransactionToChat = useCallback(
    (txHash: string) => {
      setShareTarget({ kind: "transaction", txHash, label: t("app.transaction") });
    },
    [],
  );

  const walletHomeContent = (
    <WalletHomeScreen
      w9Status={w9Status}
      w9Busy={w9Busy}
      onStartW9={handleStartW9}
      balance={smartBalance === "..." ? smartBalance : formatDisplayBalance(smartBalance, clientConfig.tokenDecimals)}
      tokenSymbol={clientConfig.tokenSymbol}
      explorerURL={clientConfig.explorerURL}
      onShareTransaction={shareTransactionToChat}
      faucetAddress={clientConfig.faucetAddress}
      smartAddress={smartAddress}
      selectedWalletLabel={selectedWalletLabel}
      isPrimaryWallet={isPrimaryWallet}
      recentTransactions={walletTransactions}
      transactionsLoaded={walletTransactionsLoaded}
      contacts={contacts}
      merchants={locations}
      merchantLabels={merchantLabelsByAddress}
      activeAddress={smartAddress}
      refreshing={refreshingHome}
      onRefresh={async () => {
        setRefreshingHome(true);
        try {
          await refreshEverything();
        } finally {
          setRefreshingHome(false);
        }
      }}
      onOpenSend={() => {
        if (merchantModeActive) {
          Alert.alert(t("app.merchantMode"), t("app.sendingIsDisabledOnThis"));
          return;
        }
        setWalletPane("send");
      }}
      onOpenReceive={() => {
        setWalletPane("receive");
      }}
      onOpenActivity={() => {
        if (merchantModeActive) {
          return;
        }
        setTab("activity");
      }}
      onOpenWalletChooser={() => {
        setShowWalletChooser(true);
      }}
      showWalletChooser={canChooseWallet && !merchantModeActive}
      merchantMode={merchantModeActive}
      merchantLocationName={merchantModeDevice?.locationName}
    />
  );
  const walletOverlayContent =
    walletOverlayPane === "send" && !merchantModeActive ? (
      <SendScreen
        clientConfig={clientConfig}
        contacts={contacts}
        merchants={locations}
        availableBalance={smartBalance}
        backendClient={backendClient}
        hapticsEnabled={preferences.hapticsEnabled}
        defaultEntryMode={preferences.defaultSendEntryMode}
        onPrepareSend={handleSend}
        onCompleteFlow={completeSendFlow}
        onExitFlow={finishSendFlow}
        onNavigationSwipeEnabledChange={setWalletPaneBackSwipeEnabled}
        draft={sendDraft}
        onDraftApplied={() => setSendDraft(null)}
        onOpenUniversalLink={(link) => {
          if (link.type === "redeem") {
            openRedeemFlowForCode(link.code);
            return;
          }
          if (link.type === "addcontact") {
            setPendingContactAddress(link.address);
            setTab("contacts");
            return;
          }
          // A reference link scanned into the SEND screen is somebody holding
          // the wrong QR code up to the wrong camera: an event or a merchant
          // listing is not something to pay. Refused with a reason rather than
          // coerced into a recipient, which is what reading `.address` off it
          // would have done.
          if (link.type === "event" || link.type === "merchant" || link.type === "transaction") {
            showToast(t("app.thatSALinkTo"), "info");
            return;
          }
          openSendDraft({
            recipient: link.address,
            amount: link.type === "request" ? link.amount : undefined,
            memo: link.type === "request" ? link.memo : undefined,
            tipToAddress: link.type === "request" ? link.tipToAddress : undefined,
            recipientKind: "payment-link",
            source: "sfluv-link",
          });
        }}
      />
    ) : walletOverlayPane === "receive" ? (
      <ReceiveScreen
        clientConfig={clientConfig}
        accountAddress={
          merchantModeActive && merchantModeDevice?.walletAddress
            ? merchantModeDevice.walletAddress
            : smartAddress || runtime.discovery?.ownerAddress || ethers.constants.AddressZero
        }
        onRedeemCodeScanned={openRedeemFlowForCode}
        onBack={() => closeWalletPaneToWallet()}
        showRedeemScanner={!merchantModeActive}
      />
    ) : null;
  const merchantOnboardingContent =
    merchantOnboardingState === null ? null : merchantApplicationOpen ? (
      <MerchantApplicationScreen
        onClose={() => setMerchantApplicationOpen(false)}
        onSubmit={async (draft) => {
          if (!backendClient) {
            throw new Error(t("app.notSignedInLogOut"));
          }
          await backendClient.submitMerchantApplication(draft);
          // Re-read before the form closes: the listing it just created is what
          // moves this account from "start" to "pending", and without the
          // refresh the gate screen would still be offering the form.
          await refreshEverything();
        }}
      />
    ) : (
      <MerchantOnboardingScreen
        state={merchantOnboardingState}
        locationName={merchantPendingLocation?.name}
        busy={merchantModeBusy}
        onStartApplication={() => setMerchantApplicationOpen(true)}
        onRefresh={refreshEverything}
        onLogout={confirmLogout}
      />
    );
  const merchantSetupContent = (
    <MerchantDeviceSetupScreen
      locations={merchantModeLocations}
      ready={merchantSetupReady}
      passcodeSet={merchantModeStatus?.passcodeSet === true}
      hasApprovedLocation={appUser?.isMerchant === true}
      busy={merchantModeBusy}
      onCreatePin={handleSetMerchantModePin}
      onConfirmPin={handleConfirmMerchantModePin}
      onSelectLocation={handleEnableMerchantMode}
      onRefresh={refreshEverything}
      onLogout={confirmLogout}
      onContactSupport={() => setContactSupportOpen(true)}
      onRequestPinHelp={async () => {
        if (!backendClient) {
          throw new Error(t("app.notSignedInLogOut"));
        }
        await backendClient.requestMerchantModePinHelp(appUser?.contactEmail ?? undefined);
      }}
    />
  );
  const merchantTodayContent = (
    <MerchantTodayScreen
      today={merchantToday}
      loading={merchantTodayLoading}
      refreshing={merchantTodayRefreshing}
      onRefresh={() => void refreshMerchantToday({ silent: true })}
      locationName={merchantModeDevice?.locationName}
      tokenSymbol={clientConfig.tokenSymbol}
      canSwitchLocation={merchantModeLocations.length > 1}
      onSwitchLocation={() => {
        setMerchantSwitchError(null);
        setMerchantLocationChooserOpen(true);
      }}
    />
  );
  const walletTabContent =
    walletOverlayPane !== null ? (
      <View style={styles.walletPaneStack}>
        <View style={styles.walletPaneBase}>{walletHomeContent}</View>
        <Animated.View
          // The pane's offset is a distance in the reading direction (it
          // comes in from the trailing edge), so it is mirrored in Arabic.
          style={[styles.walletPaneOverlay, { transform: [{ translateX: Animated.multiply(walletPaneTranslateX, dirSign()) }] }]}
          {...walletPanePanResponder.panHandlers}
        >
          {walletOverlayContent}
        </Animated.View>
      </View>
    ) : (
      walletHomeContent
    );

  // Contacts renders in two places and must behave the same in both: as a
  // segment inside Messages when the community features are on, and as its own
  // dock screen when they are off. Built once here so the two cannot drift.
  // The add-contact link this account's QR encodes. Built here as well as in
  // ContactsScreen because the Profile pane is assembled by the shell.
  const contactShareLink = useMemo(() => {
    if (!smartAddress) {
      return null;
    }
    try {
      return buildUniversalAddContactLink({ address: smartAddress }, clientConfig);
    } catch {
      // An address the link builder will not checksum. Nothing to show rather
      // than a QR code for a malformed address.
      return null;
    }
  }, [clientConfig, smartAddress]);

  /**
   * Paints the wallet before discovery has run.
   *
   * The cached balance is keyed by address, and the address normally arrives
   * with `runtime.discovery` — which is the slow part of boot. The default
   * wallet address is also persisted per user (see walletPreferencesStorageKey)
   * and read much earlier, so it is used as the address to paint from until
   * discovery supplies the authoritative one.
   *
   * Safe because this address is only ever used for DISPLAY and for choosing
   * which cached figures to show. Signing goes through `runtime.service`, which
   * does not exist yet at this point — so a stale seed cannot send anything
   * anywhere. It is the same trade the beta cache makes: keyed per user, and
   * wrong only in the sense of being one session old.
   */
  useEffect(() => {
    if (smartAddress) {
      return;
    }
    // No separate "preferences loaded" gate: an unloaded value is simply empty,
    // and empty means there is nothing to seed. The effect re-runs when it
    // arrives.
    const seeded = walletPreferences.defaultWalletAddress?.trim();
    if (!seeded) {
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [cachedBalance, cachedTransactions] = await Promise.all([
          AsyncStorage.getItem(walletBalanceCacheKey(seeded)),
          AsyncStorage.getItem(walletTransactionsCacheKey(seeded)),
        ]);
        if (cancelled) {
          return;
        }
        // Only the balance and history are seeded, not smartAddress itself:
        // letting the real discovery own that field keeps one writer for it and
        // avoids a race where a seeded value is mistaken for a confirmed one.
        if (cachedBalance?.trim()) {
          seededTransactionsAddressRef.current = seeded.toLowerCase();
          setSmartBalance((current) => (current === "..." ? cachedBalance.trim() : current));
        }
        const history = cachedTransactions ? (JSON.parse(cachedTransactions) as AppTransaction[]) : null;
        if (Array.isArray(history) && history.length > 0) {
          seededTransactionsAddressRef.current = seeded.toLowerCase();
          setWalletTransactions((current) => (current.length > 0 ? current : history));
          setActivityTransactions((current) => (current.length > 0 ? current : history));
          setWalletTransactionsLoaded(true);
          setActivityTransactionsLoaded(true);
        }
      } catch {
        // No cache is the first-run case, and the screen reads "..." for a
        // moment, which is what it did before.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [smartAddress, walletPreferences.defaultWalletAddress]);

  const contactsScreenElement = (
    <ContactsScreen
      backendClient={backendClient ?? null}
      clientConfig={clientConfig}
      contacts={contacts}
      shareAddress={smartAddress}
      syncNotice={syncNotice}
      incomingContactAddress={pendingContactAddress}
      onIncomingContactAddressHandled={() => {
        setPendingContactAddress(null);
      }}
      onAddContact={async (name, address) => {
        if (!backendClient) {
          throw new Error(t("app.backendNotConfigured"));
        }
        await backendClient.addContact(name, address);
        const updatedContacts = await backendClient.getContacts();
        setContacts(updatedContacts);
      }}
      onUpdateContact={async (contact) => {
        if (!backendClient) {
          throw new Error(t("app.backendNotConfigured"));
        }
        await backendClient.updateContact(contact);
        const updatedContacts = await backendClient.getContacts();
        setContacts(updatedContacts);
      }}
      onToggleFavorite={async (contact) => {
        if (!backendClient) {
          throw new Error(t("app.backendNotConfigured"));
        }
        await backendClient.toggleFavorite(contact);
        const updatedContacts = await backendClient.getContacts();
        setContacts(updatedContacts);
      }}
      onDeleteContact={async (contactID) => {
        if (!backendClient) {
          throw new Error(t("app.backendNotConfigured"));
        }
        await backendClient.deleteContact(contactID);
        const updatedContacts = await backendClient.getContacts();
        setContacts(updatedContacts);
      }}
      onOpenContact={setContactDetailRoute}
      profileElement={
        <MyProfileScreen
          backendClient={backendClient ?? null}
          shareQRValue={contactShareLink}
          shareAddress={smartAddress}
          chatEnabled={chatEnabled}
          onToast={showToast}
        />
      }
    />
  );

  return (
    <RootContainer style={[styles.safe, !showStandardChrome ? styles.safeFullscreen : undefined]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      {/* The decorative orbs behind the top bar.
          Hidden for the chat stack: those screens have no top bar, so the orbs
          showed in the safe-area strip above the chat's own header — a band of
          tinted colour over the pill on a Face ID phone, which read as the
          screen being cut off at the top. The backdrop itself stays, so the
          strip is flat background and continuous with the header below it. */}
      <View style={styles.topBackdrop}>
        {showStandardChrome ? (
          <>
            <View style={styles.topOrbLarge} />
            <View style={styles.topOrbSmall} />
          </>
        ) : null}
      </View>

      {/* ── The in-app banner's anchor ───────────────────────────────────────

          Notifications while the app is open, drawn OVER whatever is at the top
          of the screen rather than pushing it down — displacing the layout
          would move whatever the person was about to tap.

          A zero-height view in normal flow, with the banner absolutely
          positioned inside it. In flow is what puts it in the right place: this
          root is core SafeAreaView, which applies the inset as padding, and an
          absolute child of the ROOT ignores padding and sits behind the Dynamic
          Island (InAppBanner's wrap style has the full story). A flow child
          starts below the padding, so the banner comes down exactly where the
          top bar begins on every device — and, having no height, it moves
          nothing.

          Here rather than inside the top bar, which is where it used to live.
          The top bar unmounts while a chat is open, so the banner went with
          it: one showing when a chat opened replayed when the chat closed, and
          one for ANOTHER conversation that arrived mid-chat waited until you
          left. Mounted for the life of the shell, it shows over a chat header
          as readily as over the top bar, which is where Telegram puts it.

          Always mounted, never conditional, for the reason it always was: the
          card keeps its own copy of the notification so it can finish sliding
          out after the shell has cleared it. */}
      <View style={styles.bannerAnchor} pointerEvents="box-none">
        <InAppBanner
          notification={banner}
          onDismiss={dismissBanner}
          hapticsEnabled={preferences.hapticsEnabled}
          client={backendClient ?? null}
        />
      </View>

      {/* ── The top bar and the content, as one stack ─────────────────────

          The chat stack overlays BOTH, from inside this wrapper. It used to
          overlay only the content, so the top bar had to be unmounted to give
          the chat the full height — and the content area grew upward by the
          bar's height in the same commit the chat began sliding in, so the
          inbox visibly jumped up beside the incoming chat, then back down when
          it closed. Now the bar stays mounted, inert and hidden from VoiceOver
          under the chat, nothing underneath moves, and the chat slides in over
          an intact screen the way a navigation push does.

          The wrapper is in normal flow, so its top is below the safe-area
          inset that the root SafeAreaView applies as padding — which is why
          the overlay can be an absolute fill of it without landing behind the
          Dynamic Island, as an absolute child of the root would. */}
      <View style={styles.chromeStack}>
        <View
          style={styles.topBar}
          pointerEvents={showStandardChrome ? "auto" : "none"}
          accessibilityElementsHidden={!showStandardChrome}
          importantForAccessibility={showStandardChrome ? "auto" : "no-hide-descendants"}
        >
            <View style={styles.topTitleWrap}>
              <Text style={styles.brandKicker}>SFLuv</Text>
              <Text style={styles.brand}>{activeTitle}</Text>
            </View>
            <View style={styles.topActions}>
              {!merchantKiosk && !accountRoutingPending ? (
                <Pressable
                  style={styles.iconButton}
                  onPress={openNotificationPanel}
                  accessibilityRole="button"
                  accessibilityLabel={
                    backgroundLoading
                      ? t("app.notificationsStillLoading")
                      : panelNotificationCount > 0
                        ? t("app.notificationsOutstanding", { count: panelNotificationCount })
                        : t("app.notifications")
                  }
                >
                  {/* The bell IS the loading indicator while anything is still
                      arriving.
                      Better than a spinner of its own beside it, for a reason
                      that is about meaning rather than space: notifications are
                      exactly the thing that cannot be trusted until there is a
                      live connection, so a spinner in their place is saying
                      something true about that control. A second spinner
                      elsewhere would just be saying "busy". */}
                  {backgroundLoading ? (
                    <ThemedActivityIndicator size="small" color={palette.primaryStrong} />
                  ) : (
                    <Ionicons
                      name={panelNotificationCount > 0 ? "notifications" : "notifications-outline"}
                      size={18}
                      color={palette.primaryStrong}
                    />
                  )}
                  {panelNotificationCount > 0 && !backgroundLoading ? (
                    <View style={styles.topBadge}>
                      <Text style={styles.topBadgeText}>
                        {panelNotificationCount > 9 ? "9+" : panelNotificationCount}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              ) : null}
              {merchantSetupFlow ? (
                /* The one control that must exist on every screen of the setup
                   flow. Settings cannot be opened from any of them, so the button
                   that used to sit here did nothing; and on the first-run screens
                   there was no button at all, which is how a device could end up
                   with no way to leave the account from the chrome. */
                <Pressable
                  style={styles.iconButton}
                  onPress={confirmLogout}
                  accessibilityRole="button"
                  accessibilityLabel={t("app.logOut2")}
                  accessibilityHint={t("app.signsThisDeviceOutOf")}
                >
                  <Ionicons name="log-out-outline" size={18} color={palette.primaryStrong} />
                </Pressable>
              ) : !merchantDeviceEnrollable ? (
                <Pressable
                  style={[styles.iconButton, tab === "settings" ? styles.iconButtonActive : undefined]}
                  // Icon-only, and in merchant mode it is the ONLY control on the
                  // screen — without a label it reaches VoiceOver as a bare glyph.
                  accessibilityRole="button"
                  accessibilityLabel={merchantModeActive ? t("app.merchantModeOptions") : t("app.settings")}
                  accessibilityHint={
                    merchantModeActive ? t("app.moveThisDeviceToAnother") : undefined
                  }
                  onPress={() => {
                    if (merchantModeActive) {
                      setMerchantModeExitOpen(true);
                      return;
                    }
                    setTab("settings");
                  }}
                >
                  <Ionicons
                    name={
                      merchantModeActive ? "lock-closed-outline" : tab === "settings" ? "settings" : "settings-outline"
                    }
                    size={18}
                    color={palette.primaryStrong}
                  />
                </Pressable>
              ) : null}
            </View>
        </View>

        <View
          style={styles.contentShell}
          // Covered by the chat, so out of the accessibility tree as well as
          // out of sight — VoiceOver could otherwise walk into the inbox
          // underneath the conversation.
          accessibilityElementsHidden={chatStackActive}
          importantForAccessibility={chatStackActive ? "no-hide-descendants" : "auto"}
        >
          <Animated.View
            style={[styles.content, { opacity: tabFade, transform: [{ translateX: tabSlideX }] }]}
          >
            {showBlockingWalletState ? (
              <View style={styles.centerState}>
                <ThemedActivityIndicator size="large" color={palette.primaryStrong} />
                <Text style={styles.stateText}>
                  {runtime.loadingMessage || t("app.preparingYourWallet")}
                </Text>
                {bootStalled ? (
                  <>
                    <Text style={styles.stateText}>{t("app.thisIsTakingLongerThan")}</Text>
                    <Pressable style={styles.connectionStateButton} onPress={onRetryConnection}>
                      <Text style={styles.connectionStateButtonText}>{t("app.tryAgain")}</Text>
                    </Pressable>
                    <Pressable onPress={handleLogout}>
                      <Text style={styles.connectionStateLogoutText}>{t("app.logOut2")}</Text>
                    </Pressable>
                  </>
                ) : null}
              </View>
            ) : runtime.error ? (
              <View style={styles.centerState}>
                {runtimeOffline ? (
                  <View style={styles.connectionStateCard}>
                    <View style={styles.connectionStateIconWrap}>
                      <Ionicons name="cloud-offline-outline" size={26} color={palette.primaryStrong} />
                    </View>
                    <Text style={styles.connectionStateTitle}>{t("app.noConnection")}</Text>
                    <Text style={styles.connectionStateBody}>
                      {t("app.offlineAccountBody")}
                    </Text>
                    <Pressable style={styles.connectionStateButton} onPress={onRetryConnection}>
                      <Text style={styles.connectionStateButtonText}>{t("app.tryAgain")}</Text>
                    </Pressable>
                    <Pressable onPress={handleLogout}>
                      <Text style={styles.connectionStateLogoutText}>{t("app.logOut2")}</Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.connectionStateCard}>
                    <View style={styles.connectionStateIconWrap}>
                      <Ionicons name="alert-circle-outline" size={26} color={palette.primaryStrong} />
                    </View>
                    <Text style={styles.connectionStateTitle}>
                      {runtimeNodeIssue ? t("app.networkHiccup") : t("app.somethingWentWrong")}
                    </Text>
                    <Text style={styles.connectionStateBody}>
                      {runtimeNodeIssue
                        ? t("app.theNetworkNodeHadTrouble")
                        : t("app.weCouldNotFinishSetting")}
                    </Text>
                    <ScrollView
                      style={styles.errorScroll}
                      contentContainerStyle={styles.errorScrollContent}
                      showsVerticalScrollIndicator
                      nestedScrollEnabled
                    >
                      <Text style={styles.errorText}>{runtime.error}</Text>
                    </ScrollView>
                    <Pressable style={styles.connectionStateButton} onPress={onRetryConnection}>
                      <Text style={styles.connectionStateButtonText}>{t("app.tryAgain")}</Text>
                    </Pressable>
                    <Pressable onPress={handleLogout}>
                      <Text style={styles.connectionStateLogoutText}>{t("app.logOut2")}</Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ) : accountRoutingPending ? (
              // Ahead of everything, including the merchant screens themselves:
              // until the profile and the merchant-mode calls answer, rendering
              // anything at all means guessing which app this account gets, and
              // the guess that shows is the one a merchant is never given.
              <View style={styles.centerState}>
                <ThemedActivityIndicator size="large" color={palette.primaryStrong} />
                <Text style={styles.stateText}>{t("app.loadingYourAccount")}</Text>
              </View>
            ) : merchantOnboardingContent ? (
              // Ahead of every tab: a merchant account with no till has no app to
              // be given, only the application or the wait.
              merchantOnboardingContent
            ) : merchantDeviceEnrollable ? (
              merchantSetupContent
            ) : merchantModeActive ? (
              merchantTodayContent
            ) : tab === "wallet" ? (
              walletTabContent
            ) : tab === "activity" ? (
              <ActivityScreen
                transactions={activityTransactions}
                tokenSymbol={clientConfig.tokenSymbol}
                explorerURL={clientConfig.explorerURL}
                onShareTransaction={shareTransactionToChat}
                faucetAddress={clientConfig.faucetAddress}
                transactionsLoaded={activityTransactionsLoaded}
                contacts={contacts}
                merchants={locations}
                merchantLabels={merchantLabelsByAddress}
                activeAddress={smartAddress}
                selectedWalletLabel={selectedWalletLabel}
                focusTxHash={activityFocusHash}
                onFocusHandled={clearActivityFocus}
                onBack={() => {
                  setTab("wallet");
                  setWalletPane("home");
                }}
                refreshing={refreshingActivity}
                loadingMore={loadingMoreActivity}
                canLoadMore={activityHasMore}
                onRefresh={async () => {
                  setRefreshingActivity(true);
                  try {
                    if (smartAddressRef.current) {
                      await refreshActivityTransactionsFromBackend(smartAddressRef.current, { silent: true });
                    }
                    await refreshSelectedWalletBalance({ silent: true });
                  } finally {
                    setRefreshingActivity(false);
                  }
                }}
                onLoadMore={loadMoreActivityTransactions}
              />
            ) : tab === "improver" ? (
              <ImproverScreen
                user={appUser}
                improver={appImprover}
                tokenSymbol={clientConfig.tokenSymbol}
                backendClient={backendClient}
                hapticsEnabled={preferences.hapticsEnabled}
                onRefreshProfile={loadAppProfile}
                onImproverUpdated={handleImproverUpdated}
                requestedSection={improverRouteRequest.section}
                requestedSectionNonce={improverRouteRequest.nonce}
                onCredentialDataUpdated={handleImproverCredentialDataUpdated}
              />
            ) : tab === "volunteer" ? (
              <VolunteerScreen
                w9Status={w9Status}
                w9Busy={w9Busy}
                onStartW9={handleStartW9}
                backendClient={backendClient}
                tokenSymbol={clientConfig.tokenSymbol}
                hapticsEnabled={preferences.hapticsEnabled}
                onShareEvent={(event) =>
                  setShareTarget({ kind: "event", eventId: event.id, label: event.title })
                }
                requestedEventId={volunteerRouteRequest.eventId}
                requestedEventNonce={volunteerRouteRequest.nonce}
                requestedSignWaivers={volunteerRouteRequest.signWaivers === true}
                volunteerListOptIn={appUser?.volunteerListOptIn}
                onVolunteerListOptInChange={(volunteerListOptIn) => {
                  setAppUser((current) => (current ? { ...current, volunteerListOptIn } : current));
                }}
                onToast={showToast}
                signerName={appUser?.name ?? ""}
              />
            ) : tab === "map" ? (
              <MapScreen
                locations={listedLocations}
                viewMode={merchantMapViewMode}
                onChangeViewMode={setMerchantMapViewMode}
                recenterNonce={mapRecenterNonce}
                focusLocationId={mapFocusLocationId}
                onFocusHandled={() => setMapFocusLocationId(null)}
                onShareLocation={(location) =>
                  setShareTarget({ kind: "merchant", locationId: location.id, label: location.name })
                }
                onPayLocation={(location) => {
                  if (!location.payToAddress) {
                    showToast(t("app.paymentIsNotAvailableFor"), "error");
                    return;
                  }
                  openSendDraft({
                    recipient: location.payToAddress,
                    tipToAddress:
                      location.tipToAddress &&
                      location.tipToAddress.toLowerCase() !== location.payToAddress.toLowerCase()
                        ? location.tipToAddress
                        : undefined,
                    recipientLabel: location.name,
                    recipientKind: "merchant",
                  }, { returnTab: "map" });
                }}
              />
            ) : tab === "bulletin" ? (
              <BulletinScreen
                backendClient={backendClient ?? null}
                tokenSymbol={clientConfig.tokenSymbol}
                locations={listedLocations}
                hapticsEnabled={preferences.hapticsEnabled}
                onMessageAboutPost={async (post: BulletinPost) => {
                  if (!backendClient) {
                    throw new Error(t("app.backendNotConfigured"));
                  }
                  const conversation = await backendClient.startConversation(post.author.user_id, post.id);
                  openConversation(conversation.id);
                }}
                onOpenEvent={(eventId) => {
                  if (canAccessVolunteerPanel) {
                    openVolunteerPanel(eventId);
                  } else {
                    showToast(t("app.volunteerEventsArenTAvailable"), "info");
                  }
                }}
                onToast={showToast}
              />
            ) : tab === "notifications" ? (
              <NotificationsScreen
                feed={screenNotificationFeed}
                loading={notificationsLoading}
                loadingMore={notificationsLoadingMore}
                error={notificationsError}
                onRefresh={async () => {
                  await refreshNotificationFeed({ silent: true });
                  await markNotificationsSeen();
                  await refreshImproverNotifications();
                  await handleMarkImproverNotificationsSeen();
                }}
                onLoadMore={loadMoreNotifications}
                onAction={runNotificationAction}
                onOpenAppLink={onOpenAppLink}
                onOpenSupportChat={
                  chatEnabled
                    ? async (requestId) => {
                        if (!backendClient) {
                          return;
                        }
                        try {
                          // One call does all of it: opens or reopens the thread,
                          // posts the ticket as a reference card so both ends can
                          // see which request they are talking about, and returns
                          // a draft opening line.
                          const opened = await backendClient.openSupportConversation(requestId);
                          setSupportReplyDraft(opened.draft);
                          openChat(opened.conversation_id, { autoFocus: true });
                        } catch (error) {
                          showToast(
                            error instanceof BulletinRequestError
                              ? error.message
                              : t("app.couldnTOpenAChat"),
                            "error",
                          );
                        }
                      }
                    : undefined
                }
                onOpen={(item) => {
                  // Routed by the push payload the notification was sent with,
                  // so a history row lands in the same place tapping the real
                  // push would have.
                  const target = targetFromData(item.data);
                  recordStep("notification", "opened from the list", { target: target.kind });
                  expectNotificationArrival(target, "list");
                  navigateToNotificationTarget(target);
                  resolveNotificationTarget(target);
                }}
                onClose={() => setTab("wallet")}
              />
            ) : chatEnabled && (tab === "messages" || tab === "contacts") ? (
              <MessagesScreen
                backendClient={backendClient ?? null}
                tokenSymbol={clientConfig.tokenSymbol}
                hapticsEnabled={preferences.hapticsEnabled}
                requestedSegment={tab === "contacts" ? "contacts" : undefined}
                requestedSegmentNonce={tab === "contacts" ? messagesRouteRequest.nonce : undefined}
                onUnreadChange={handleInboxUnread}
                onChatsOpened={handleChatsOpened}
                onOpenConversation={(conversationId) => openChat(conversationId, { autoFocus: true })}
                onStartConversation={(userId) => void startConversationWith(userId)}
                onNewMessage={() => setNewMessageRoute({ mode: "choose" })}
                onToast={showToast}
                subscribe={subscribeRealtime}
                contactsElement={contactsScreenElement}
              />
            ) : tab === "contacts" ? (
              contactsScreenElement
            ) : (
              <SettingsScreen
                user={appUser}
                onContactSupport={backendClient ? () => setContactSupportOpen(true) : undefined}
                tokenSymbol={clientConfig.tokenSymbol}
                improver={appImprover}
                wallets={settingsWallets}
                ownedLocations={ownedLocations}
                merchantModeLocations={merchantModeLocations}
                primaryWalletAddress={appUser?.primaryWalletAddress}
                syncNotice={syncNotice}
                preferences={preferences}
                notificationPermissionStatus={pushSyncState.permissionStatus}
                notificationSyncState={pushSyncState.syncState}
                notificationTokenRegistered={Boolean(pushSyncState.token)}
                notificationAddressCount={pushSyncState.addressCount}
                notificationSubscribedCount={pushSyncState.subscribedCount}
                notificationStatusMessage={pushSyncState.message}
                onSyncNotifications={handleSyncPushNotifications}
                onLogout={confirmLogout}
                googleLinked={googleLinked}
                googleLinkedEmail={googleLinkedEmail}
                googleActionBusy={googleActionBusy}
                googleMessage={googleMessage}
                googleCanDisconnect={googleCanDisconnect}
                googleDisconnectDisabledReason={googleDisconnectDisabledReason}
                onLinkGoogle={onLinkGoogle}
                onDisconnectGoogle={onDisconnectGoogle}
                appleLinked={appleLinked}
                appleLinkedEmail={appleLinkedEmail}
                appleLinkBusy={appleLinkBusy}
                appleLinkMessage={appleLinkMessage}
                appleCanDisconnect={appleCanDisconnect}
                appleDisconnectDisabledReason={appleDisconnectDisabledReason}
                onLinkApple={onLinkApple}
                onDisconnectApple={onDisconnectApple}
                onRenameWallet={handleRenameWallet}
                onSetPrimaryWallet={handleSetPrimaryWallet}
                onSetWalletVisibility={handleSetWalletVisibility}
                merchantModeStatus={merchantModeStatus}
                merchantModeBusy={merchantModeBusy}
                merchantModeMessage={merchantModeMessage}
                credentialRequests={improverCredentialRequests}
                credentialTypes={improverCredentialTypes}
                credentialRequestsLoading={improverCredentialRequestsLoading}
                onSetMerchantModePin={handleSetMerchantModePin}
                onEnableMerchantMode={handleEnableMerchantMode}
                accountDeletionBusy={accountDeletionBusy}
                accountDeletionMessage={accountDeletionMessage}
                onUpdateImproverRewardsWallet={async (address) => {
                  if (!backendClient) {
                    throw new Error(t("app.backendNotConfigured"));
                  }
                  await backendClient.updateImproverPrimaryRewardsAccount(address.trim());
                  await loadAppProfile();
                }}
                volunteerPanelAvailable={canAccessVolunteerPanel}
                volunteerReminderPreferences={volunteerReminderPreferences}
                onUpdateVolunteerReminderPreferences={(next) => {
                  void handleUpdateVolunteerReminderPreferences(next);
                }}
                onOpenImprover={() => {
                  openImproverPanel("workflows");
                }}
                onOpenImproverCredentials={() => {
                  openImproverPanel("credentials");
                }}
                onDeleteAccount={handleDeleteAccount}
                onUpdatePreferences={handleUpdatePreferences}
              />
            )}
          </Animated.View>

          {/* ── The profile gate ────────────────────────────────────────────
              Required the first time Chats is opened, because a message from an
              account with no name is worse for the person receiving it than a
              form is for the person sending it. Cancelling returns them to the
              tab they came from — see ProfileSetupModal's own note. */}
          <ProfileSetupModal
            visible={profileGateOpen}
            client={backendClient ?? null}
            mode={profileExists ? "edit" : "required"}
            onCancel={() => {
              setProfileGateOpen(false);
              // Back where they were. Leaving them on a Chats tab they cannot use
              // would be a dead end with no way to get the prompt back.
              if (profileExists === false && (tab === "messages" || tab === "contacts")) {
                setTab(tabBeforeChatRef.current === "messages" ? "wallet" : tabBeforeChatRef.current);
              }
            }}
            onSaved={() => {
              setProfileGateOpen(false);
              setProfileExists(true);
            }}
          />

          {/* Writing to SFLuv. Submitted through the authenticated client, which
              is what attributes the request to this account — see the note on
              ContactSupportModal. */}
          <ContactSupportModal
            visible={contactSupportOpen}
            backendClient={backendClient ?? null}
            defaultEmail={appUser?.contactEmail ?? undefined}
            defaultName={appUser?.name ?? undefined}
            onClose={() => setContactSupportOpen(false)}
          />

          {/* Sharing a merchant, event or transaction into a chat. */}
          <ShareSheet
            target={shareTarget}
            backendClient={backendClient ?? null}
            clientConfig={clientConfig}
            chatEnabled={chatEnabled}
            hapticsEnabled={preferences.hapticsEnabled}
            onClose={() => {
              setShareTarget(null);
              // A file shared in from another app is a copy SFLuv was handed
              // (on iOS, in the app-group container, where nothing else cleans
              // it up). Sent or not, it is done with once the sheet closes.
              discardSharedFiles(sharedFileUris.current);
              sharedFileUris.current = [];
            }}
            onShared={(conversationIds: number[]) => {
              // One chat: go there, because that is almost certainly where the
              // conversation continues. Several: stay put, since there is no one
              // destination and jumping to an arbitrary one would be wrong.
              if (conversationIds.length === 1) {
                openChat(conversationIds[0], { autoFocus: false });
              }
            }}
            onToast={showToast}
          />

          {/* A transaction opened from a chat card. Rendered by the shell rather
              than by a tab, because a chat is reachable from any of them. */}
          <TransactionDetailsModal
            visible={Boolean(chatTransaction)}
            details={chatTransaction}
            tokenSymbol={clientConfig.tokenSymbol}
            explorerURL={clientConfig.explorerURL}
            onClose={() => setChatTransaction(null)}
          />
        </View>

        {/* ── The chat stack ───────────────────────────────────────────────
            Rendered instead of the tab content, innermost last so it draws on
            top. Each layer's back action pops exactly one, so info → chat →
            inbox works the way the swipe gesture implies it should. */}
        {/* The chat stack OVERLAYS the tab content rather than replacing it.
            A ternary unmounted the inbox the instant a chat opened, so the
            screen sliding in had nothing behind it — the list vanished, a
            blank gap slid across, and the chat arrived. Keeping both mounted
            means the inbox stays visible underneath for the length of the
            animation, which is what makes the push read as a push.

            The cost is that the tab underneath stays mounted while a chat is
            open, so its polling keeps running. That is the same tradeoff the
            map already makes for its own overlay, and it is why the inbox's
            poll is fifteen seconds rather than four. */}
        {chatStackActive ? (
          <View style={[styles.content, StyleSheet.absoluteFillObject, styles.chatStackOverlay]}>
            {chatRoute ? (
              <ChatScreen
                conversationId={chatRoute.conversationId}
                backendClient={backendClient ?? null}
                tokenSymbol={clientConfig.tokenSymbol}
                hapticsEnabled={preferences.hapticsEnabled}
                availableBalance={
                  smartBalance === "..."
                    ? undefined
                    : formatDisplayBalance(smartBalance, clientConfig.tokenDecimals)
                }
                autoFocus={chatRoute.autoFocus}
                expectMessageId={chatRoute.expectMessageId}
                placeholderTitle={chatRoute.placeholderTitle}
                initialDraft={supportReplyDraft}
                onInitialDraftApplied={() => setSupportReplyDraft(null)}
                onBack={closeChatRoute}
                onOpenInfo={setChatInfoRoute}
                myUserId={appUser?.id ?? ""}
                jumpTo={chatJump?.conversationId === chatRoute.conversationId ? chatJump : null}
                onSendPayment={handleSendInChat}
                onOpenTransaction={(ref) => {
                  // The wallet and Activity already have this sheet; the shell
                  // finds the row and shows the same one rather than building a
                  // third copy of it.
                  const match = [...walletTransactions, ...activityTransactions].find(
                    (transaction) => transaction.hash?.toLowerCase() === ref.txHash.toLowerCase(),
                  );
                  if (match) {
                    setChatTransaction(
                      buildTransactionDetailPayload(
                        match,
                        smartAddress,
                        contactNameByAddress,
                        merchantNameByAddress,
                        clientConfig.faucetAddress,
                      ),
                    );
                    return;
                  }
                  // No history row, which is the normal case rather than an
                  // error: those lists hold only this person's own transfers, so
                  // anything shared out of somebody else's history is missing
                  // from them by definition — and so is your own payment for the
                  // minute before the indexer catches up. This used to refuse
                  // with "that transaction isn't in your history", which meant
                  // a shared record could be opened by the person who shared it
                  // and nobody else.
                  //
                  // The thread carries the chain facts, so the sheet is built
                  // from those instead.
                  setChatTransaction(
                    buildChatTransactionPayload(
                      ref,
                      smartAddress,
                      contactNameByAddress,
                      merchantNameByAddress,
                      clientConfig.tokenDecimals,
                      clientConfig.faucetAddress,
                    ),
                  );
                }}
                onOpenMerchant={(locationId) => {
                  const match = listedLocations.find((location) => location.id === locationId);
                  if (!match) {
                    showToast(t("app.thatMerchantIsnTListed"), "info");
                    return;
                  }
                  // Opens the map's own merchant sheet. One sheet in the app,
                  // reached from a second place, rather than a second sheet.
                  setChatRoute(null);
                  setMapFocusLocationId(locationId);
                  setTab("map");
                }}
                onOpenEvent={(eventId) => {
                  setChatRoute(null);
                  openVolunteerPanel(eventId);
                }}
                subscribe={subscribeRealtime}
                sendTyping={sendTyping}
                onToast={showToast}
                onRead={(conversationId) => {
                  // The badge has already moved: the read is in pendingReads,
                  // which it counts through. What is left is the OS
                  // notification for that thread, cleared the same way tapping
                  // the push would have. A notification for a message already
                  // on screen is the thing this whole path is for getting rid of.
                  handleConversationOpened(conversationId);
                }}
              />
            ) : null}

            {chatInfoRoute ? (
              <View style={StyleSheet.absoluteFill}>
                <ChatInfoScreen
                  conversation={chatInfoRoute}
                  myUserId={appUser?.id ?? ""}
                  backendClient={backendClient ?? null}
                  hapticsEnabled={preferences.hapticsEnabled}
                  onBack={() => setChatInfoRoute(null)}
                  onConversationChanged={() => {
                    void (async () => {
                      if (!backendClient) {
                        return;
                      }
                      try {
                        setChatInfoRoute(await backendClient.getConversation(chatInfoRoute.id));
                      } catch {
                        // The screen keeps what it has; the thread behind it
                        // re-reads on its own socket event.
                      }
                    })();
                  }}
                  onLeft={() => {
                    // Left the group or archived the thread: there is nothing
                    // to go back to, so the whole stack closes.
                    setChatInfoRoute(null);
                    setChatRoute(null);
                    setTab(chatEnabled ? "messages" : "wallet");
                  }}
                  onOpenMember={(userId) => {
                    setChatInfoRoute(null);
                    // One page per person: if they are in the address book,
                    // their contact card IS their profile page, so tapping a
                    // member goes there rather than to a second view of the
                    // same human. Somebody not saved has no card to show, so
                    // the useful thing is to open a chat with them.
                    const saved = contacts.find((entry) => entry.userId === userId);
                    if (saved) {
                      setContactDetailRoute(saved);
                      return;
                    }
                    void startConversationWith(userId);
                  }}
                  onAddMembers={(conversationId) =>
                    setNewMessageRoute({ mode: "add", conversationId })
                  }
                  onJumpToMessage={(messageId) => {
                    // Back to the thread, which loads back to the message and
                    // scrolls to it.
                    const conversationId = chatInfoRoute.id;
                    setChatInfoRoute(null);
                    setChatJump({ conversationId, messageId, nonce: Date.now() });
                  }}
                  onToast={showToast}
                />
              </View>
            ) : null}

            {newMessageRoute ? (
              <View style={StyleSheet.absoluteFill}>
                <NewMessageScreen
                  backendClient={backendClient ?? null}
                  hapticsEnabled={preferences.hapticsEnabled}
                  mode={newMessageRoute.mode}
                  addingToConversationId={newMessageRoute.conversationId}
                  onBack={() => setNewMessageRoute(null)}
                  onStartDirect={(userId) => void startConversationWith(userId)}
                  onCreateGroup={async (title, userIds) => {
                    if (!backendClient) {
                      return;
                    }
                    const group = await backendClient.createGroupConversation(title, userIds);
                    setNewMessageRoute(null);
                    openChat(group.id, { autoFocus: true });
                  }}
                  onAddToGroup={async (conversationId, userIds) => {
                    if (!backendClient) {
                      return;
                    }
                    // One at a time: the endpoint adds one person, and doing
                    // them in sequence means a refusal names who was refused.
                    for (const userId of userIds) {
                      await backendClient.addGroupMember(conversationId, userId);
                    }
                    setNewMessageRoute(null);
                    if (chatInfoRoute) {
                      setChatInfoRoute(await backendClient.getConversation(conversationId));
                    }
                  }}
                  onToast={showToast}
                />
              </View>
            ) : null}

            {contactDetailRoute ? (
              <View style={StyleSheet.absoluteFill}>
                <ContactDetailScreen
                  contact={contactDetailRoute}
                  clientConfig={clientConfig}
                  backendClient={backendClient ?? null}
                  onBack={() => setContactDetailRoute(null)}
                  onChanged={() => {
                    void (async () => {
                      if (!backendClient) {
                        return;
                      }
                      try {
                        const updated = await backendClient.getContacts();
                        setContacts(updated);
                        const fresh = updated.find(
                          (contact) => contact.id === contactDetailRoute.id,
                        );
                        // Only onto the card if it is still the one open: a
                        // save that lands after leaving it (see `leave` in
                        // ContactDetailScreen) must not open it again.
                        if (fresh) {
                          setContactDetailRoute((current) => (current && current.id === fresh.id ? fresh : current));
                        }
                      } catch {
                        // The card keeps what it has.
                      }
                    })();
                  }}
                  onDeleted={() => {
                    const contactID = contactDetailRoute.id;
                    setContactDetailRoute(null);
                    void (async () => {
                      if (!backendClient) {
                        return;
                      }
                      try {
                        await backendClient.deleteContact(contactID);
                        setContacts(await backendClient.getContacts());
                      } catch {
                        showToast(t("app.couldnTDeleteThatContact"), "error");
                      }
                    })();
                  }}
                  onSend={(contact) => {
                    setContactDetailRoute(null);
                    openSendDraft({
                      recipient: contact.address,
                      recipientLabel: contact.name,
                      recipientKind: "contact",
                    });
                  }}
                  onMessage={
                    chatEnabled
                      ? (contact) => {
                          if (!contact.userId) {
                            return;
                          }
                          setContactDetailRoute(null);
                          void startConversationWith(contact.userId);
                        }
                      : undefined
                  }
                  onToast={showToast}
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      <PaymentReceivedOverlay receipt={paymentReceipt} onDismiss={() => setPaymentReceipt(null)} />


      {/* Mounted for the life of the account and HIDDEN, not removed, under a
          chat or the send pane. Unmounting it reset everything it measures:
          on the way back the slots were measured again and the selection
          bubble popped in a frame late, and while it was gone it reported no
          top edge, so everything lifted above it (the Messages button, the
          toast) fell back to a guessed offset and jumped. */}
      {!merchantKiosk && !accountRoutingPending ? (
        <View
          pointerEvents={dockVisible ? "box-none" : "none"}
          style={[styles.bottomDockShell, !dockVisible ? styles.bottomDockHidden : undefined]}
          accessibilityElementsHidden={!dockVisible}
          importantForAccessibility={dockVisible ? "auto" : "no-hide-descendants"}
        >
          <BlurView
            pointerEvents="none"
            intensity={Platform.OS === "android" ? 24 : 42}
            tint={isDark ? "dark" : "light"}
            style={styles.bottomDockShellBackdrop}
          />
          <View pointerEvents="none" style={styles.bottomDockLiquidLayer} />
          <BottomDock tabs={dockTabs} activeKey={activeDockKey} onSelect={handleDockSelect} />
        </View>
      ) : null}
      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastCard,
            dockTop !== null
              ? { bottom: Dimensions.get("window").height - dockTop + spacing.sm }
              : undefined,
            toast.tone === "error"
              ? styles.toastCardError
              : toast.tone === "success"
                ? styles.toastCardSuccess
                : styles.toastCardInfo,
          ]}
        >
          <Text style={styles.toastText}>{toast.message}</Text>
        </View>
      ) : null}

      <Modal
        visible={merchantModeExitOpen}
        transparent
        presentationStyle="overFullScreen"
        animationType="none"
        onRequestClose={() => setMerchantModeExitOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMerchantModeExitOpen(false)} accessible={false}>
          <Pressable style={styles.moreMenuCard} onPress={() => {}} accessible={false}>
            <View style={styles.moreMenuHeader}>
              <View style={styles.moreMenuHeaderCopy}>
                <Text style={styles.moreMenuTitle}>{t("app.merchantMode")}</Text>
                <Text style={styles.moreMenuSubtitle}>
                  {t("app.deviceLockedTo", { location: merchantModeDevice?.locationName || t("app.thisLocation") })}
                </Text>
              </View>
              <Pressable style={styles.walletChooserClose} onPress={() => setMerchantModeExitOpen(false)}>
                <Ionicons name="close" size={20} color={palette.primaryStrong} />
              </Pressable>
            </View>

            {merchantAccount ? (
              // Merchant accounts have nowhere to exit to. The sheet still opens,
              // because staff press the lock expecting something, but the only
              // thing behind it is moving the device to another counter.
              //
              // The copy has to say that plainly. It previously read "This device
              // stays a till" above a Switch location button, which contradicts
              // itself, and for an owner with a single shop that was the entire
              // sheet — so the honest reading was that a till can never be moved.
              // Both halves are now conditional on there being somewhere to go.
              <View style={styles.merchantExitCard}>
                <Text style={styles.merchantExitTitle}>
                  {merchantModeLocations.length > 1 ? t("app.thisDeviceIsATill") : t("app.thisDeviceStaysATill")}
                </Text>
                <Text style={styles.merchantExitBody}>
                  {merchantModeLocations.length > 1
                    ? t("app.merchantAccountsDoNotHave")
                    : t("app.merchantAccountsDoNotHave2")}
                </Text>
                {merchantModeLocations.length > 1 ? (
                  <Pressable
                    style={styles.connectionStateButton}
                    onPress={() => {
                      setMerchantModeExitOpen(false);
                      setMerchantSwitchError(null);
                      setMerchantLocationChooserOpen(true);
                    }}
                  >
                    <Text style={styles.connectionStateButtonText}>{t("app.switchLocation")}</Text>
                  </Pressable>
                ) : null}
                {/* Settings are unreachable from a till, so this is the only way
                    to hand the device to another business or another owner.
                    Confirmed rather than PIN-gated: nothing leaks and no money
                    moves, and a PIN nobody can remember must not be able to
                    strand a tablet. */}
                <Pressable
                  onPress={() => {
                    Alert.alert(
                      t("app.signOutOfThisTill"),
                      t("app.thisDeviceWillStopTaking"),
                      [
                        { text: t("app.cancel"), style: "cancel" },
                        {
                          text: t("app.signOut"),
                          style: "destructive",
                          onPress: () => {
                            setMerchantModeExitOpen(false);
                            handleLogout();
                          },
                        },
                      ],
                    );
                  }}
                >
                  <Text style={styles.merchantExitSignOut}>{t("app.signOut")}</Text>
                </Pressable>
              </View>
            ) : (
              // The opt-in merchant mode a personal account can turn on, and so
              // must be able to turn off again.
              <View style={styles.merchantExitCard}>
                <Text style={styles.merchantExitTitle}>{t("app.exitMerchantMode")}</Text>
                <Text style={styles.merchantExitBody}>
                  {t("app.enterThe6DigitMerchant2")}
                </Text>
                <MerchantPinDisplay
                  value={merchantModeExitPin}
                  visible={merchantModeExitPinVisible}
                  onToggleVisible={() => setMerchantModeExitPinVisible((current) => !current)}
                />
                <MerchantPinKeypad
                  onDigit={(digit) => {
                    setMerchantModeExitPin((value) => `${value}${digit}`.replace(/\D/g, "").slice(0, 6));
                    setMerchantModeExitError(null);
                  }}
                  onBackspace={() => {
                    setMerchantModeExitPin((value) => value.slice(0, -1));
                    setMerchantModeExitError(null);
                  }}
                />
                {merchantModeExitError ? <Text style={styles.merchantExitError}>{merchantModeExitError}</Text> : null}
                <MerchantPinSlider
                  disabled={merchantModeBusy || !/^\d{6}$/.test(merchantModeExitPin)}
                  loading={merchantModeBusy}
                  label={t("app.slideToExit")}
                  onComplete={() => {
                    void handleDisableMerchantMode();
                  }}
                />
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Which counter this device is. Picking the one it is already on closes
          and costs nothing — that is the case the idle re-confirm hits, and it
          is a confirmation, not a change. Picking a different one redirects
          where the money lands, so it goes on to ask for the PIN. */}
      <Modal
        visible={merchantLocationChooserOpen}
        transparent
        presentationStyle="overFullScreen"
        animationType="none"
        onRequestClose={() => setMerchantLocationChooserOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMerchantLocationChooserOpen(false)} accessible={false}>
          <Pressable style={styles.walletChooserCard} onPress={() => {}} accessible={false}>
            <View style={styles.walletChooserHeader}>
              <View style={styles.walletChooserHeaderCopy}>
                <Text style={styles.walletChooserTitle}>{t("app.whichLocationQ")}</Text>
              </View>
              <Pressable style={styles.walletChooserClose} onPress={() => setMerchantLocationChooserOpen(false)}>
                <Ionicons name="close" size={20} color={palette.primaryStrong} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.walletChooserList} showsVerticalScrollIndicator={false}>
              {merchantModeLocations.map((location) => {
                const active = location.id === merchantModeDevice?.locationId;
                return (
                  <Pressable
                    key={`merchant-location-${location.id}`}
                    style={[styles.walletChooserOption, active ? styles.walletChooserOptionActive : undefined]}
                    disabled={merchantModeBusy}
                    onPress={() => {
                      if (active) {
                        setMerchantLocationChooserOpen(false);
                        return;
                      }
                      setMerchantSwitchPin("");
                      setMerchantSwitchError(null);
                      setMerchantSwitchLocationID(location.id);
                      setMerchantLocationChooserOpen(false);
                    }}
                  >
                    <View style={styles.walletChooserOptionHeader}>
                      <Text style={styles.walletChooserOptionTitle}>{location.name}</Text>
                      {active ? (
                        <View style={styles.walletChooserActiveBadge}>
                          <Ionicons name="checkmark" size={12} color={palette.white} />
                        </View>
                      ) : null}
                    </View>
                    {location.street ? (
                      <Text style={styles.walletChooserBalance}>{location.street}</Text>
                    ) : null}
                    <Text style={styles.walletChooserAddress}>{shortAddress(location.walletAddress)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* The PIN behind a counter change. Separate from the chooser so the list
          stays a list: whoever is switching picks the shop first and is then
          told what it costs. */}
      <Modal
        visible={merchantSwitchLocationID !== null}
        transparent
        presentationStyle="overFullScreen"
        animationType="none"
        onRequestClose={closeMerchantSwitchPrompt}
      >
        <Pressable style={styles.modalOverlay} onPress={closeMerchantSwitchPrompt} accessible={false}>
          <Pressable style={styles.moreMenuCard} onPress={() => {}} accessible={false}>
            <View style={styles.moreMenuHeader}>
              <View style={styles.moreMenuHeaderCopy}>
                <Text style={styles.moreMenuTitle}>{t("app.merchantPin")}</Text>
                <Text style={styles.moreMenuSubtitle}>
                  {t("app.movingDeviceTo", {
                    location:
                      merchantModeLocations.find((location) => location.id === merchantSwitchLocationID)?.name ||
                      t("app.anotherLocation"),
                  })}
                </Text>
              </View>
              <Pressable style={styles.walletChooserClose} onPress={closeMerchantSwitchPrompt}>
                <Ionicons name="close" size={20} color={palette.primaryStrong} />
              </Pressable>
            </View>

            <View style={styles.merchantExitCard}>
              <Text style={styles.merchantExitBody}>
                {t("app.paymentsTakenOnThisDevice")}
              </Text>
              <MerchantPinDisplay
                value={merchantSwitchPin}
                visible={merchantSwitchPinVisible}
                onToggleVisible={() => setMerchantSwitchPinVisible((current) => !current)}
              />
              <MerchantPinKeypad
                onDigit={(digit) => {
                  setMerchantSwitchPin((value) => `${value}${digit}`.replace(/\D/g, "").slice(0, 6));
                  setMerchantSwitchError(null);
                }}
                onBackspace={() => {
                  setMerchantSwitchPin((value) => value.slice(0, -1));
                  setMerchantSwitchError(null);
                }}
              />
              {merchantSwitchError ? <Text style={styles.merchantExitError}>{merchantSwitchError}</Text> : null}
              <MerchantPinSlider
                disabled={merchantModeBusy || !/^\d{6}$/.test(merchantSwitchPin)}
                loading={merchantModeBusy}
                label={t("app.slideToSwitch")}
                loadingLabel={t("app.switching")}
                onComplete={() => {
                  if (merchantSwitchLocationID === null) {
                    return;
                  }
                  void handleSwitchMerchantLocation(merchantSwitchLocationID, merchantSwitchPin);
                }}
              />
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* The server has just ended merchant mode for this device. Said plainly,
          because whoever is at the counter needs to know the till is no longer
          taking payments. */}
      <Modal
        visible={Boolean(merchantForcedExitNotice)}
        transparent
        presentationStyle="overFullScreen"
        animationType="fade"
        onRequestClose={() => setMerchantForcedExitNotice(null)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setMerchantForcedExitNotice(null)} accessible={false}>
          <Pressable style={styles.walletChooserCard} onPress={() => {}} accessible={false}>
            <View style={styles.walletChooserHeader}>
              <View style={styles.walletChooserHeaderCopy}>
                <Text style={styles.walletChooserTitle}>{t("app.merchantModeEnded")}</Text>
              </View>
            </View>
            <Text style={styles.walletChooserBalance}>{merchantForcedExitNotice}</Text>
            <Pressable
              style={styles.connectionStateButton}
              onPress={() => setMerchantForcedExitNotice(null)}
            >
              <Text style={styles.connectionStateButtonText}>{t("common.ok")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showWalletChooser && canChooseWallet}
        transparent
        presentationStyle="overFullScreen"
        animationType="none"
        onRequestClose={() => setShowWalletChooser(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowWalletChooser(false)} accessible={false}>
          <Pressable style={styles.walletChooserCard} onPress={() => {}} accessible={false}>
            <View style={styles.walletChooserHeader}>
              <View style={styles.walletChooserHeaderCopy}>
                <Text style={styles.walletChooserTitle}>{t("app.chooseWallet")}</Text>
              </View>
              <Pressable style={styles.walletChooserClose} onPress={() => setShowWalletChooser(false)}>
                <Ionicons name="close" size={20} color={palette.primaryStrong} />
              </Pressable>
            </View>

            <ScrollView contentContainerStyle={styles.walletChooserList} showsVerticalScrollIndicator={false}>
              {walletChooserCandidates.map((candidate) => {
                const active = candidate.key === selectedCandidateKey;
                return (
	                  <Pressable
	                    key={candidate.key}
	                    style={[styles.walletChooserOption, active ? styles.walletChooserOptionActive : undefined]}
	                    onPress={() => {
	                      if (!active) {
	                        setWalletTransactions([]);
	                        setActivityTransactions([]);
	                        setWalletTransactionsLoaded(false);
	                        setActivityTransactionsLoaded(false);
	                        setActivityPageCount(1);
	                        setActivityHasMore(true);
	                      }
	                      onSelectCandidate(candidate.key);
	                      setShowWalletChooser(false);
                    }}
	                  >
                    <View style={styles.walletChooserOptionHeader}>
                      <Text style={styles.walletChooserOptionTitle}>
                        {walletDisplayName(backendWallets, candidate.accountAddress, candidate.smartIndex)}
                      </Text>
                      {active ? (
                        <View style={styles.walletChooserActiveBadge}>
                          <Ionicons name="checkmark" size={12} color={palette.white} />
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.walletChooserBalance}>{candidate.tokenBalance} {clientConfig.tokenSymbol}</Text>
                    <Text style={styles.walletChooserAddress}>{shortAddress(candidate.accountAddress)}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={showParticipateMenu && participateTargets.length > 1}
        transparent
        presentationStyle="overFullScreen"
        animationType="none"
        onRequestClose={() => setShowParticipateMenu(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowParticipateMenu(false)} accessible={false}>
          <Pressable style={styles.moreMenuCard} onPress={() => {}} accessible={false}>
            <View style={styles.moreMenuHeader}>
              <View style={styles.moreMenuHeaderCopy}>
                <Text style={styles.moreMenuTitle}>{t("app.participate")}</Text>
                <Text style={styles.moreMenuSubtitle}>{t("app.chooseHowYouWantTo")}</Text>
              </View>
              <Pressable style={styles.walletChooserClose} onPress={() => setShowParticipateMenu(false)}>
                <Ionicons name="close" size={20} color={palette.primaryStrong} />
              </Pressable>
            </View>

            <View style={styles.moreMenuList}>
              {participateTargets.map((target) => {
                const entry = PARTICIPATE_ENTRIES()[target];
                const active = tab === target;
                return (
                  <Pressable
                    key={target}
                    style={[styles.moreMenuItem, active ? styles.moreMenuItemActive : undefined]}
                    onPress={() => {
                      setShowParticipateMenu(false);
                      setTab(target);
                    }}
                  >
                    <View style={styles.moreMenuCopy}>
                      <Text style={styles.moreMenuLabel}>{entry.label}</Text>
                      <Text style={styles.moreMenuBody}>{entry.body}</Text>
                    </View>
                    <View>
                      <Ionicons
                        name={active ? entry.activeIcon : entry.icon}
                        size={18}
                        color={active ? palette.primaryStrong : palette.textMuted}
                      />
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>


      <Modal visible={Boolean(redeemFlow)} transparent animationType="fade" onRequestClose={() => setRedeemFlow(null)}>
        <View style={styles.sendingOverlay}>
          <View style={styles.sendingCard}>
            {redeemFlow?.stage === "success" ? (
              <Ionicons name="checkmark-circle" size={42} color={palette.success} />
            ) : redeemFlow?.stage === "pending" ? (
              <Ionicons name="time-outline" size={42} color={palette.primaryStrong} />
            ) : redeemFlow?.stage === "error" ? (
              <Ionicons name="alert-circle" size={42} color={palette.danger} />
            ) : (
              <ThemedActivityIndicator size="large" color={palette.primaryStrong} />
            )}
            <Text style={styles.sendingTitle}>
              {redeemFlow?.stage === "awaiting_wallet"
                ? t("app.preparingYourWallet2")
                : redeemFlow?.stage === "redeeming"
                  ? t("app.redeemingYourPerk")
                  : redeemFlow?.stage === "pending"
                    ? t("app.stillConfirming")
                    : redeemFlow?.stage === "success"
                      ? t("app.perkRedeemed")
                      : t("app.redeemFailed")}
            </Text>
            <Text style={styles.sendingText}>
              {redeemFlow?.message ||
                (redeemFlow?.stage === "awaiting_wallet"
                  ? t("app.finishingWalletSetupBeforeThe")
                  : redeemFlow?.stage === "redeeming"
                    ? redeemWaitingText(
                        Math.max(0, (redeemClock - (redeemFlow.startedAt ?? redeemClock)) / 1000),
                        clientConfig.tokenSymbol,
                      )
                    : t("app.closeThisModalAndTry"))}
            </Text>
            {redeemFlow?.stage === "success" && redeemFlow.survey ? (
              <>
                <Text style={styles.sendingText}>
                  {redeemFlow.survey.bonusSfluv > 0
                    ? t("surveys.offerBonus", { amount: redeemFlow.survey.bonusSfluv })
                    : t("surveys.offer")}
                </Text>
                <Pressable
                  style={styles.dismissButton}
                  onPress={() => {
                    const survey = redeemFlow.survey ?? null;
                    setRedeemFlow(null);
                    setEventSurvey(survey);
                  }}
                >
                  <Text style={styles.dismissButtonText}>
                    {redeemFlow.survey.bonusSfluv > 0
                      ? t("surveys.takeSurveyBonus", { amount: redeemFlow.survey.bonusSfluv })
                      : t("surveys.takeSurvey")}
                  </Text>
                </Pressable>
              </>
            ) : null}
            {redeemFlow?.stage === "success" || redeemFlow?.stage === "pending" || redeemFlow?.stage === "error" ? (
              <Pressable style={styles.dismissButton} onPress={() => setRedeemFlow(null)}>
                <Text style={styles.dismissButtonText}>{t("app.close")}</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>

      <EventSurveyModal
        visible={Boolean(eventSurvey)}
        survey={eventSurvey}
        onSubmit={async (answers) => {
          if (!backendClient || !eventSurvey) {
            throw new Error(t("surveys.couldNotSend"));
          }
          const result = await backendClient.submitEventSurvey(eventSurvey.eventId, answers);
          void refreshWalletSurface();
          if (result.payoutState === "blocked" || result.payoutState === "escrowed") {
            void refreshW9Status();
          }
          return result;
        }}
        onClose={() => setEventSurvey(null)}
        onFinished={() => {
          // After a paid bonus: show the wallet it landed in.
          setEventSurvey(null);
          setTab("wallet");
          void refreshWalletSurface();
        }}
      />

      <Modal
        visible={showRecoveryFundsNotice}
        transparent
        animationType="fade"
        onRequestClose={onDismissRecoveryFundsNotice}
      >
        <View style={styles.sendingOverlay}>
          <View style={styles.sendingCard}>
            <Ionicons name="information-circle" size={42} color={palette.primaryStrong} />
            <Text style={styles.sendingTitle}>{t("app.fundsRecovery")}</Text>
            <Text style={styles.sendingText}>
              {t("app.fundsNotReturned", { tokenSymbol: clientConfig.tokenSymbol })}
            </Text>
            <Text style={styles.sendingText}>
              {t("app.useContactToRecover", { contact: ACCOUNT_RECOVERY_CONTACT })}
            </Text>
            <Pressable style={styles.dismissButton} onPress={onDismissRecoveryFundsNotice}>
              <Text style={styles.dismissButtonText}>{t("app.understood")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/*
        Queued behind the redemption result rather than stacked on it: at the
        crossing both fire at once, and two overlaid modals read as a glitch.
        Closing the redemption result reveals this one immediately.
      */}
      <W9TierModal
        visible={Boolean(visibleW9Tier) && !redeemFlow && !merchantKiosk}
        tier={visibleW9Tier}
        earnedSfluv={w9Status?.earnedSfluv ?? "0"}
        thresholdSfluv={w9Status?.thresholdSfluv ?? "0"}
        earnedBase={w9Status?.earnedBase ?? "0"}
        thresholdBase={w9Status?.thresholdBase ?? "0"}
        tokenSymbol={clientConfig.tokenSymbol}
        adminRequested={w9Status?.adminRequested ?? false}
        taxYear={w9Status?.taxYear}
        correctionNeeded={w9Status?.correctionNeeded ?? false}
        supportNeeded={w9Status?.supportNeeded ?? false}
        busy={w9Busy}
        onStartForm={() => {
          void handleStartW9();
        }}
        onDismiss={() => acknowledgeW9Tier(visibleW9Tier)}
        onClosed={() => {
          console.error("[w9] tier modal reported dismissed");
          void presentW9Form();
        }}
      />

      {/* Shown after the form clears, and only then. Kept separate from the
          tier modal rather than added as a fifth presentation: that one is a
          ladder of warnings sharing a meter, and this is the one screen in the
          whole flow that is not asking for anything. */}
      <W9CompleteModal
        visible={w9Released !== null && !redeemFlow && !merchantKiosk}
        releasedSfluv={w9Released ?? ""}
        tokenSymbol={clientConfig.tokenSymbol}
        onDismiss={() => setW9Released(null)}
      />

      <EmailLinkModal
        card={emailLinkFlow?.card ?? null}
        onClose={() => setEmailLinkFlow(null)}
        onRetry={retryEmailLinkFlow}
        onOpenWeb={openEmailLinkWebPage}
      />
    </RootContainer>
  );
}

function PrivyWalletApp({
  clientConfig,
  preferences,
  preferencesLoaded,
  onUpdatePreferences,
  bootedFromCache,
  onSignedInChange,
}: {
  clientConfig: AppClientConfig;
  preferences: AppPreferences;
  preferencesLoaded: boolean;
  onUpdatePreferences: (next: AppPreferences) => void;
  /** True when this launch started from cached startup state. */
  bootedFromCache: boolean;
  /** Reports sign-in state up, so the next cold start shows the right skeleton. */
  onSignedInChange: (signedIn: boolean) => void;
}) {
  const { palette, shadows, isDark } = useAppTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(palette, shadows, isDark), [palette, shadows, isDark]);
  const { user, isReady, logout, getAccessToken } = usePrivy();
  // Ties Sentry events to the signed-in Privy DID, and unties them when Privy
  // clears the user: logout, session expiry and account deletion alike.
  useEffect(() => {
    syncSentryUser(user?.id);
  }, [user?.id]);
  // Scopes the chat cache to whoever is signed in. During render rather than
  // in an effect, because the shell below reads the cache in its own first
  // render, and children render before a parent's effects run — so an effect
  // here would leave the first read unscoped and the inbox would spin anyway.
  // Idempotent, and cheap: a comparison when nothing changed.
  setChatCacheUser(user?.id ?? null);
  setProfileCacheUser(user?.id ?? null);
  setPendingReadsUser(user?.id ?? null);
  // Whenever the signed-in person changes — signing out by any route, or a
  // different account signing in — everything cached for the last one goes.
  // handleLogout clears too, but it is not the only way out: the policy and
  // deleted-account returns, and a session simply ending, all bypass it.
  const cachedForUser = useRef<string | null>(null);
  useEffect(() => {
    const next = user?.id ?? null;
    const previous = cachedForUser.current;
    cachedForUser.current = next;
    if (previous && previous !== next) {
      void clearChatCache(previous);
      void clearProfileCache();
      void clearLinkPreviews();
      void clearPendingReads();
      void Notifications.setBadgeCountAsync(0).catch(() => {});
      clearAttachmentCache();
      void AsyncStorage.getAllKeys()
        .then((keys) => AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(TRANSACTION_CACHE_STORAGE_KEY_PREFIX))))
        .catch(() => {});
      // The clears reset the caches' owner; whoever is signed in now gets it back.
      setChatCacheUser(next);
      setProfileCacheUser(next);
      setPendingReadsUser(next);
    }
  }, [user?.id]);
  const { login, state: oauthState } = useLoginWithOAuth();
  const { link, state: linkOauthState } = useLinkWithOAuth();
  const { unlinkOAuth } = useUnlinkOAuth();
  const { sendCode, loginWithCode } = useLoginWithEmail();
  const { wallets, create } = useEmbeddedEthereumWallet();
  const emailCodeInputRef = useRef<TextInput | null>(null);

  const [runtime, setRuntime] = useState<RuntimeState>(blankRuntime(true));

  // Tell the cache whether somebody is signed in, so the next cold start shows
  // the signed-in skeleton or the sign-in one rather than guessing. Only once
  // Privy is ready: before that `user` is null because nothing has been read
  // yet, not because nobody is signed in, and recording that would make every
  // launch after a backgrounded session show the wrong skeleton.
  const signedIn = isReady ? Boolean(user?.id) : null;
  useEffect(() => {
    if (signedIn === null) {
      return;
    }
    onSignedInChange(signedIn);
  }, [onSignedInChange, signedIn]);
  const [preferredCandidateKey, setPreferredCandidateKey] = useState<string | undefined>(undefined);
  const [pendingLinkIntent, setPendingLinkIntent] = useState<PendingLinkIntent | null>(null);
  const [backendBootstrapReady, setBackendBootstrapReady] = useState(false);
  const [bootstrapRetryVersion, setBootstrapRetryVersion] = useState(0);
  const [walletPreferencesReady, setWalletPreferencesReady] = useState(false);
  const [walletPreferences, setWalletPreferences] = useState<StoredWalletPreferences>({
    defaultWalletAddress: undefined,
    hiddenWalletAddresses: [],
  });
  // Read by syncWalletPreferences to skip a write that would change nothing.
  const walletPreferencesRef = useRef(walletPreferences);
  walletPreferencesRef.current = walletPreferences;
  // The bootstrap is keyed on who is signed in, not on Privy's user OBJECT,
  // which can be replaced when Privy refreshes its own state.
  const privyUserId = user?.id ?? null;
  const [loginMode, setLoginMode] = useState<"choice" | "email">("choice");
  const [emailAddress, setEmailAddress] = useState("");
  const [emailCode, setEmailCode] = useState("");
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailLoading, setEmailLoading] = useState(false);
  const [deletedAccountStatus, setDeletedAccountStatus] =
    useState<AppAccountDeletionStatusResponse | null>(null);
  const [deletedAccountAction, setDeletedAccountAction] = useState<
    "idle" | "reactivating" | "returning"
  >("idle");
  const [deletedAccountError, setDeletedAccountError] = useState<string | null>(
    null,
  );
  const [showRecoveryFundsNotice, setShowRecoveryFundsNotice] = useState(false);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);
  const [policyStatus, setPolicyStatus] = useState<AppUserPolicyStatus | null>(null);
  const [policyAction, setPolicyAction] = useState<
    "idle" | "submitting" | "returning"
  >("idle");
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [appleUserInfoHint, setAppleUserInfoHint] = useState<AppleOAuthUserInfoHint | null>(
    null,
  );
  const [pendingAppleTokens, setPendingAppleTokens] = useState<{
    accessToken: string;
    refreshToken?: string;
    accessTokenExpiresInSeconds?: number;
    refreshTokenExpiresInSeconds?: number;
    scopes?: string[];
    providerSubject?: string;
    providerEmail?: string;
    isPrivateRelay?: boolean;
  } | null>(null);
  const [appleLinkMessage, setAppleLinkMessage] = useState<string | null>(null);
  const [appleUnlinkBusy, setAppleUnlinkBusy] = useState(false);
  const [googleMessage, setGoogleMessage] = useState<string | null>(null);
  const [googleUnlinkBusy, setGoogleUnlinkBusy] = useState(false);
  const creatingWalletRef = useRef(false);
  const bootstrappedIdentityRef = useRef<string | null>(null);
  const manualWalletSelectionRef = useRef(false);
  const nextPendingLinkIDRef = useRef(0);
  const recentIncomingLinkRef = useRef<{ signature: string; timestamp: number } | null>(null);
  const embeddedWallet = wallets[0];

  const getAccessTokenRef = useRef(getAccessToken);
  useEffect(() => {
    getAccessTokenRef.current = getAccessToken;
  }, [getAccessToken]);
  const backendClient = useMemo(
    () => new AppBackendClient(async () => (await getAccessTokenRef.current()) ?? null, clientConfig),
    [clientConfig],
  );
  const linkedAppleAccount = useMemo(() => getLinkedAppleAccount(user), [user]);

  // ── A signed-out device says so ───────────────────────────────────────────
  //
  // Some people were getting notifications for accounts they had signed out
  // of. Sign-out unregisters the device through the ordinary authenticated
  // sync, but not every way out goes through it — a session that simply
  // ended, the terms and deleted-account screens returning to login, an
  // unregister lost to a bad connection — and each left that account's pushes
  // arriving here. So whenever this app is ready with nobody signed in, it
  // reports the device as signed out, once per signed-out spell. Nobody is
  // signed out by this; it only stops pushes for accounts not signed in here.
  const reportedSignedOutRef = useRef(false);
  useEffect(() => {
    if (!isReady || user?.id) {
      reportedSignedOutRef.current = false;
      return;
    }
    if (reportedSignedOutRef.current) {
      return;
    }
    reportedSignedOutRef.current = true;
    void (async () => {
      try {
        // Read without asking: a signed-out person is never prompted for
        // notification permission by this.
        const registration = await readCurrentPushRegistration();
        if (!registration.token) {
          return;
        }
        await backendClient.reportPushSignedOut(registration.token, await getOrCreateAppInstallationID());
      } catch {
        // Best effort, retried on the next signed-out launch.
      }
    })();
  }, [backendClient, isReady, user?.id]);
  const linkedGoogleAccount = useMemo(() => getLinkedGoogleAccount(user), [user]);
  const linkedEmailAccount = useMemo(() => getLinkedEmailAccount(user), [user]);
  const appleLinked = Boolean(linkedAppleAccount?.subject || linkedAppleAccount?.email);
  const googleLinked = Boolean(linkedGoogleAccount?.subject || linkedGoogleAccount?.email);
  const emailLinked = Boolean(linkedEmailAccount?.address);
  const signInMethodCount = Number(appleLinked) + Number(googleLinked) + Number(emailLinked);
  const canDisconnectApple = appleLinked && signInMethodCount > 1;
  const canDisconnectGoogle = googleLinked && signInMethodCount > 1;
  const appleDisconnectDisabledReason =
    appleLinked && !canDisconnectApple ? t("app.addEmailOrGoogleBefore") : null;
  const googleDisconnectDisabledReason =
    googleLinked && !canDisconnectGoogle ? t("app.addEmailOrAppleBefore") : null;
  const appleActionBusy = linkOauthState.status === "loading" || appleUnlinkBusy;
  const googleActionBusy = linkOauthState.status === "loading" || googleUnlinkBusy;
  const googleLinkedEmail = linkedGoogleAccount?.email?.trim() || undefined;
  const consumePendingLink = React.useCallback(() => {
    setPendingLinkIntent(null);
  }, []);

  useOAuthTokens({
    onOAuthTokenGrant: (tokens) => {
      if (tokens.provider !== "apple") {
        return;
      }
      setPendingAppleTokens((current) => ({
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        accessTokenExpiresInSeconds: tokens.access_token_expires_in_seconds,
        refreshTokenExpiresInSeconds: tokens.refresh_token_expires_in_seconds,
        scopes: tokens.scopes,
        providerSubject: linkedAppleAccount?.subject,
        providerEmail: linkedAppleAccount?.email ?? appleUserInfoHint?.email ?? undefined,
        isPrivateRelay:
          Boolean(linkedAppleAccount?.email?.toLowerCase().endsWith("@privaterelay.appleid.com")) ||
          Boolean(appleUserInfoHint?.email?.toLowerCase().endsWith("@privaterelay.appleid.com")) ||
          current?.isPrivateRelay === true,
      }));
    },
  });

  const presentLoginError = (error: unknown, failure?: { step: string; startedAt: number }) => {
    const message = describeLoginIssue(error);
    const offline = isConnectivityError(error);
    // An expired session (401) is handled by signing in again, as elsewhere.
    if (failure && !(error instanceof AppBackendAuthError)) {
      reportSignInFailure(error, { step: failure.step, offline, elapsedMs: Date.now() - failure.startedAt });
    }
    setRuntime({
      loading: false,
      service: null,
      discovery: null,
      error: message,
      offline,
      loadingMessage: null,
    });
  };

  const retryRuntimeConnection = React.useCallback(() => {
    bootstrappedIdentityRef.current = null;
    setBackendBootstrapReady(false);
    setRuntime((state) => ({
      ...state,
      loading: true,
      error: null,
      loadingMessage: t("app.checkingYourConnection"),
    }));
    setBootstrapRetryVersion((current) => current + 1);
  }, []);

  const showDeletedAccountGate = (
    nextDeletedAccountStatus: AppAccountDeletionStatusResponse,
  ) => {
    setDeletedAccountStatus(nextDeletedAccountStatus);
    setDeletedAccountAction("idle");
    setDeletedAccountError(null);
    setBackendBootstrapReady(false);
    setRuntime(blankRuntime(false));
  };

  const showPolicyGate = (nextPolicyStatus: AppUserPolicyStatus) => {
    setPolicyStatus(nextPolicyStatus);
    setPolicyAction("idle");
    setPolicyError(null);
    setBackendBootstrapReady(false);
    setRuntime(blankRuntime(false));
  };

  const syncWalletPreferences = (nextUser: AppUser, nextWallets: AppWallet[]) => {
    const storageUserID = nextUser.id || user?.id;
    if (!storageUserID) {
      return;
    }
    const nextPreferences = deriveStoredWalletPreferences(nextUser, nextWallets);
    // ── Kept when unchanged, and this is what stops the bootstrap re-running ──
    //
    // The wallet bootstrap effect depends on `hiddenWalletAddresses`, an array,
    // so it re-runs whenever that array's IDENTITY changes. This used to set a
    // fresh object every call — and it is called by the bootstrap itself, by
    // every profile load, every foreground and every send. Each one re-ran
    // everything above the bootstrap's identity guard: the runtime flipped to
    // loading, ensureUser and the Privy provider were fetched again, smart
    // wallet discovery ran again, and a new runtime object re-fired every
    // effect keyed on it. On every cold start that happened at least twice.
    // Same values, same object: nothing re-runs.
    const unchanged = (current: StoredWalletPreferences) =>
      current.defaultWalletAddress === nextPreferences.defaultWalletAddress &&
      current.hiddenWalletAddresses.length === nextPreferences.hiddenWalletAddresses.length &&
      current.hiddenWalletAddresses.every((address, index) => address === nextPreferences.hiddenWalletAddresses[index]);
    if (unchanged(walletPreferencesRef.current)) {
      return;
    }
    setWalletPreferences((current) => (unchanged(current) ? current : nextPreferences));
    AsyncStorage.setItem(walletPreferencesStorageKey(storageUserID), JSON.stringify(nextPreferences)).catch((error) => {
      console.warn("Unable to persist wallet preferences", error);
    });
  };

  // Read through a ref: the link listener below is registered once, and the
  // config can be refreshed after that.
  const clientConfigRef = useRef(clientConfig);
  clientConfigRef.current = clientConfig;
  /** A web page waiting to be shown, until the first screen is up. */
  const [pendingWebURL, setPendingWebURL] = useState<string | null>(null);

  /**
   * Takes a link the OS (or a button in the app) handed over, and reports
   * whether it was one of ours.
   *
   * Every link on the app's own domain is ours: the association files claim
   * the whole domain, so a page the app has nothing for still lands here, and
   * is sent on to the browser rather than dropped.
   */
  const handleIncomingLink = useCallback((rawURL: string | null): boolean => {
    if (!rawURL) {
      return false;
    }
    // The share extension opens the app with "sfluv://dataUrl=…" to hand over
    // what was shared. That is expo-share-intent's to read, not a link to
    // route; parsed as one it would at best do nothing and at worst match a
    // path by accident.
    if (/^[a-z][a-z0-9+.-]*:\/\/dataUrl=/i.test(rawURL)) {
      return false;
    }
    const parsedLink = parseSfluvAppLink(rawURL, clientConfigRef.current);
    if (!parsedLink) {
      return false;
    }
    handledLaunchURLs.add(rawURL);
    const signature = linkSignature(parsedLink);
    const lastHandledLink = recentIncomingLinkRef.current;
    const now = Date.now();
    if (lastHandledLink && lastHandledLink.signature === signature && now - lastHandledLink.timestamp < LINK_DEDUPE_WINDOW_MS) {
      return true;
    }
    recentIncomingLinkRef.current = {
      signature,
      timestamp: now,
    };
    if (parsedLink.type === "home") {
      return true;
    }
    // Needs no account, so it is not held for sign-in.
    if (parsedLink.type === "web") {
      setPendingWebURL(parsedLink.href);
      return true;
    }
    nextPendingLinkIDRef.current += 1;
    setPendingLinkIntent({
      id: nextPendingLinkIDRef.current,
      link: parsedLink,
    });
    return true;
  }, []);

  /** For the app's own buttons: true when the link was on our domain and routed here. */
  const openAppLink = useCallback(
    (url: string): boolean => isAppDomainURL(url, clientConfigRef.current) && handleIncomingLink(url),
    [handleIncomingLink],
  );

  useEffect(() => {
    let cancelled = false;

    Linking.getInitialURL()
      // expo-linking's own record of the launch URL, which it takes from the
      // universal-link callback itself, in case the first comes back empty.
      .then((url) => url ?? Linking.getLinkingURL())
      .then((url) => {
        // A remount reads the same launch URL again; it was dealt with then.
        if (!cancelled && url && !handledLaunchURLs.has(url)) {
          handleIncomingLink(url);
        }
      })
      .catch((error) => {
        console.warn("Unable to read initial URL", error);
      });

    const subscription = Linking.addEventListener("url", ({ url }) => {
      handleIncomingLink(url);
    });

    return () => {
      cancelled = true;
      subscription.remove();
    };
  }, [handleIncomingLink]);

  // Shown once the first screen is up, so the browser is not presented over a
  // launch still in progress.
  useEffect(() => {
    if (!pendingWebURL || !isReady) {
      return;
    }
    const url = pendingWebURL;
    setPendingWebURL(null);
    void openWebPage(url).then((opened) => {
      if (!opened) {
        Alert.alert(t("emailLinks.couldNotOpenTitle"), t("emailLinks.couldNotOpenBody", { url }));
      }
    });
  }, [isReady, pendingWebURL, t]);

  /**
   * What the sign-in screen says about a link waiting on it.
   *
   * An invitation needs an account, so it is held until sign-in and then
   * accepted; the screen says so, and which address to use. A verification
   * link needs none, so it is finished here and the result shown here.
   */
  const [signedOutLinkNotice, setSignedOutLinkNotice] = useState<string | null>(null);
  useEffect(() => {
    if (!isReady || user || pendingLinkIntent?.link.type !== "verifyemail") {
      return;
    }
    const { token } = pendingLinkIntent.link;
    setPendingLinkIntent(null);
    setSignedOutLinkNotice(t("emailLinks.verifyingNotice"));
    void backendClient
      .verifyEmailToken(token)
      .then((outcome) => setSignedOutLinkNotice(verifyOutcomeCard(outcome).body))
      .catch(() => setSignedOutLinkNotice(verifyOutcomeCard({ status: "failed" }).body));
  }, [backendClient, isReady, pendingLinkIntent, t, user]);
  useEffect(() => {
    if (user) {
      setSignedOutLinkNotice(null);
    }
  }, [user]);
  const pendingJoinNotice =
    pendingLinkIntent?.link.type === "orgjoin" ? t("emailLinks.signInToJoin") : null;

  useEffect(() => {
    if (!isReady) {
      return;
    }
    if (!user) {
      setRuntime(blankRuntime(false));
      setPreferredCandidateKey(undefined);
      setBackendBootstrapReady(false);
      setWalletPreferencesReady(false);
      setWalletPreferences({
        defaultWalletAddress: undefined,
        hiddenWalletAddresses: [],
      });
      setLoginMode("choice");
      setEmailAddress("");
      setEmailCode("");
      setEmailCodeSent(false);
      setEmailLoading(false);
      setDeletedAccountStatus(null);
      setDeletedAccountAction("idle");
      setDeletedAccountError(null);
      setPolicyStatus(null);
      setPolicyAction("idle");
      setPolicyError(null);
      setAppleUserInfoHint(null);
      setPendingAppleTokens(null);
      setAppleLinkMessage(null);
      manualWalletSelectionRef.current = false;
      bootstrappedIdentityRef.current = null;
      return;
    }
    if (deletedAccountStatus) {
      return;
    }
    if (policyStatus) {
      return;
    }
    if (wallets.length > 0 || creatingWalletRef.current) {
      return;
    }

    let cancelled = false;
    creatingWalletRef.current = true;
    const createEmbeddedWallet = async () => {
      // Resolve the account-deletion gate from a status, preferring the one the
      // combined /users/bootstrap fetch already returned (zero extra round
      // trips); falls back to the standalone endpoint on older backends.
      const resolveDeleteGate = async (): Promise<boolean> => {
        try {
          let status = backendClient.lastBootstrapDeleteStatus;
          if (status === undefined) {
            status = await withTimeout(
              backendClient.getDeleteAccountStatus(),
              BACKEND_BOOTSTRAP_TIMEOUT_MS,
              t("app.checkYourAccountStatus"),
            );
          }
          if (cancelled) {
            return true;
          }
          if (status && status.status !== "active") {
            showDeletedAccountGate(status);
            return true;
          }
        } catch (statusError) {
          if (cancelled) {
            return true;
          }
          console.warn("Unable to load deleted-account status", statusError);
        }
        return false;
      };

      const failure = { step: "new account: profile", startedAt: Date.now() };
      try {
        // ensureUser's combined fetch also brings back the delete status, so
        // profile load and account-status check now share one round trip.
        await withTimeout(
          backendClient.ensureUser(),
          BACKEND_BOOTSTRAP_TIMEOUT_MS,
          t("app.prepareYourSfluvProfile"),
        );
        if (cancelled) {
          return;
        }
        if (await resolveDeleteGate()) {
          return;
        }
        if (cancelled || wallets.length > 0) {
          return;
        }
        failure.step = "new account: create Privy wallet";
        await withTimeout(
          create({ createAdditional: false }),
          WALLET_CREATE_TIMEOUT_MS,
          t("app.createYourPrivyWallet"),
        );
      } catch (error) {
        if (cancelled) {
          return;
        }
        // A deleted account outranks the policy gate, matching the previous
        // status-first ordering.
        const bootstrapStatus = backendClient.lastBootstrapDeleteStatus;
        if (bootstrapStatus && bootstrapStatus.status !== "active") {
          showDeletedAccountGate(bootstrapStatus);
          return;
        }
        if (error instanceof AppBackendPolicyRequiredError && error.policyStatus) {
          showPolicyGate(error.policyStatus);
          return;
        }
        presentLoginError(error, failure);
      } finally {
        creatingWalletRef.current = false;
      }
    };

    void createEmbeddedWallet();
    return () => {
      cancelled = true;
    };
  }, [backendClient, create, deletedAccountStatus, isReady, policyStatus, user, wallets.length]);

  useEffect(() => {
    if (!isReady || !user?.id) {
      return;
    }

    let cancelled = false;
    setWalletPreferencesReady(false);
    AsyncStorage.getItem(walletPreferencesStorageKey(user.id))
      .then((raw) => {
        if (cancelled) {
          return;
        }
        if (!raw) {
          setWalletPreferences({
            defaultWalletAddress: undefined,
            hiddenWalletAddresses: [],
          });
          return;
        }
        try {
          const parsed = JSON.parse(raw) as Partial<StoredWalletPreferences>;
          setWalletPreferences({
            defaultWalletAddress: normalizeWalletAddress(parsed.defaultWalletAddress),
            hiddenWalletAddresses: normalizeHiddenWalletAddresses(Array.isArray(parsed.hiddenWalletAddresses) ? parsed.hiddenWalletAddresses : []),
          });
        } catch (error) {
          console.warn("Unable to parse cached wallet preferences", error);
          setWalletPreferences({
            defaultWalletAddress: undefined,
            hiddenWalletAddresses: [],
          });
        }
      })
      .catch((error) => {
        console.warn("Unable to load cached wallet preferences", error);
        if (!cancelled) {
          setWalletPreferences({
            defaultWalletAddress: undefined,
            hiddenWalletAddresses: [],
          });
        }
      })
      .finally(() => {
        if (!cancelled) {
          setWalletPreferencesReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isReady, user?.id]);

  useEffect(() => {
    let cancelled = false;

    if (!user || deletedAccountStatus || policyStatus) {
      setShowRecoveryFundsNotice(false);
      return () => {
        cancelled = true;
      };
    }

    AsyncStorage.getItem(REACTIVATED_ACCOUNT_RECOVERY_NOTICE_STORAGE_KEY)
      .then((value) => {
        if (!cancelled) {
          setShowRecoveryFundsNotice(value === "pending");
        }
      })
      .catch((error) => {
        console.warn("Unable to load the account recovery notice state", error);
      });

    return () => {
      cancelled = true;
    };
  }, [deletedAccountStatus, policyStatus, user]);

  const dismissRecoveryFundsNotice = () => {
    setShowRecoveryFundsNotice(false);
    AsyncStorage.removeItem(REACTIVATED_ACCOUNT_RECOVERY_NOTICE_STORAGE_KEY).catch((error) => {
      console.warn("Unable to clear the account recovery notice state", error);
    });
  };

  useEffect(() => {
    if (!user?.id || !pendingAppleTokens) {
      return;
    }

    let cancelled = false;
    const persistAppleTokens = async () => {
      try {
        await backendClient.storeAppleOAuthCredential({
          accessToken: pendingAppleTokens.accessToken,
          refreshToken: pendingAppleTokens.refreshToken,
          accessTokenExpiresInSeconds: pendingAppleTokens.accessTokenExpiresInSeconds,
          refreshTokenExpiresInSeconds: pendingAppleTokens.refreshTokenExpiresInSeconds,
          scopes: pendingAppleTokens.scopes,
          providerSubject: pendingAppleTokens.providerSubject || linkedAppleAccount?.subject,
          providerEmail:
            pendingAppleTokens.providerEmail || linkedAppleAccount?.email || appleUserInfoHint?.email || undefined,
          isPrivateRelay:
            pendingAppleTokens.isPrivateRelay ||
            Boolean(
              (pendingAppleTokens.providerEmail || linkedAppleAccount?.email || appleUserInfoHint?.email || "")
                .toLowerCase()
                .endsWith("@privaterelay.appleid.com"),
            ),
        });
        if (!cancelled) {
          setPendingAppleTokens(null);
        }
      } catch (error) {
        console.warn("Unable to persist Apple OAuth credentials", error);
      }
    };

    void persistAppleTokens();
    return () => {
      cancelled = true;
    };
  }, [appleUserInfoHint?.email, backendClient, linkedAppleAccount?.email, linkedAppleAccount?.subject, pendingAppleTokens, user?.id]);

  useEffect(() => {
    if (
      !isReady ||
      !privyUserId ||
      !embeddedWallet ||
      !walletPreferencesReady ||
      deletedAccountStatus ||
      policyStatus
    ) {
      return;
    }

    let cancelled = false;
    const bootstrap = async () => {
      const failure = { step: "profile and Privy wallet", startedAt: Date.now() };
      setRuntime((state) => ({
        ...state,
        loading: true,
        error: null,
        loadingMessage: t("app.loadingYourSfluvProfile"),
      }));
      try {
        // The profile fetch (backend) and the Privy embedded provider (local
        // SDK) are independent — run them in parallel to shorten the loading
        // state.
        const [profile, embeddedProvider] = await Promise.all([
          withTimeout(
            backendClient.ensureUser(),
            BACKEND_BOOTSTRAP_TIMEOUT_MS,
            t("app.loadYourSfluvProfile"),
          ),
          embeddedWallet.getProvider(),
        ]);
        if (cancelled) {
          return;
        }
        setRuntime((state) => ({
          ...state,
          loading: true,
          error: null,
          loadingMessage: t("app.openingYourPrivyWallet"),
        }));
        const web3Provider = new ethers.providers.Web3Provider(embeddedProvider as any);
        const signer = web3Provider.getSigner(embeddedWallet.address);
        const accessTokenProvider = async () => (await getAccessToken()) ?? null;
        setRuntime((state) => ({
          ...state,
          loading: true,
          error: null,
          loadingMessage: t("app.findingYourSmartWallet"),
        }));
        failure.step = "find smart wallet";
        let { service, discovery } = await withTimeout(
          createSmartWalletServiceFromSigner(
            signer,
            clientConfig,
            preferredCandidateKey,
            accessTokenProvider,
          ),
          WALLET_DISCOVERY_TIMEOUT_MS,
          t("app.discoverYourSmartWallet"),
        );
        const initialPreferredCandidateKey = resolveCandidateKeyWithPreferences({
          candidates: discovery.candidates,
          requestedCandidateKey: preferredCandidateKey,
          discoverySelectedCandidateKey: discovery.selectedCandidateKey,
          defaultWalletAddress: walletPreferences.defaultWalletAddress,
          hiddenWalletAddresses: walletPreferences.hiddenWalletAddresses,
        });
        if (initialPreferredCandidateKey && initialPreferredCandidateKey !== discovery.selectedCandidateKey) {
          failure.step = "load selected smart wallet";
          ({ service, discovery } = await withTimeout(
            createSmartWalletServiceFromSigner(
              signer,
              clientConfig,
              initialPreferredCandidateKey,
              accessTokenProvider,
            ),
            WALLET_DISCOVERY_TIMEOUT_MS,
            t("app.loadYourSelectedSmartWallet"),
          ));
        }
        const bootstrapKey = `${privyUserId}:${discovery.ownerAddress.toLowerCase()}`;

        if (bootstrappedIdentityRef.current !== bootstrapKey) {
          if (!cancelled) {
            setBackendBootstrapReady(false);
            setRuntime((state) => ({
              ...state,
              loading: true,
              error: null,
              loadingMessage: t("app.syncingYourWalletProfile"),
            }));
          }
          failure.step = "sync wallet profile";
          const { latestWallets, deployedPrimarySmartWallet } = await withTimeout(
            ensureManagedEmbeddedWallets({
              backendClient,
              ownerAddress: discovery.ownerAddress,
              candidates: discovery.candidates,
              isNewAccount: profile.wallets.length === 0,
            }),
            BACKEND_BOOTSTRAP_TIMEOUT_MS,
            t("app.syncYourWalletProfile"),
          );
          const updatedPrimaryWalletAddress =
            (await ensureDefaultPrimaryWalletAssignment(
              backendClient,
              profile.user,
              latestWallets,
              discovery.ownerAddress,
            )) || profile.user.primaryWalletAddress;
          const syncedUser = {
            ...profile.user,
            primaryWalletAddress: updatedPrimaryWalletAddress || profile.user.primaryWalletAddress,
          };
          const syncedWalletPreferences = deriveStoredWalletPreferences(syncedUser, latestWallets);
          syncWalletPreferences(syncedUser, latestWallets);
          const syncedPreferredCandidateKey = resolveCandidateKeyWithPreferences({
            candidates: discovery.candidates,
            requestedCandidateKey: preferredCandidateKey,
            discoverySelectedCandidateKey: discovery.selectedCandidateKey,
            defaultWalletAddress: syncedWalletPreferences.defaultWalletAddress,
            hiddenWalletAddresses: syncedWalletPreferences.hiddenWalletAddresses,
          });
          if (deployedPrimarySmartWallet) {
            clearCachedRouteDiscovery(discovery.ownerAddress, clientConfig);
          }
          if (deployedPrimarySmartWallet || (syncedPreferredCandidateKey && syncedPreferredCandidateKey !== discovery.selectedCandidateKey)) {
            failure.step = "refresh smart wallet";
            ({ service, discovery } = await withTimeout(
              createSmartWalletServiceFromSigner(
                signer,
                clientConfig,
                syncedPreferredCandidateKey,
                accessTokenProvider,
                deployedPrimarySmartWallet ? { forceRefresh: true } : undefined,
              ),
              WALLET_DISCOVERY_TIMEOUT_MS,
              t("app.refreshYourSmartWallet"),
            ));
          }
          bootstrappedIdentityRef.current = bootstrapKey;
        }
        if (cancelled) {
          return;
        }
        setRuntime({
          loading: false,
          service,
          discovery,
          error: null,
          loadingMessage: null,
        });
        setBackendBootstrapReady(true);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setBackendBootstrapReady(false);
        if (error instanceof AppBackendPolicyRequiredError && error.policyStatus) {
          showPolicyGate(error.policyStatus);
          return;
        }
        if (error instanceof AppBackendAuthError) {
          try {
            const status = await backendClient.getDeleteAccountStatus();
            if (status && status.status !== "active") {
              showDeletedAccountGate(status);
              return;
            }
          } catch (statusError) {
            console.warn("Unable to load deleted-account status", statusError);
          }
        }
        presentLoginError(error, failure);
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [
    backendClient,
    bootstrapRetryVersion,
    deletedAccountStatus,
    embeddedWallet,
    getAccessToken,
    isReady,
    policyStatus,
    preferredCandidateKey,
    privyUserId,
    walletPreferences.defaultWalletAddress,
    walletPreferences.hiddenWalletAddresses,
    walletPreferencesReady,
  ]);

  useEffect(() => {
    if (!runtime.discovery || manualWalletSelectionRef.current) {
      return;
    }
    const nextPreferredCandidateKey = resolveCandidateKeyWithPreferences({
      candidates: runtime.discovery.candidates,
      discoverySelectedCandidateKey: runtime.discovery.selectedCandidateKey,
      defaultWalletAddress: walletPreferences.defaultWalletAddress,
      hiddenWalletAddresses: walletPreferences.hiddenWalletAddresses,
    });
    if (
      nextPreferredCandidateKey &&
      nextPreferredCandidateKey !== runtime.discovery.selectedCandidateKey &&
      nextPreferredCandidateKey !== preferredCandidateKey
    ) {
      setPreferredCandidateKey(nextPreferredCandidateKey);
    }
  }, [
    preferredCandidateKey,
    runtime.discovery,
    walletPreferences.defaultWalletAddress,
    walletPreferences.hiddenWalletAddresses,
  ]);

  const oauthLoading =
    oauthState.status === "loading" || linkOauthState.status === "loading";
  const authLoading = oauthLoading || emailLoading;
  const normalizedEmailCode = emailCode.replace(/\D/g, "").slice(0, EMAIL_LOGIN_CODE_LENGTH);
  const emailCodeDigits = Array.from({ length: EMAIL_LOGIN_CODE_LENGTH }, (_, index) => normalizedEmailCode[index] || "");
  const selectedCandidateKey = runtime.discovery?.selectedCandidateKey;
  const walletInitializingMessage =
    !walletPreferencesReady
      ? t("app.loadingWalletPreferences")
      : !embeddedWallet
        ? t("app.creatingYourPrivyWallet")
        : runtime.loadingMessage || (runtime.loading ? t("app.preparingYourWallet") : null);
  const walletInitializing =
    Boolean(user) &&
    !runtime.error &&
    (!embeddedWallet || runtime.loading || !runtime.service || !runtime.discovery || !backendBootstrapReady);

  const handleGoogleLogin = async () => {
    try {
      setLoginNotice(null);
      setPolicyStatus(null);
      setPolicyAction("idle");
      setPolicyError(null);
      await login({ provider: "google" });
    } catch (error) {
      presentLoginError(error);
    }
  };

  const startAppleLogin = async () => {
    try {
      setLoginNotice(null);
      setAppleUserInfoHint(null);
      setPolicyStatus(null);
      setPolicyAction("idle");
      setPolicyError(null);
      await login({
        provider: "apple",
        onAppleOAuthUserInfo: (userInfo) => {
          setAppleUserInfoHint({
            email: userInfo.email ?? undefined,
          });
        },
      });
    } catch (error) {
      presentLoginError(error);
    }
  };

  const handleAppleLogin = () => {
    if (authLoading) {
      return;
    }
    void startAppleLogin();
  };

  const handleSendEmailCode = async () => {
    const normalizedEmail = emailAddress.trim();
    if (!normalizedEmail) {
      presentLoginError(new Error(t("app.enterYourEmailAddressTo")));
      return;
    }

    setEmailLoading(true);
    try {
      await sendCode({ email: normalizedEmail });
      setEmailCode("");
      setEmailCodeSent(true);
      setRuntime((state) => ({ ...state, error: null }));
      setTimeout(() => {
        emailCodeInputRef.current?.focus();
      }, 120);
    } catch (error) {
      presentLoginError(error);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleEmailLogin = async (codeOverride?: string) => {
    const normalizedEmail = emailAddress.trim();
    const normalizedCode = (codeOverride ?? normalizedEmailCode).replace(/\D/g, "").slice(0, EMAIL_LOGIN_CODE_LENGTH);
    if (!normalizedEmail) {
      presentLoginError(new Error(t("app.enterYourEmailAddressTo")));
      return;
    }
    if (normalizedCode.length !== EMAIL_LOGIN_CODE_LENGTH) {
      presentLoginError(new Error(t("app.enterThe6DigitCode")));
      return;
    }

    Keyboard.dismiss();
    setEmailLoading(true);
    try {
      setPolicyStatus(null);
      setPolicyAction("idle");
      setPolicyError(null);
      await loginWithCode({ email: normalizedEmail, code: normalizedCode });
    } catch (error) {
      presentLoginError(error);
    } finally {
      setEmailLoading(false);
    }
  };

  const handleEmailCodeChange = (value: string) => {
    const nextCode = value.replace(/\D/g, "").slice(0, EMAIL_LOGIN_CODE_LENGTH);
    const inputJumpedToFullCode =
      nextCode.length === EMAIL_LOGIN_CODE_LENGTH &&
      nextCode.length - normalizedEmailCode.length > 1;

    setEmailCode(nextCode);

    if (inputJumpedToFullCode && !authLoading) {
      void handleEmailLogin(nextCode);
    }
  };

  const handleAcceptPolicies = async (mailingListOptIn: boolean) => {
    setPolicyAction("submitting");
    setPolicyError(null);
    try {
      await backendClient.acceptUserPolicies(mailingListOptIn);
      setPolicyStatus(null);
      setBackendBootstrapReady(false);
      setRuntime(blankRuntime(true));
      bootstrappedIdentityRef.current = null;
    } catch (error) {
      setPolicyError(describeAppBackendIssue(error));
    } finally {
      setPolicyAction("idle");
    }
  };

  const handlePolicyReturnToLogin = async () => {
    setPolicyAction("returning");
    setPolicyError(null);
    try {
      await logout();
    } finally {
      setPolicyAction("idle");
    }
  };

  const handleDeletedAccountReactivate = async () => {
    setDeletedAccountAction("reactivating");
    setDeletedAccountError(null);
    try {
      await backendClient.cancelDeleteAccount();
      try {
        await AsyncStorage.setItem(REACTIVATED_ACCOUNT_RECOVERY_NOTICE_STORAGE_KEY, "pending");
      } catch (storageError) {
        console.warn("Unable to persist the account recovery notice state", storageError);
      }
      bootstrappedIdentityRef.current = null;
      setBackendBootstrapReady(false);
      setDeletedAccountStatus(null);
      setRuntime(blankRuntime(true));
    } catch (error) {
      setDeletedAccountError(describeAppBackendIssue(error));
      setDeletedAccountAction("idle");
      return;
    }
    setDeletedAccountAction("idle");
  };

  const handleDeletedAccountReturnToLogin = async () => {
    setDeletedAccountAction("returning");
    setDeletedAccountError(null);
    try {
      await logout();
    } finally {
      setDeletedAccountAction("idle");
    }
  };

  const handleLinkApple = async () => {
    try {
      setAppleLinkMessage(null);
      await link({
        provider: "apple",
        onAppleOAuthUserInfo: (userInfo) => {
          setAppleUserInfoHint({
            email: userInfo.email ?? undefined,
          });
        },
      });
      setAppleLinkMessage(t("app.appleIsNowLinkedTo"));
    } catch (error) {
      setAppleLinkMessage((error as Error)?.message || t("app.unableToLinkAppleRight"));
    }
  };

  const handleLinkGoogle = async () => {
    try {
      setGoogleMessage(null);
      await link({
        provider: "google",
      });
      setGoogleMessage(t("app.googleIsNowLinkedTo"));
    } catch (error) {
      setGoogleMessage((error as Error)?.message || t("app.unableToLinkGoogleRight"));
    }
  };

  const handleDisconnectApple = () => {
    if (!linkedAppleAccount?.subject) {
      setAppleLinkMessage(t("app.appleIsNotLinkedTo"));
      return;
    }
    if (!canDisconnectApple) {
      setAppleLinkMessage(appleDisconnectDisabledReason);
      return;
    }
    const appleSubject = linkedAppleAccount.subject;

    Alert.alert(
      t("app.disconnectApple"),
      t("app.appleWillNoLongerBe"),
      [
        { text: t("app.keepApple"), style: "cancel" },
        {
          text: t("app.disconnectApple"),
          style: "destructive",
          onPress: () => {
            void (async () => {
              setAppleUnlinkBusy(true);
              setAppleLinkMessage(null);
              try {
                await unlinkOAuth({
                  provider: "apple",
                  subject: appleSubject,
                });
                setAppleLinkMessage(t("app.appleHasBeenDisconnectedFrom"));
              } catch (error) {
                setAppleLinkMessage(
                  (error as Error)?.message || t("app.unableToDisconnectAppleRight"),
                );
              } finally {
                setAppleUnlinkBusy(false);
              }
            })();
          },
        },
      ],
    );
  };

  const handleDisconnectGoogle = () => {
    if (!linkedGoogleAccount?.subject) {
      setGoogleMessage(t("app.googleIsNotLinkedTo"));
      return;
    }
    if (!canDisconnectGoogle) {
      setGoogleMessage(googleDisconnectDisabledReason);
      return;
    }
    const googleSubject = linkedGoogleAccount.subject;

    Alert.alert(
      t("app.disconnectGoogle"),
      t("app.googleWillNoLongerBe"),
      [
        { text: t("app.keepGoogle"), style: "cancel" },
        {
          text: t("app.disconnectGoogle"),
          style: "destructive",
          onPress: () => {
            void (async () => {
              setGoogleUnlinkBusy(true);
              setGoogleMessage(null);
              try {
                await unlinkOAuth({
                  provider: "google",
                  subject: googleSubject,
                });
                setGoogleMessage(t("app.googleHasBeenDisconnectedFrom"));
              } catch (error) {
                setGoogleMessage(
                  (error as Error)?.message || t("app.unableToDisconnectGoogleRight"),
                );
              } finally {
                setGoogleUnlinkBusy(false);
              }
            })();
          },
        },
      ],
    );
  };

  /**
   * While Privy initializes.
   *
   * Privy's init reads the keychain, which is usually quick and occasionally
   * is not. It used to show a centred spinner over the words "Initializing
   * Privy…" — an implementation detail, on a screen with none of the app's own
   * furniture, and indistinguishable from a hang.
   *
   * On a launch that started from cache we know whether somebody was signed in
   * last time, so the app's own chrome goes up instead and the wait happens
   * behind something that looks like the app. It is a skeleton, not a stale
   * copy: nothing is interactive yet, because until Privy answers we do not
   * know whose data to show, and showing the last session's balance to
   * whoever opened the phone would be worse than showing nothing.
   */
  if (!isReady) {
    if (bootedFromCache) {
      return <BootSkeleton palette={palette} styles={styles} />;
    }
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.centerState}>
          <ThemedActivityIndicator size="large" color={palette.primaryStrong} />
          <Text style={styles.stateText}>{t("app.startingSfluv")}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (user && deletedAccountStatus) {
    return (
      <DeletedAccountScreen
        status={deletedAccountStatus}
        action={deletedAccountAction}
        error={deletedAccountError}
        onReactivate={() => {
          void handleDeletedAccountReactivate();
        }}
        onReturnToLogin={() => {
          void handleDeletedAccountReturnToLogin();
        }}
      />
    );
  }

  if (user && policyStatus) {
    return (
      <PolicyAcceptanceScreen
        clientConfig={clientConfig}
        action={policyAction}
        error={policyError}
        onAccept={(mailingListOptIn) => {
          void handleAcceptPolicies(mailingListOptIn);
        }}
        onReturnToLogin={() => {
          void handlePolicyReturnToLogin();
        }}
      />
    );
  }

  const runtimeOffline = Boolean(runtime.offline) || isConnectivityErrorMessage(runtime.error);

  if (!user) {
    return (
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
            <ScrollView
              contentContainerStyle={styles.loginScrollContent}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.loginWrap}>
                <Text style={styles.loginBrand}>SFLUV</Text>
                <Text style={styles.loginTitle}>{t("login.title")}</Text>
                <Text style={styles.loginBody}>{t("login.body")}</Text>
                {loginNotice ? <Text style={styles.loginNotice}>{loginNotice}</Text> : null}
                {pendingJoinNotice ? <Text style={styles.loginNotice}>{pendingJoinNotice}</Text> : null}
                {signedOutLinkNotice ? <Text style={styles.loginNotice}>{signedOutLinkNotice}</Text> : null}
                {loginMode === "email" ? (
                  <>
                    {!emailCodeSent ? (
                      <TextInput
                        style={styles.loginInput}
                        autoCapitalize="none"
                        autoCorrect={false}
                        editable={!authLoading}
                        inputMode="email"
                        keyboardType="email-address"
                        onChangeText={setEmailAddress}
                        placeholder={t("login.emailPlaceholder")}
                        placeholderTextColor={palette.textMuted}
                        textContentType="emailAddress"
                        value={emailAddress}
                      />
                    ) : null}
                    {emailCodeSent ? (
                      <>
                        <Text style={styles.loginCodePrompt}>
                          {t("login.codePrompt", { email: emailAddress.trim() })}
                        </Text>
                        <Pressable
                          style={styles.loginCodeInputWrap}
                          disabled={authLoading}
                          onPress={() => {
                            emailCodeInputRef.current?.focus();
                          }}
                        >
                          {emailCodeDigits.map((digit, index) => {
                            const active =
                              !authLoading &&
                              (normalizedEmailCode.length === index ||
                                (index === EMAIL_LOGIN_CODE_LENGTH - 1 &&
                                  normalizedEmailCode.length === EMAIL_LOGIN_CODE_LENGTH));
                            return (
                              <View
                                key={index}
                                style={[styles.loginCodeCell, active ? styles.loginCodeCellActive : undefined]}
                              >
                                <Text style={styles.loginCodeCellText}>{digit}</Text>
                              </View>
                            );
                          })}
                          <TextInput
                            ref={emailCodeInputRef}
                            style={styles.loginCodeHiddenInput}
                            autoCapitalize="none"
                            autoCorrect={false}
                            caretHidden
                            editable={!authLoading}
                            inputMode="numeric"
                            keyboardType="number-pad"
                            onChangeText={handleEmailCodeChange}
                            onSubmitEditing={() => {
                              void handleEmailLogin();
                            }}
                            textContentType="oneTimeCode"
                            value={normalizedEmailCode}
                          />
                        </Pressable>
                      </>
                    ) : null}
                    <Pressable
                      style={[styles.loginButton, authLoading ? styles.loginButtonDisabled : undefined]}
                      disabled={authLoading}
                      onPress={() => {
                        void (emailCodeSent ? handleEmailLogin() : handleSendEmailCode());
                      }}
                    >
                      <Text style={styles.loginButtonText}>
                        {emailLoading
                          ? emailCodeSent
                            ? t("login.verifying")
                            : t("login.sendingCode")
                          : emailCodeSent
                            ? t("login.continue")
                            : t("login.emailMeCode")}
                      </Text>
                    </Pressable>
                    {emailCodeSent ? (
                      <Pressable
                        style={[styles.loginSecondaryButton, authLoading ? styles.loginButtonDisabled : undefined]}
                        disabled={authLoading}
                        onPress={() => {
                          void handleSendEmailCode();
                        }}
                      >
                        <Text style={styles.loginSecondaryButtonText}>{t("login.sendNewCode")}</Text>
                      </Pressable>
                    ) : null}
                    <Pressable
                      style={styles.loginTertiaryButton}
                      disabled={authLoading}
                      onPress={() => {
                        setLoginMode("choice");
                        setEmailCode("");
                        setEmailCodeSent(false);
                        setLoginNotice(null);
                        setRuntime((state) => ({ ...state, error: null }));
                      }}
                    >
                      <Text style={styles.loginTertiaryButtonText}>
                        {emailCodeSent ? t("login.differentEmail") : t("login.otherOptions")}
                      </Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("login.google")}
                      style={[
                        styles.loginOptionButton,
                        styles.loginOptionButtonLight,
                        authLoading ? styles.loginButtonDisabled : undefined,
                      ]}
                      disabled={authLoading}
                      onPress={() => {
                        void handleGoogleLogin();
                      }}
                    >
                      <View style={styles.loginOptionContent}>
                        <View style={styles.loginOptionIconSlot}>
                          <Ionicons name="logo-google" size={20} color={palette.text} />
                        </View>
                        <Text style={styles.loginOptionButtonText}>
                          {oauthLoading ? t("login.connecting") : t("login.google")}
                        </Text>
                        <View style={styles.loginOptionIconSlot} />
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("login.email")}
                      style={[
                        styles.loginOptionButton,
                        styles.loginOptionButtonOutline,
                        authLoading ? styles.loginButtonDisabled : undefined,
                      ]}
                      disabled={authLoading}
                      onPress={() => {
                        setLoginMode("email");
                        setLoginNotice(null);
                        setRuntime((state) => ({ ...state, error: null }));
                      }}
                    >
                      <View style={styles.loginOptionContent}>
                        <View style={styles.loginOptionIconSlot}>
                          <Ionicons name="mail-outline" size={20} color={palette.primaryStrong} />
                        </View>
                        <Text style={styles.loginOptionOutlineText}>{t("login.email")}</Text>
                        <View style={styles.loginOptionIconSlot} />
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t("login.apple")}
                      style={[
                        styles.loginOptionButton,
                        styles.loginOptionButtonDark,
                        authLoading ? styles.loginButtonDisabled : undefined,
                      ]}
                      disabled={authLoading}
                      onPress={() => {
                        handleAppleLogin();
                      }}
                    >
                      <View style={styles.loginOptionContent}>
                        <View style={styles.loginOptionIconSlot}>
                          <Ionicons name="logo-apple" size={20} color={palette.white} />
                        </View>
                        <Text style={styles.loginOptionButtonTextDark}>
                          {oauthLoading ? t("login.connecting") : t("login.apple")}
                        </Text>
                        <View style={styles.loginOptionIconSlot} />
                      </View>
                    </Pressable>
                  </>
                )}
                <View style={styles.loginPolicyLinks}>
                  <Pressable
                    disabled={authLoading}
                    onPress={() => {
                      void Linking.openURL(buildPublicPolicyURL(PRIVACY_POLICY_PATH, clientConfig));
                    }}
                  >
                    <Text style={styles.loginPolicyLinkText}>{t("login.privacyPolicy")}</Text>
                  </Pressable>
                  <Text style={styles.loginPolicyLinkDivider}>•</Text>
                  <Pressable
                    disabled={authLoading}
                    onPress={() => {
                      void Linking.openURL(buildPublicPolicyURL(EMAIL_OPT_IN_POLICY_PATH, clientConfig));
                    }}
                  >
                    <Text style={styles.loginPolicyLinkText}>{t("login.emailOptInPolicy")}</Text>
                  </Pressable>
                </View>
                {runtime.error ? (
                  runtimeOffline ? (
                    <View style={styles.loginConnectionStateCard}>
                      <Text style={styles.connectionStateTitle}>{t("login.noConnectionTitle")}</Text>
                      <Text style={styles.connectionStateBody}>{t("login.noConnectionBody")}</Text>
                    </View>
                  ) : (
                    <Text style={styles.errorText}>{runtime.error}</Text>
                  )
                ) : null}
              </View>
            </ScrollView>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <WalletAppShell
      clientConfig={clientConfig}
      runtime={{
        ...runtime,
        loading: walletInitializing,
        loadingMessage: walletInitializingMessage,
      }}
      selectedCandidateKey={selectedCandidateKey}
      onSelectCandidate={(key) => {
        manualWalletSelectionRef.current = true;
        setPreferredCandidateKey(key);
      }}
      onLogout={() => {
        void logout();
      }}
      backendClient={backendClient}
      backendBootstrapReady={backendBootstrapReady}
      getAccessToken={async () => (await getAccessTokenRef.current()) ?? null}
      walletPreferences={walletPreferences}
      onWalletPreferencesSync={syncWalletPreferences}
      pendingLinkIntent={pendingLinkIntent}
      onConsumePendingLink={consumePendingLink}
      onOpenAppLink={openAppLink}
      preferences={preferences}
      preferencesLoaded={preferencesLoaded}
      onUpdatePreferences={onUpdatePreferences}
      appleLinked={appleLinked}
      appleLinkedEmail={linkedAppleAccount?.email || undefined}
      appleLinkBusy={appleActionBusy}
      appleLinkMessage={appleLinkMessage}
      appleCanDisconnect={canDisconnectApple}
      appleDisconnectDisabledReason={appleDisconnectDisabledReason}
      onLinkApple={handleLinkApple}
      onDisconnectApple={handleDisconnectApple}
      googleLinked={googleLinked}
      googleLinkedEmail={googleLinkedEmail}
      googleActionBusy={googleActionBusy}
      googleMessage={googleMessage}
      googleCanDisconnect={canDisconnectGoogle}
      googleDisconnectDisabledReason={googleDisconnectDisabledReason}
      onLinkGoogle={handleLinkGoogle}
      onDisconnectGoogle={handleDisconnectGoogle}
      onRetryConnection={retryRuntimeConnection}
      showRecoveryFundsNotice={showRecoveryFundsNotice}
      onDismissRecoveryFundsNotice={dismissRecoveryFundsNotice}
      onPolicyRequired={showPolicyGate}
    />
  );
}

function DeletedAccountScreen({
  status,
  action,
  error,
  onReactivate,
  onReturnToLogin,
}: {
  status: AppAccountDeletionStatusResponse;
  action: "idle" | "reactivating" | "returning";
  error: string | null;
  onReactivate: () => void;
  onReturnToLogin: () => void;
}) {
  const { palette, shadows, isDark } = useAppTheme();
  const styles = useMemo(
    () => createStyles(palette, shadows, isDark),
    [palette, shadows, isDark],
  );
  const deleteDateLabel =
    formatDeletionDateLabel(status.deleteDate) || t("app.theCurrent30DayWindow");
  const busy = action !== "idle";

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.loginWrap}>
        <Text style={styles.loginBrand}>SFLUV</Text>
        <Text style={styles.loginTitle}>
          {t("app.thisAccountHasBeenRecently")}
        </Text>
        <Text style={styles.loginBody}>
          {t("app.scheduledForDeletionOn", { date: deleteDateLabel })}
        </Text>
        {status.status === "ready_for_manual_purge" ? (
          <View style={styles.deletedAccountNotice}>
            <Text style={styles.deletedAccountNoticeText}>
              {t("app.endOfDeletionWindow")}
            </Text>
          </View>
        ) : null}
        <Pressable
          style={[styles.loginButton, busy ? styles.loginButtonDisabled : undefined]}
          disabled={busy}
          onPress={onReactivate}
        >
          <Text style={styles.loginButtonText}>
            {action === "reactivating" ? t("app.reActivating") : t("app.yesReActivateIt")}
          </Text>
        </Pressable>
        <Pressable
          style={[styles.loginSecondaryButton, busy ? styles.loginButtonDisabled : undefined]}
          disabled={busy}
          onPress={onReturnToLogin}
        >
          <Text style={styles.loginSecondaryButtonText}>
            {action === "returning" ? t("app.returning") : t("app.noTakeMeBack")}
          </Text>
        </Pressable>
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

function PolicyAcceptanceScreen({
  clientConfig,
  action,
  error,
  onAccept,
  onReturnToLogin,
}: {
  clientConfig: AppClientConfig;
  action: "idle" | "submitting" | "returning";
  error: string | null;
  onAccept: (mailingListOptIn: boolean) => void;
  onReturnToLogin: () => void;
}) {
  const { palette, shadows, isDark } = useAppTheme();
  const styles = useMemo(
    () => createStyles(palette, shadows, isDark),
    [palette, shadows, isDark],
  );
  const [acceptedPrivacyPolicy, setAcceptedPrivacyPolicy] = useState(false);
  const [mailingListOptIn, setMailingListOptIn] = useState(true);
  const busy = action !== "idle";

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.safe}
        contentContainerStyle={styles.policyScreenScrollContent}
      >
        <View style={styles.loginWrap}>
          <Text style={styles.loginBrand}>SFLUV</Text>
          <Text style={styles.loginTitle}>{t("app.acceptThePrivacyPolicyTo")}</Text>
          <Text style={styles.loginBody}>
            {t("app.reviewPrivacyPolicyBody")}
          </Text>

          <View style={styles.policyCard}>
            <Pressable
              style={styles.policyCheckboxRow}
              disabled={busy}
              onPress={() => {
                setAcceptedPrivacyPolicy((current) => !current);
              }}
            >
              <View
                style={[
                  styles.policyCheckbox,
                  acceptedPrivacyPolicy ? styles.policyCheckboxChecked : undefined,
                ]}
              >
                {acceptedPrivacyPolicy ? (
                  <Ionicons name="checkmark" size={16} color={palette.white} />
                ) : null}
              </View>
              <Text style={styles.policyCheckboxText}>
                {t("app.iHaveReadAndAccept")}
              </Text>
            </Pressable>

            <View style={styles.policyLinkRow}>
              <Pressable
                disabled={busy}
                onPress={() => {
                  void Linking.openURL(buildPublicPolicyURL(PRIVACY_POLICY_PATH, clientConfig));
                }}
              >
                <Text style={styles.policyInlineLink}>{t("app.openPrivacyPolicy")}</Text>
              </Pressable>
            </View>

            <Pressable
              style={styles.policyCheckboxRow}
              disabled={busy}
              onPress={() => {
                setMailingListOptIn((current) => !current);
              }}
            >
              <View
                style={[
                  styles.policyCheckbox,
                  mailingListOptIn ? styles.policyCheckboxChecked : undefined,
                ]}
              >
                {mailingListOptIn ? (
                  <Ionicons name="checkmark" size={16} color={palette.white} />
                ) : null}
              </View>
              <Text style={styles.policyCheckboxText}>
                {t("app.iWantToReceiveSfluv")}
              </Text>
            </Pressable>

            <View style={styles.policyLinkRow}>
              <Pressable
                disabled={busy}
                onPress={() => {
                  void Linking.openURL(buildPublicPolicyURL(EMAIL_OPT_IN_POLICY_PATH, clientConfig));
                }}
              >
                <Text style={styles.policyInlineLink}>{t("app.openEmailOptInPolicy")}</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.loginBody}>
            {t("app.emailOptInIsOptional")}
          </Text>

          <Pressable
            style={[
              styles.loginButton,
              (!acceptedPrivacyPolicy || busy) ? styles.loginButtonDisabled : undefined,
            ]}
            disabled={!acceptedPrivacyPolicy || busy}
            onPress={() => onAccept(mailingListOptIn)}
          >
            <Text style={styles.loginButtonText}>
              {action === "submitting" ? t("app.saving") : t("app.continue")}
            </Text>
          </Pressable>
          <Pressable
            style={[styles.loginSecondaryButton, busy ? styles.loginButtonDisabled : undefined]}
            disabled={busy}
            onPress={onReturnToLogin}
          >
            <Text style={styles.loginSecondaryButtonText}>
              {action === "returning" ? t("app.loggingOut") : t("app.logOut2")}
            </Text>
          </Pressable>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function MissingPrivyConfigScreen() {
  const { palette, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(palette, shadows, isDark), [palette, shadows, isDark]);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.centerState}>
        <Text style={styles.errorText}>{t("app.privyConfigurationIsRequiredFor")}</Text>
        <Text style={styles.stateText}>{t("app.setExpoPublicPrivyApp")}</Text>
      </View>
    </SafeAreaView>
  );
}

function CompatibilityGateScreen({
  title,
  message,
  updateUrl,
  loading = false,
}: {
  title: string;
  message: string;
  updateUrl?: string;
  loading?: boolean;
}) {
  const { palette, shadows, isDark } = useAppTheme();
  const styles = useMemo(() => createStyles(palette, shadows, isDark), [palette, shadows, isDark]);
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.centerState}>
        {loading ? <ThemedActivityIndicator /> : null}
        <Text style={styles.stateTitle}>{title}</Text>
        <Text style={styles.stateText}>{message}</Text>
        {updateUrl ? (
          <Pressable
            style={styles.loginButton}
            onPress={() => {
              void Linking.openURL(updateUrl);
            }}
          >
            <Text style={styles.loginButtonText}>{t("app.updateApp")}</Text>
          </Pressable>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

/**
 * The app's own furniture, with nothing in it yet.
 *
 * Shown for the moment between the cached config being applied and Privy
 * answering. The point is that the shape of the app is already on screen — a
 * top bar, a card where the balance goes, a dock — so the wait reads as
 * loading rather than as a blank screen or a hang.
 *
 * Nothing here is pressable. A dock that moved before the app knew who was
 * signed in would navigate into screens with no data behind them.
 */
/**
 * "Running on saved settings."
 *
 * Shown when the app is up but the settings check could not reach the server.
 * The session is deliberately not torn down — the cached config is the best
 * information available and everything works on it — so the honest thing is to
 * keep the app usable and say that one part of it is out of date, rather than
 * either hiding it or blocking on it.
 *
 * An overlay rather than a row in the layout, so it cannot shift the content
 * underneath it or need threading through the shell's props. It sits under the
 * status bar and above everything else.
 */
function StaleSettingsBanner({ onRetry }: { onRetry: () => void }) {
  const { palette } = useAppTheme();
  return (
    <SafeAreaView
      pointerEvents="box-none"
      style={{ position: "absolute", top: 0, left: 0, right: 0 }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing.sm,
          marginHorizontal: spacing.lg,
          marginTop: spacing.sm,
          paddingVertical: spacing.sm,
          paddingHorizontal: spacing.md,
          borderRadius: radii.md,
          backgroundColor: palette.surfaceStrong,
        }}
        accessibilityRole="alert"
      >
        <Ionicons name="cloud-offline-outline" size={14} color={palette.textMuted} />
        <Text style={{ flex: 1, fontSize: 12, color: palette.textMuted }}>
          {t("app.runningOnSavedSettingsWe")}
        </Text>
        <Pressable onPress={onRetry} accessibilityRole="button" hitSlop={8}>
          <Text style={{ fontSize: 12, fontWeight: "700", color: palette.primaryStrong }}>{t("common.retry")}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function BootSkeleton({
  palette,
  styles,
}: {
  palette: Palette;
  styles: ReturnType<typeof createStyles>;
}) {
  const block = (height: number, width: number | `${number}%`, radius = 12) => (
    <View
      style={{
        height,
        width,
        borderRadius: radius,
        backgroundColor: palette.surfaceMuted,
      }}
    />
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View
        style={{ flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg }}
        accessibilityRole="progressbar"
        accessibilityLabel={t("app.loadingSfluv")}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: spacing.xl,
          }}
        >
          {block(18, 96)}
          <View style={{ flexDirection: "row", gap: spacing.sm }}>
            {block(32, 32, 16)}
            {block(32, 32, 16)}
          </View>
        </View>

        {block(132, "100%", 20)}

        <View style={{ height: spacing.lg }} />
        {block(56, "100%", 16)}
        <View style={{ height: spacing.sm }} />
        {block(56, "100%", 16)}
        <View style={{ height: spacing.sm }} />
        {block(56, "100%", 16)}

        <View style={{ flex: 1 }} />

        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            paddingVertical: spacing.md,
          }}
        >
          {block(28, 44, 14)}
          {block(28, 44, 14)}
          {block(44, 44, 22)}
          {block(28, 44, 14)}
          {block(28, 44, 14)}
        </View>
      </View>
    </SafeAreaView>
  );
}

function blockedCompatibilityState(
  version: AppClientVersionPolicy,
  config: AppClientConfig,
): CompatibilityState | null {
  if (version.status === "maintenance" || version.maintenance) {
    return {
      status: "blocked",
      title: t("app.sfluvIsTemporarilyUnavailable"),
      message: version.message || t("app.sfluvIsTemporarilyUnavailableWhile"),
    };
  }

  if (version.forceUpdate || version.status === "update_required" || version.status === "unsupported_platform") {
    return {
      status: "blocked",
      title: version.status === "unsupported_platform" ? t("app.unsupportedApp") : t("app.updateRequired"),
      message: version.message || t("app.anSfluvWalletUpdateIs"),
      updateUrl: version.updateUrl || undefined,
    };
  }

  void config;

  return null;
}

/**
 * Covers the app while it restarts to switch between left-to-right and
 * right-to-left (Arabic), so the moment before the restart shows a calm screen
 * instead of a layout in the middle of changing.
 */
function DirectionSwitchCover() {
  const switching = useDirectionSwitching();
  const { palette } = useAppTheme();
  // The native screen shown during the restart itself, in these same colours,
  // so the cover, that screen and the cover again read as one.
  useEffect(() => {
    setReloadScreenColors({ background: palette.background, spinner: palette.primaryStrong });
  }, [palette.background, palette.primaryStrong]);
  if (!switching) {
    return null;
  }
  // Said in the language being left and the one being switched to, so it reads
  // whichever one the person knows.
  const lines = directionSwitchLanguages().map((language) =>
    t("direction.translating", { lng: language }),
  );
  return (
    <View
      pointerEvents="auto"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: palette.background, alignItems: "center", justifyContent: "center", gap: 14 },
      ]}
    >
      <ThemedActivityIndicator size="small" color={palette.primaryStrong} />
      <View style={{ alignItems: "center", gap: 4 }}>
        {[...new Set(lines)].map((line) => (
          <Text key={line} style={{ color: palette.textMuted, fontSize: 15, fontWeight: "600" }}>
            {line}
          </Text>
        ))}
      </View>
    </View>
  );
}

function App() {
  // Applies over-the-air updates on resume, not only at a cold start.
  useOtaUpdates();
  const [preferences, setPreferences, preferencesLoaded] = useStoredPreferences();
  const appLanguage = useAppLanguage();
  // The push's Reply / Open chat labels are the system's, set when the actions
  // are registered: again on every language change, so they follow it.
  useEffect(() => {
    void registerChatNotificationActions();
  }, [appLanguage]);
  const [compatibility, setCompatibility] = useState<CompatibilityState>({ status: "loading" });
  const compatibilityClientRef = useRef<AppBackendClient | null>(null);
  if (compatibilityClientRef.current === null) {
    compatibilityClientRef.current = new AppBackendClient(async () => null);
  }
  const compatibilityCheckInFlightRef = useRef(false);
  // Whether this launch is running on cached startup state. Passed down so the
  // shell can show its own skeleton instead of a bare spinner while Privy
  // initializes — we know from the cache whether somebody was signed in, so we
  // know which skeleton is the right one.
  const [bootedFromCache, setBootedFromCache] = useState(false);
  // Mirrors "was somebody signed in", for the cache write. A ref rather than
  // state because nothing renders from it and it is read inside a callback.
  const signedInRef = useRef(false);
  // Records whether the last real check reached the server, so the shell can
  // say it is running on cached settings rather than leaving a stale config
  // looking current.
  const [compatibilityStale, setCompatibilityStale] = useState(false);

  const handleSignedInChange = useCallback((signedIn: boolean) => {
    signedInRef.current = signedIn;
    void rememberSignedIn(signedIn);
  }, []);

  // Re-fetches the client-version policy and backend config and re-evaluates the
  // blocking state. Runs at cold start and again every time the app returns to
  // the foreground, so a process the OS kept suspended (not terminated) still
  // picks up a maintenance/force-update gate and a fresh config on resume
  // instead of running on whatever it fetched at the last launch.
  const refreshCompatibility = useCallback(async (silentReadyRefresh = false) => {
    if (compatibilityCheckInFlightRef.current) {
      return;
    }
    compatibilityCheckInFlightRef.current = true;
    const client = compatibilityClientRef.current!;
    try {
      const [version, config] = await Promise.all([
        client.getClientVersion(),
        client.getClientConfig(),
      ]);
      const blocked = blockedCompatibilityState(version, config);

      // Cache the answer for the next cold start. saveBootCache refuses a
      // blocking policy, so this cannot store a gate the next launch would
      // then skip.
      void saveBootCache({ version, config, wasSignedIn: signedInRef.current });
      setCompatibilityStale(false);

      setCompatibility((current) => {
        // A block takes effect immediately, whether this was a cold start, a
        // foreground re-check, or a confirmation of a cached boot. This is the
        // line that keeps the version gate working while the app starts
        // optimistically.
        if (blocked) {
          return blocked;
        }
        // A silent refresh keeps the running session's config, but still has
        // to clear `provisional` — otherwise a boot from cache stays marked
        // unconfirmed for the life of the process even though the real check
        // has since agreed with it.
        if (silentReadyRefresh && current.status === "ready") {
          return current.provisional ? { ...current, provisional: false } : current;
        }
        return { status: "ready", version, config };
      });
    } catch (error) {
      // Only hard-fail a start with nothing to fall back on. A transient
      // failure must not tear down a running session, and must not tear down a
      // session running on the cache either: the cached config is still the
      // best information we have, and the app is usable on it. That is the
      // whole point of having it.
      setCompatibility((current) => {
        if (current.status !== "loading") {
          // Running on cached settings. The session stays up — that is what the
          // cache is for — but it says so rather than letting a stale config
          // pass for a current one.
          setCompatibilityStale(true);
          return current;
        }
        return {
          status: "blocked",
          title: t("app.unableToStartSfluv"),
          message:
            (error as Error)?.message ||
            t("app.sfluvCouldNotLoadCompatibility"),
        };
      });
    } finally {
      compatibilityCheckInFlightRef.current = false;
    }
  }, []);

  /**
   * Boot from the cache, then check for real.
   *
   * The read is local and takes a moment, so a returning user is inside the
   * app — moving between tabs, reading what was there last time — while the
   * version policy and config are still in flight. A first-ever launch finds
   * nothing cached and waits for the network exactly as it always did.
   */
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // Both local reads together, before the signed-in shell mounts, so the
      // dock can be built from the cached answer on its very first render
      // rather than reflowing once a fetch lands.
      const [cached] = await Promise.all([
        loadBootCache(),
        primeBetaCache(),
        primeChatCache(),
        primeProfileCache(),
        primePendingReads(),
      ]);
      if (cancelled) {
        return;
      }
      if (cached) {
        signedInRef.current = cached.wasSignedIn;
        setBootedFromCache(true);
        // Only ever applied over "loading". If the real check has already
        // landed — possible on a fast connection — its answer is newer and
        // the cache must not overwrite it, least of all if it blocked.
        setCompatibility((current) =>
          current.status === "loading"
            ? { status: "ready", version: cached.version, config: cached.config, provisional: true }
            : current,
        );
      }
      await refreshCompatibility();
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshCompatibility]);

  useEffect(() => {
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener("change", (nextState) => {
      const cameToForeground = previousState !== "active" && nextState === "active";
      previousState = nextState;
      if (cameToForeground) {
        void refreshCompatibility(true);
      }
    });
    return () => {
      subscription.remove();
    };
  }, [refreshCompatibility]);

  const readyConfig = compatibility.status === "ready" ? compatibility.config : null;
  const supportedChain = readyConfig ? {
    id: readyConfig.activeChainId,
    name: readyConfig.chainName,
    nativeCurrency: { name: "BERA", symbol: "BERA", decimals: 18 },
    rpcUrls: {
      default: { http: [readyConfig.rpcURL] },
      public: { http: [readyConfig.rpcURL] },
    },
  } as any : null;

  return (
    // Disabled until a screen asks for it: on Android, enabled means the window
    // stops resizing for the keyboard, which every other form relies on. The
    // chat turns it on while it is open — see useKeyboardLift.
    <KeyboardProvider enabled={false}>
    <AppThemeProvider preference={preferences.themePreference}>
      {!mobileConfig.privyAppId.trim().length ? (
        <MissingPrivyConfigScreen />
      ) : compatibility.status === "loading" ? (
        <CompatibilityGateScreen
          loading
          title={t("app.startingSfluv2")}
          message={t("app.checkingAppCompatibility")}
        />
      ) : compatibility.status === "blocked" ? (
        <CompatibilityGateScreen
          title={compatibility.title}
          message={compatibility.message}
          updateUrl={compatibility.updateUrl}
        />
      ) : readyConfig && supportedChain ? (
        <View style={{ flex: 1 }}>
        <PrivyProvider
          appId={mobileConfig.privyAppId}
          clientId={mobileConfig.privyClientId || undefined}
          storage={resilientPrivyStorage}
          supportedChains={[supportedChain]}
          config={{
            embedded: {
              ethereum: {
                createOnLogin: "off",
              },
            },
          }}
        >
          {/* Keyed on the language so every screen redraws in it when it changes.
              Inside PrivyProvider, so the sign-in session is kept. */}
          <PrivyWalletApp
            key={appLanguage}
            clientConfig={readyConfig}
            preferences={preferences}
            preferencesLoaded={preferencesLoaded}
            onUpdatePreferences={setPreferences}
            bootedFromCache={bootedFromCache}
            onSignedInChange={handleSignedInChange}
          />
        </PrivyProvider>
        {compatibilityStale ? (
          <StaleSettingsBanner onRetry={() => void refreshCompatibility(true)} />
        ) : null}
        </View>
      ) : null}
      <DirectionSwitchCover />
    </AppThemeProvider>
    </KeyboardProvider>
  );
}

/*
 * Sentry's error boundary over the root: React Native has none, so a render
 * error would otherwise blank the app with nothing reported. Keep it as the
 * default export.
 */
export default wrapRoot(App);

const createStyles = (palette: Palette, shadows: ReturnType<typeof getShadows>, isDark: boolean) =>
  StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: palette.background,
    paddingBottom: Platform.OS === "android" ? spacing.sm : 0,
  },
  // Applied when the chat stack is up. On Android the shell adds its own bottom
  // padding to sit above the nav bar; the chat composer provides its own, so the
  // shell's would double it and leave a gap under the keyboard.
  safeFullscreen: {
    paddingBottom: 0,
  },
  flex: {
    flex: 1,
  },
  topBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: palette.background,
  },
  topOrbLarge: {
    position: "absolute",
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: isDark ? "rgba(239,109,102,0.12)" : "rgba(239,109,102,0.07)",
    top: -90,
    right: -20,
  },
  topOrbSmall: {
    position: "absolute",
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: isDark ? "rgba(239,109,102,0.08)" : "rgba(239,109,102,0.05)",
    top: 60,
    left: -40,
  },
  // Clears the corner the dismiss occupies. Without it a title's last line
  // runs under the control, and on a one-line entry the chevron sits under it
  // too — two tap targets in the same few pixels, one of which discards what
  // the other opens.
  topBadge: {
    position: "absolute",
    top: -3,
    right: -3,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.danger,
    borderWidth: 1.5,
    borderColor: palette.background,
  },
  topBadgeText: {
    color: palette.white,
    fontSize: 10,
    fontWeight: "800",
  },
  // Above everything in the shell, the chat stack included — see the note
  // where it is rendered. Zero height, so it takes no room in the layout.
  bannerAnchor: {
    height: 0,
    zIndex: 90,
    elevation: 90,
  },
  topBar: {
    // Above the tab content that follows it in the tree.
    zIndex: 30,
    paddingHorizontal: spacing.lg,
    paddingTop: 6,
    // ── Why this is 12 and not 6 ─────────────────────────────────────────────
    //
    // This is the other half of the "crowded at the top" fix. Every screen sets
    // its own small top padding, and the visible gap between the title and the
    // first card is the sum of that and this — two tight values, which on a
    // device with a tall status area reads as the content being jammed under
    // the heading.
    //
    // Raising it here rather than on each screen is deliberate: the complaint
    // was about several screens, the cause is shared, and bumping ten screens
    // individually would leave the eleventh wrong. Screens with their own
    // reason to sit tighter still override it.
    paddingBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
  },
  topTitleWrap: {
    flex: 1,
    gap: 4,
  },
  brandKicker: {
    color: palette.primaryStrong,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  brand: {
    color: palette.primaryStrong,
    fontSize: 30,
    fontWeight: "800",
    letterSpacing: 0,
  },
  topActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonActive: {
    backgroundColor: palette.primarySoft,
  },
  contentShell: {
    flex: 1,
    backgroundColor: palette.background,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    overflow: "hidden",
  },
  // Above the top bar and the tab content, and deliberately TRANSPARENT.
  //
  // The opacity belongs to the sliding screen, not to this container: each
  // screen in the stack paints its own background. Giving the container one
  // would cover the inbox the moment the chat mounted, which is the thing this
  // overlay exists to avoid — the slide would still happen, over a blank panel.
  chatStackOverlay: {
    // Over the top bar's 30, which it now covers rather than replaces.
    zIndex: 40,
  },
  chromeStack: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  walletPaneStack: {
    flex: 1,
  },
  walletPaneBase: {
    flex: 1,
  },
  walletPaneOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: palette.background,
  },
  toastCard: {
    position: "absolute",
    left: spacing.lg,
    right: spacing.lg,
    bottom: Platform.OS === "android" ? 112 : 100,
    borderRadius: radii.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    ...shadows.card,
    // Above the dock (20) and the chat stack's overlay (40). The overlay sits
    // inside chromeStack, but chromeStack is layout-only, so Fabric flattens
    // it and the overlay's 40 competes with this directly: at 30, every toast
    // raised from a chat, a contact or a group's details was drawn under the
    // screen that raised it, and only appeared once that screen was closed.
    // After the shadow spread, which carries an elevation of its own.
    zIndex: 50,
    elevation: 50,
  },
  toastCardInfo: {
    backgroundColor: palette.surface,
    borderColor: palette.primary,
  },
  toastCardSuccess: {
    backgroundColor: palette.surface,
    borderColor: palette.success,
  },
  toastCardError: {
    backgroundColor: palette.surface,
    borderColor: palette.danger,
  },
  toastText: {
    color: palette.text,
    fontWeight: "800",
    textAlign: "center",
  },
  errorScroll: {
    alignSelf: "stretch",
    maxHeight: 200,
  },
  errorScrollContent: {
    paddingVertical: 2,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
    gap: 12,
  },
  stateText: {
    color: palette.textMuted,
    textAlign: "center",
  },
  stateTitle: {
    color: palette.primaryStrong,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  errorText: {
    color: palette.danger,
    textAlign: "center",
    lineHeight: 20,
  },
  connectionStateCard: {
    width: "100%",
    maxWidth: 320,
    maxHeight: "86%",
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
  },
  loginConnectionStateCard: {
    width: "100%",
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    alignItems: "center",
    gap: spacing.xs,
  },
  connectionStateIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    alignItems: "center",
    justifyContent: "center",
  },
  connectionStateTitle: {
    color: palette.primaryStrong,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  connectionStateBody: {
    color: palette.textMuted,
    textAlign: "center",
    lineHeight: 21,
  },
  connectionStateButton: {
    minWidth: 160,
    paddingHorizontal: spacing.lg,
    paddingVertical: 14,
    borderRadius: radii.pill,
    backgroundColor: palette.primaryStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  connectionStateButtonText: {
    color: palette.white,
    fontWeight: "800",
    fontSize: 15,
  },
  connectionStateLogoutText: {
    color: palette.textMuted,
    fontWeight: "700",
    fontSize: 14,
    marginTop: 14,
    textDecorationLine: "underline",
  },
  bottomDockHidden: {
    opacity: 0,
  },
  bottomDockShell: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: Platform.OS === "ios" ? -spacing.xl : 0,
    zIndex: 20,
    elevation: 20,
    paddingHorizontal: spacing.lg,
    // Lifts the whole dock: just enough headroom for the raised centre button
    // (it breaks 10pt above the dock's edge, and the bubble rises 11pt) and the
    // rest of the room given back below.
    paddingTop: Platform.OS === "android" ? 14 : 12,
    paddingBottom: Platform.OS === "android" ? spacing.xl + 2 : spacing.xl + 34,
    backgroundColor: "transparent",
    overflow: "hidden",
  },
  bottomDockShellBackdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  bottomDockLiquidLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: isDark ? "rgba(16,22,27,0.22)" : "rgba(255,255,255,0.26)",
    borderTopWidth: 1,
    borderTopColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.64)",
  },
  bottomDock: {
    position: "relative",
    flexDirection: "row",
    paddingTop: 10,
    paddingHorizontal: 6,
    paddingBottom: 5,
    borderRadius: radii.lg,
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.border,
    // Not hidden: the raised centre button is meant to break the top edge, and
    // clipping it was cutting the wallet icon in half.
    overflow: "visible",
    ...shadows.card,
  },
  // Same shape as the header bell's badge, ringed in the dock's own surface
  // rather than the page background it sits on.
  dockBadge: {
    position: "absolute",
    top: -4,
    right: -8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.danger,
    borderWidth: 1.5,
    borderColor: palette.surface,
  },
  dockBadgeText: {
    color: palette.white,
    fontSize: 9,
    fontWeight: "800",
  },
  bottomDockGlassLayer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "transparent",
  },
  bottomDockGlassSheen: {
    position: "absolute",
    left: 10,
    right: 10,
    top: 0,
    height: 24,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    backgroundColor: "transparent",
  },
  bottomTab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radii.md,
    paddingVertical: 10,
    gap: 4,
  },
  bottomTabActive: {
    backgroundColor: palette.primarySoft,
  },
  dockTab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-start",
    // The dock's top padding is larger than its bottom to clear the raised
    // centre button, which left the icon riding high against the indicator
    // behind it. This puts the icon back on the indicator's centre line.
    paddingTop: 8,
    gap: 4,
  },
  // Sits behind the tabs and slides between them; the morph to a circle is
  // driven by proximity to the raised centre button.
  dockBubble: {
    position: "absolute",
    left: 0,
    backgroundColor: palette.primarySoft,
    borderWidth: 1,
    borderColor: palette.primary,
  },
  dockCenterButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -20,
    borderWidth: 4,
    borderColor: palette.surface,
    shadowColor: palette.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  bottomTabText: {
    color: palette.textMuted,
    fontWeight: "800",
    fontSize: 9,
    letterSpacing: -0.15,
    // Stretched and centred rather than sized to its content, so
    // adjustsFontSizeToFit has a width to shrink against — against content
    // width there is nothing to fit and the label just grows.
    alignSelf: "stretch",
    textAlign: "center",
    // Clear of the indicator's rounded ends. The bubble is BUBBLE_PAD narrower
    // than the slot, so a label filling the slot touches its corners: this is
    // the inset that keeps "Participate" inside the highlight instead of
    // running onto its edges.
    paddingHorizontal: 5,
    // Android adds its own vertical padding inside the line box, which here
    // reads as the label sitting low in the indicator.
    includeFontPadding: false,
  },
  bottomTabTextActive: {
    color: palette.primaryStrong,
  },
  loginWrap: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingVertical: spacing.xl,
    gap: spacing.md,
  },
  loginScrollContent: {
    flexGrow: 1,
  },
  loginBrand: {
    color: palette.primaryStrong,
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1,
  },
  loginTitle: {
    color: palette.primaryStrong,
    fontSize: 38,
    fontWeight: "800",
    lineHeight: 42,
  },
  loginBody: {
    color: palette.textMuted,
    lineHeight: 22,
    maxWidth: 340,
  },
  loginNotice: {
    color: palette.primaryStrong,
    lineHeight: 20,
    fontWeight: "700",
    maxWidth: 360,
  },
  loginPolicyLinks: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loginPolicyLinkText: {
    color: palette.primaryStrong,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  loginPolicyLinkDivider: {
    color: palette.textMuted,
    fontSize: 12,
  },
  deletedAccountNotice: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.primary,
    backgroundColor: palette.primarySoft,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  deletedAccountNoticeText: {
    color: palette.primaryStrong,
    lineHeight: 20,
    fontWeight: "700",
  },
  loginInput: {
    backgroundColor: palette.surface,
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: palette.border,
    color: palette.text,
    fontSize: 16,
  },
  loginCodePrompt: {
    color: palette.textMuted,
    lineHeight: 21,
    maxWidth: 360,
  },
  loginCodeInputWrap: {
    width: "100%",
    maxWidth: 360,
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    position: "relative",
  },
  loginCodeCell: {
    flex: 1,
    maxWidth: 48,
    aspectRatio: 1,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  loginCodeCellActive: {
    borderColor: palette.primary,
    backgroundColor: palette.primarySoft,
  },
  loginCodeCellText: {
    color: palette.text,
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  loginCodeHiddenInput: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0,
    color: "transparent",
  },
  loginOptionButton: {
    marginTop: spacing.sm,
    width: "100%",
    maxWidth: 360,
    minHeight: 58,
    alignSelf: "stretch",
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  loginOptionButtonLight: {
    backgroundColor: palette.surface,
    borderColor: palette.surface,
  },
  loginOptionButtonOutline: {
    backgroundColor: "transparent",
    borderColor: palette.border,
  },
  loginOptionButtonDark: {
    backgroundColor: "#111111",
    borderColor: "#111111",
  },
  loginOptionContent: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  loginOptionIconSlot: {
    width: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  loginOptionButtonText: {
    flex: 1,
    color: palette.text,
    fontWeight: "800",
    fontSize: 16,
    textAlign: "center",
  },
  loginOptionOutlineText: {
    flex: 1,
    color: palette.primaryStrong,
    fontWeight: "800",
    fontSize: 16,
    textAlign: "center",
  },
  loginOptionButtonTextDark: {
    flex: 1,
    color: palette.white,
    fontWeight: "800",
    fontSize: 16,
    textAlign: "center",
  },
  loginButton: {
    marginTop: spacing.sm,
    backgroundColor: palette.surface,
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    paddingVertical: 16,
    minWidth: 240,
    alignItems: "center",
    justifyContent: "center",
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: palette.text,
    fontWeight: "800",
    fontSize: 16,
  },
  loginSecondaryButton: {
    borderRadius: radii.pill,
    paddingHorizontal: 22,
    paddingVertical: 16,
    minWidth: 240,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: "transparent",
  },
  loginSecondaryButtonText: {
    color: palette.primaryStrong,
    fontWeight: "800",
    fontSize: 15,
  },
  loginTertiaryButton: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  loginTertiaryButtonText: {
    color: palette.textMuted,
    fontWeight: "700",
  },
  policyScreenScrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  policyCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  policyCheckboxRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  policyCheckbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  policyCheckboxChecked: {
    borderColor: palette.primaryStrong,
    backgroundColor: palette.primaryStrong,
  },
  policyCheckboxText: {
    flex: 1,
    color: palette.text,
    lineHeight: 22,
  },
  policyLinkRow: {
    paddingLeft: 36,
  },
  policyInlineLink: {
    color: palette.primaryStrong,
    fontWeight: "700",
    textDecorationLine: "underline",
  },
  sendingOverlay: {
    flex: 1,
    backgroundColor: palette.overlay,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  sendingCard: {
    width: "100%",
    maxWidth: 320,
    backgroundColor: palette.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.primary,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.sm,
    ...shadows.card,
  },
  sendingTitle: {
    color: palette.primaryStrong,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  sendingText: {
    color: palette.textMuted,
    textAlign: "center",
    lineHeight: 20,
  },
  dismissButton: {
    marginTop: spacing.xs,
    minWidth: 140,
    paddingHorizontal: spacing.lg,
    paddingVertical: 12,
    borderRadius: radii.pill,
    backgroundColor: palette.primaryStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  dismissButtonText: {
    color: palette.white,
    fontWeight: "800",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: palette.overlay,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  walletChooserCard: {
    backgroundColor: palette.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.primary,
    padding: spacing.lg,
    maxHeight: "72%",
    ...shadows.card,
  },
  moreMenuCard: {
    backgroundColor: palette.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: palette.primary,
    padding: spacing.lg,
    gap: spacing.lg,
    ...shadows.card,
  },
  moreMenuHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  moreMenuHeaderCopy: {
    flex: 1,
    gap: 4,
  },
  moreMenuTitle: {
    color: palette.primaryStrong,
    fontSize: 24,
    fontWeight: "800",
  },
  moreMenuSubtitle: {
    color: palette.textMuted,
    marginTop: 4,
  },
  moreMenuList: {
    gap: spacing.sm,
  },
  moreMenuItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    padding: spacing.md,
  },
  moreMenuItemActive: {
    borderColor: palette.primary,
    backgroundColor: palette.primarySoft,
  },
  moreMenuCopy: {
    flex: 1,
    gap: 4,
  },
  moreMenuLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  moreMenuBody: {
    color: palette.textMuted,
    lineHeight: 18,
  },
  merchantExitCard: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    padding: spacing.md,
    gap: spacing.sm,
  },
  merchantExitTitle: {
    color: palette.text,
    fontSize: 18,
    fontWeight: "800",
  },
  merchantExitBody: {
    color: palette.textMuted,
    lineHeight: 20,
  },
  merchantExitError: {
    color: palette.danger,
    lineHeight: 20,
    fontWeight: "700",
  },
  merchantExitSignOut: {
    color: palette.textMuted,
    textAlign: "center",
    fontWeight: "700",
    paddingVertical: spacing.xs,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  walletChooserHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.md,
  },
  walletChooserHeaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  walletChooserTitle: {
    color: palette.primaryStrong,
    fontSize: 24,
    fontWeight: "800",
  },
  walletChooserClose: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: palette.primary,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.surface,
  },
  walletChooserList: {
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xs,
  },
  walletChooserOption: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surfaceMuted,
    padding: spacing.md,
    gap: 8,
  },
  walletChooserOptionActive: {
    borderColor: palette.primary,
    backgroundColor: palette.primarySoft,
  },
  walletChooserOptionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  walletChooserOptionTitle: {
    color: palette.text,
    fontSize: 15,
    fontWeight: "800",
  },
  walletChooserActiveBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.primaryStrong,
  },
  walletChooserBalance: {
    color: palette.text,
    fontWeight: "800",
    fontSize: 18,
  },
  walletChooserAddress: {
    color: palette.textMuted,
    fontSize: 13,
    fontFamily: "Courier",
  },
});
