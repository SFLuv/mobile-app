import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";

import type { AppNotificationAction } from "../types/app";

const STORAGE_KEY = "sfluv-wallet:notification-inbox";
const MAX_ITEMS = 50;

/**
 * Where a notification points. Used both to route a tap and to recognise that
 * the user has already gone there under their own steam, at which point the
 * notification has served its purpose and should disappear.
 */
export type NotificationTarget =
  /** signWaivers: open straight into signing what the event now asks for. */
  | { kind: "volunteer-event"; eventId: string; signWaivers?: boolean }
  | { kind: "volunteer" }
  | { kind: "improver" }
  // Tax is not a role, so it cannot route to a role panel: a merchant, a
  // volunteer and an improver can all owe a W-9. It opens the wallet, which
  // every signed-in user can reach.
  | { kind: "tax" }
  // A payment push carries its transaction, which Activity then opens.
  | { kind: "activity"; txHash?: string }
  // A direct message, opened at its thread. `messageId` is the message the push
  // was about, so the thread can tell whether what it has cached is current;
  // `title` is the push's own title, painted in the header before the thread
  // has loaded.
  | { kind: "conversation"; conversationId: number; messageId?: number; title?: string }
  // Something about the person's own Bulletin activity (e.g. moderation).
  | { kind: "bulletin" }
  // An arbitrary link, chosen by the server. Nothing in the app can be built
  // to know these ahead of time — a partner's signup page, a form we do not
  // host — which is why the destination travels with the notification.
  | { kind: "url"; url: string }
  | { kind: "none" };

/**
 * Maps a destination chosen by the server onto one this build knows how to
 * reach. Anything unrecognised becomes "none" and the notification renders as
 * plain text: dropping someone on the wrong screen is worse than nowhere, and
 * it lets the server add destinations without waiting for an app release.
 */
export function targetFromAction(
  action: AppNotificationAction | null | undefined,
): NotificationTarget {
  if (!action) {
    return { kind: "none" };
  }
  switch (action.kind) {
    case "tax":
    case "improver":
    case "volunteer":
      return { kind: action.kind };
    case "volunteer-event":
      return { kind: "volunteer-event", eventId: action.eventId };
    case "url":
      return { kind: "url", url: action.url };
    default:
      return { kind: "none" };
  }
}

export type InboxNotification = {
  id: string;
  title: string;
  body: string;
  receivedAt: number;
  target: NotificationTarget;
  /** Tray identifier, when this arrived as a real push we can dismiss. */
  presentedId?: string;
};

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/**
 * Derives the destination from a push payload. Unknown types still produce an
 * inbox entry — they just have nowhere to send the user — so a new server-side
 * notification kind is never silently dropped.
 */
export function targetFromData(data: Record<string, unknown> | undefined): NotificationTarget {
  const type = asString(data?.type);
  const eventId = asString(data?.event_id);

  // "Sign the waiver for …": land on the signing sheet, not just the event.
  if (type === "volunteer_event_waivers" && eventId) {
    return { kind: "volunteer-event", eventId, signWaivers: true };
  }
  if (type.startsWith("volunteer_event_")) {
    return eventId ? { kind: "volunteer-event", eventId } : { kind: "volunteer" };
  }
  if (type.startsWith("workflow_") || type.startsWith("improver_")) {
    return { kind: "improver" };
  }
  if (type.startsWith("w9_") || type.startsWith("tax_")) {
    return { kind: "tax" };
  }
  if (type === "transaction" || type === "wallet_activity" || type === "reward") {
    const txHash = asString(data?.hash);
    return txHash ? { kind: "activity", txHash } : { kind: "activity" };
  }
  if (type === "bulletin_message") {
    const conversationId = Number(asString(data?.conversation_id));
    const messageId = Number(asString(data?.message_id));
    return Number.isFinite(conversationId) && conversationId > 0
      ? {
          kind: "conversation",
          conversationId,
          ...(Number.isFinite(messageId) && messageId > 0 ? { messageId } : {}),
        }
      : { kind: "bulletin" };
  }
  if (type.startsWith("bulletin_")) {
    return { kind: "bulletin" };
  }
  return { kind: "none" };
}

export function targetsMatch(left: NotificationTarget, right: NotificationTarget): boolean {
  if (left.kind !== right.kind) {
    return false;
  }
  if (left.kind === "volunteer-event" && right.kind === "volunteer-event") {
    return left.eventId === right.eventId;
  }
  if (left.kind === "conversation" && right.kind === "conversation") {
    return left.conversationId === right.conversationId;
  }
  return true;
}

function contentToItem(
  id: string,
  content: Notifications.NotificationContent,
  receivedAt: number,
  presentedId?: string,
): InboxNotification {
  const data = (content.data ?? {}) as Record<string, unknown>;
  return {
    id,
    title: asString(content.title) || "SFLuv",
    body: asString(content.body),
    receivedAt,
    target: targetFromData(data),
    presentedId,
  };
}

/**
 * Clears every notification the OS is holding about one conversation, whether
 * or not this list has heard of it.
 *
 * Opening a chat used to clear only the entries in this list. Pushes that
 * arrived while the app was in the background join it when the tray is re-read
 * on the return to the foreground, and that read usually finished after the
 * chat it was opened from had already cleared — so one or two of a chat's
 * notifications went and the rest stayed on the lock screen. This asks the OS
 * directly, so there is no race to lose.
 */
export async function dismissConversationFromTray(conversationId: number): Promise<void> {
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((notification) => {
          const target = targetFromData((notification.request.content.data ?? {}) as Record<string, unknown>);
          return target.kind === "conversation" && target.conversationId === conversationId;
        })
        .map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {})),
    );
  } catch {
    // The tray could not be read; the list's own copy is cleared regardless.
  }
}

/**
 * Clears one handled team notification from the OS tray.
 *
 * Matched on the notification's internal id where the push carried one, and on
 * its alert key otherwise: a condition that comes back gets a new id under the
 * same key, and the key alone would clear the new one with the old.
 */
export async function dismissTeamNotificationFromTray(alertKey: string, internalId?: string): Promise<void> {
  if (!alertKey && !internalId) {
    return;
  }
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((notification) => {
          const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
          const id = typeof data.internal_id === "string" ? data.internal_id : "";
          if (internalId && id) {
            return id === internalId;
          }
          return Boolean(alertKey) && data.alert_key === alertKey;
        })
        .map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {})),
    );
  } catch {
    // The tray could not be read. The next time the app comes forward, the
    // reconcile below catches it.
  }
}

/**
 * Clears every team notification from the OS tray that is no longer live, by
 * the feed the app has just fetched. The fallback for a handled notification
 * whose silent push never arrived: iOS rations those.
 *
 * Only notifications older than the fetch are judged, so one that arrived
 * while the feed was loading is not taken for handled.
 */
export async function dismissSettledTeamNotifications(liveInternalIds: Set<number>, fetchedAt: number): Promise<void> {
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    await Promise.all(
      presented
        .filter((notification) => {
          const data = (notification.request.content.data ?? {}) as Record<string, unknown>;
          if (typeof data.type !== "string" || !data.type.startsWith("internal_")) {
            return false;
          }
          const id = Number(data.internal_id);
          const at = notification.date ? Number(notification.date) : 0;
          return Number.isFinite(id) && id > 0 && !liveInternalIds.has(id) && at > 0 && at < fetchedAt;
        })
        .map((notification) => Notifications.dismissNotificationAsync(notification.request.identifier).catch(() => {})),
    );
  } catch {
    // Nothing to do: the tray could not be read.
  }
}

/**
 * Finds what a silent "clear this" push asks to clear, wherever the platform
 * put it. A background task receives the push in a different wrapper on iOS
 * and on Android, and Android sometimes as a JSON string, so this looks for
 * the keys rather than trusting one shape.
 */
export function dismissalFromPayload(payload: unknown): { alertKey: string; internalId: string } | null {
  const seen = new Set<unknown>();
  const visit = (value: unknown, depth: number): { alertKey: string; internalId: string } | null => {
    if (depth > 6 || value === null || value === undefined || seen.has(value)) {
      return null;
    }
    if (typeof value === "string") {
      if (!value.includes("dismiss_alert_key")) {
        return null;
      }
      try {
        return visit(JSON.parse(value), depth + 1);
      } catch {
        return null;
      }
    }
    if (typeof value !== "object") {
      return null;
    }
    seen.add(value);
    const record = value as Record<string, unknown>;
    if (typeof record.dismiss_alert_key === "string" && record.dismiss_alert_key) {
      return {
        alertKey: record.dismiss_alert_key,
        internalId: typeof record.dismiss_internal_id === "string" ? record.dismiss_internal_id : "",
      };
    }
    for (const child of Object.values(record)) {
      const found = visit(child, depth + 1);
      if (found) {
        return found;
      }
    }
    return null;
  };
  return visit(payload, 0);
}

export function itemFromNotification(notification: Notifications.Notification): InboxNotification {
  const identifier = notification.request.identifier;
  const receivedAt = notification.date ? Number(notification.date) : Date.now();
  return contentToItem(identifier, notification.request.content, receivedAt, identifier);
}

export async function loadStoredInbox(): Promise<InboxNotification[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as InboxNotification[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export async function persistInbox(items: InboxNotification[]): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
  } catch {
    // A notification list is not worth surfacing a storage failure for.
  }
}

/**
 * Notifications delivered while the app was closed never reach a listener, so
 * the tray is read directly and merged in. Anything already known keeps its
 * stored copy.
 */
export async function readPresentedNotifications(): Promise<InboxNotification[]> {
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    return presented.map((notification) => itemFromNotification(notification));
  } catch {
    return [];
  }
}

export function mergeInbox(
  existing: InboxNotification[],
  incoming: InboxNotification[],
): InboxNotification[] {
  const byId = new Map<string, InboxNotification>();
  for (const item of [...incoming, ...existing]) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values())
    .sort((left, right) => right.receivedAt - left.receivedAt)
    .slice(0, MAX_ITEMS);
}

/** Clears the matching entry from the OS tray so both surfaces agree. */
export async function dismissFromTray(item: InboxNotification): Promise<void> {
  if (!item.presentedId) {
    return;
  }
  try {
    await Notifications.dismissNotificationAsync(item.presentedId);
  } catch {
    // Already gone, or the platform declined — nothing to recover here.
  }
}
