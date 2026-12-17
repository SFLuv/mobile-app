import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableWithoutFeedback,
  View,
  useWindowDimensions,
} from "react-native";
import { Text } from "../components/AppText";
import Constants from "expo-constants";
import { CameraView } from "expo-camera";
import { useTranslation } from "react-i18next";
import { Ionicons } from "@expo/vector-icons";
import { ethers } from "ethers";
import { ScannerCornerGuide } from "../components/ScannerCornerGuide";
import { SegmentedTabs } from "../components/SegmentedTabs";
import { ThemedActivityIndicator } from "../components/ThemedActivityIndicator";
import { useCurrentLocation } from "../hooks/useCurrentLocation";
import { PaymentUnconfirmedError } from "../services/paymentErrors";
import { AmountUnit, SendResult } from "../services/smartWallet";
import type { AppBackendClient } from "../services/appBackend";
import { AppClientConfig, AppContact, AppLocation, AppWalletOwnerLookup } from "../types/app";
import { SendFlowEntryMode } from "../types/preferences";
import { Palette, getShadows, radii, spacing, useAppTheme } from "../theme";
import { formatDistanceLabel, locationDistanceMeters, sortLocationsByProximity } from "../utils/location";
import { parseSendTarget, parseSfluvUniversalLink, SendTarget, SfluvUniversalLink } from "../utils/universalLinks";
import { triggerClickHaptic } from "../utils/haptics";
import { openPhoneSettings, useCameraAccess } from "../utils/phonePermissions";
import { t } from "../i18n";
import { dirIcon, dirSign } from "../i18n/direction";

// How close someone must be to a merchant in setup for the payment screen to
// offer it. Wide enough for indoor GPS drift, narrow enough that it is only
// offered to someone at or right outside the shop.
const SETUP_MERCHANT_RADIUS_METERS = 75;

type RecipientKind = "contact" | "merchant" | "payment-link";
type SendStep = "recipient" | "amount";
type SendPhase = "editing" | "sending" | "success" | "failure" | "unconfirmed";
type TipChoice = "10" | "15" | "20" | "custom";
type RecipientEntryMode = SendFlowEntryMode;

type SendLayoutMode = "regular" | "compact" | "dense";

type RecipientSuggestion = {
  key: string;
  kind: RecipientKind;
  label: string;
  address: string;
  subtitle?: string;
  tipToAddress?: string;
};

type TipTarget = {
  merchantName: string;
  tipToAddress: string;
};

type SendAttempt = {
  recipient: string;
  recipientLabel: string;
  amountLabel: string;
  amountRaw: ethers.BigNumber;
  tipTarget: TipTarget | null;
  remainingBalanceRaw: ethers.BigNumber | null;
};

type Props = {
  clientConfig: AppClientConfig;
  contacts: AppContact[];
  merchants: AppLocation[];
  availableBalance: string;
  backendClient?: AppBackendClient | null;
  hapticsEnabled: boolean;
  defaultEntryMode: RecipientEntryMode;
  onPrepareSend: (
    recipient: string,
    amount: string,
    amountUnit: AmountUnit,
    memo: string,
  ) => Promise<SendResult>;
  draft?: {
    recipient: string;
    amount?: string;
    memo?: string;
    tipToAddress?: string;
    source?: SendTarget["source"];
    recipientLabel?: string;
    recipientKind?: RecipientKind;
  } | null;
  onDraftApplied?: () => void;
  onOpenUniversalLink?: (link: SfluvUniversalLink) => void;
  onNavigationSwipeEnabledChange?: (enabled: boolean) => void;
  onCompleteFlow?: () => void;
  onExitFlow?: () => void;
};

function shortAddress(address: string): string {
  if (address.length <= 16) {
    return address;
  }
  return `${address.slice(0, 8)}...${address.slice(-6)}`;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length === 0) {
    return "?";
  }
  return parts.map((part) => part[0]?.toUpperCase() ?? "").join("");
}

function sanitizeTokenInput(value: string, tokenDecimals: number): string {
  const cleaned = value.replace(/[^\d.]/g, "");
  const dotIndex = cleaned.indexOf(".");
  const whole = (dotIndex >= 0 ? cleaned.slice(0, dotIndex) : cleaned).replace(/^0+(?=\d)/, "");
  const normalizedWhole = whole || (cleaned.startsWith(".") ? "0" : "");
  if (dotIndex < 0) {
    return normalizedWhole;
  }
  const fraction = cleaned
    .slice(dotIndex + 1)
    .replace(/\./g, "")
    .slice(0, tokenDecimals);
  return `${normalizedWhole}.${fraction}`;
}

function appendAmountCharacter(current: string, character: string, tokenDecimals: number): string {
  if (character === ".") {
    if (current.includes(".")) {
      return current;
    }
    return current ? `${current}.` : "0.";
  }
  if (!/^\d$/.test(character)) {
    return current;
  }
  if (current === "0") {
    return character;
  }
  return sanitizeTokenInput(`${current}${character}`, tokenDecimals);
}

function removeAmountCharacter(current: string): string {
  if (!current) {
    return "";
  }
  const next = current.slice(0, -1);
  if (next === "0") {
    return "";
  }
  return next;
}

function parseTokenAmount(value: string, tokenDecimals: number): ethers.BigNumber | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  try {
    return ethers.utils.parseUnits(trimmed, tokenDecimals);
  } catch {
    return null;
  }
}

function formatTokenAmount(value: ethers.BigNumberish, tokenDecimals: number, maxDecimals = 4): string {
  const formatted = ethers.utils.formatUnits(value, tokenDecimals);
  const [whole, fraction = ""] = formatted.split(".");
  const trimmed = fraction.replace(/0+$/, "");
  if (!trimmed) {
    return whole;
  }
  return `${whole}.${trimmed.slice(0, maxDecimals)}`;
}

function formatBalanceText(rawBalance: string, tokenDecimals: number, tokenSymbol: string): string {
  const normalized = rawBalance.trim();
  if (!normalized || normalized === "...") {
    return t("send.balance", { amount: "...", symbol: tokenSymbol });
  }
  try {
    return t("send.balance", {
      amount: sanitizeTokenInput(formatTokenAmount(ethers.utils.parseUnits(normalized, tokenDecimals), tokenDecimals, 2), tokenDecimals) || "0",
      symbol: tokenSymbol,
    });
  } catch {
    return t("send.balance", { amount: normalized, symbol: tokenSymbol });
  }
}

function formatTargetAmount(target: SendTarget, tokenDecimals: number): string {
  if (!target.amount) {
    return "";
  }
  if (target.amountUnit === "wei") {
    try {
      return sanitizeTokenInput(ethers.utils.formatUnits(target.amount, tokenDecimals), tokenDecimals);
    } catch {
      return "";
    }
  }
  return sanitizeTokenInput(target.amount, tokenDecimals);
}

function SwipeToSend({
  disabled,
  loading,
  label,
  onComplete,
  layoutMode = "regular",
}: {
  disabled: boolean;
  loading: boolean;
  label: string;
  onComplete: () => void;
  layoutMode?: SendLayoutMode;
}) {
  const { palette, shadows } = useAppTheme();
  const { t } = useTranslation();
  const styles = useMemo(() => createStyles(palette, shadows, layoutMode), [layoutMode, palette, shadows]);
  const translateX = useRef(new Animated.Value(0)).current;
  const [trackWidth, setTrackWidth] = useState(0);
  const thumbSize = layoutMode === "dense" ? 48 : layoutMode === "compact" ? 54 : 58;
  const swipeDistance = Math.max(trackWidth - thumbSize - 8, 0);

  useEffect(() => {
    if (!loading) {
      Animated.spring(translateX, {
        toValue: 0,
        useNativeDriver: true,
        speed: 18,
        bounciness: 0,
      }).start();
    }
  }, [loading, translateX]);

  const resetSwipe = useCallback(() => {
    Animated.spring(translateX, {
      toValue: 0,
      useNativeDriver: true,
      speed: 18,
      bounciness: 0,
    }).start();
  }, [translateX]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled && !loading && swipeDistance > 0,
        onMoveShouldSetPanResponder: (_, gesture) =>
          !disabled && !loading && swipeDistance > 0 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderMove: (_, gesture) => {
          translateX.setValue(Math.max(0, Math.min(gesture.dx * dirSign(), swipeDistance)));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx * dirSign() >= swipeDistance * 0.72) {
            Animated.timing(translateX, {
              toValue: swipeDistance,
              duration: 120,
              useNativeDriver: true,
            }).start(({ finished }) => {
              if (finished) {
                onComplete();
              }
            });
            return;
          }
          resetSwipe();
        },
        onPanResponderTerminate: resetSwipe,
      }),
    [disabled, loading, onComplete, resetSwipe, swipeDistance, translateX],
  );

  return (
    <View
      style={[styles.swipeTrack, disabled ? styles.swipeTrackDisabled : undefined]}
      onLayout={(event) => {
        setTrackWidth(event.nativeEvent.layout.width);
      }}
    >
      <Text style={[styles.swipeTrackText, disabled ? styles.swipeTrackTextDisabled : undefined]}>
        {loading ? t("send.sending") : label}
      </Text>
      <Animated.View
        style={[
          styles.swipeThumb,
          {
            transform: [{ translateX: Animated.multiply(translateX, dirSign()) }],
          },
          disabled ? styles.swipeThumbDisabled : undefined,
        ]}
        {...panResponder.panHandlers}
      >
        {loading ? (
          <ThemedActivityIndicator size="small" color={palette.primaryStrong} />
        ) : (
          <Ionicons name={dirIcon("arrow-forward")} size={18} color={palette.primaryStrong} />
        )}
      </Animated.View>
    </View>
  );
}

function NumberPad({
  onDigit,
  onDecimal,
  onBackspace,
  layoutMode = "regular",
}: {
  onDigit: (digit: string) => void;
  onDecimal: () => void;
  onBackspace: () => void;
  layoutMode?: SendLayoutMode;
}) {
  const { palette, shadows } = useAppTheme();
  const styles = useMemo(() => createStyles(palette, shadows, layoutMode), [layoutMode, palette, shadows]);

  const rows = [
    ["1", "2", "3"],
    ["4", "5", "6"],
    ["7", "8", "9"],
    [".", "0", "backspace"],
  ];

  return (
    <View style={styles.keypad}>
      {rows.map((row, rowIndex) => (
        <View key={`row-${rowIndex}`} style={styles.keypadRow}>
          {row.map((key) => {
            const isAction = key === "backspace";
            return (
              <Pressable
                key={key}
                style={[styles.keypadKey, isAction ? styles.keypadKeyAction : undefined]}
                onPress={() => {
                  if (key === "backspace") {
                    onBackspace();
                    return;
                  }
                  if (key === ".") {
                    onDecimal();
                    return;
                  }
                  onDigit(key);
                }}
              >
                {key === "backspace" ? (
                  <Ionicons name="backspace-outline" size={22} color={palette.primaryStrong} />
                ) : (
                  <Text style={styles.keypadKeyText}>{key}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

export function SendScreen({
  clientConfig,
  contacts,
  merchants,
  availableBalance,
  backendClient,
  hapticsEnabled,
  defaultEntryMode,
  onPrepareSend,
  draft,
  onDraftApplied,
  onOpenUniversalLink,
  onNavigationSwipeEnabledChange,
  onCompleteFlow,
  onExitFlow,
}: Props) {
  const { palette, shadows } = useAppTheme();
  const { height: windowHeight } = useWindowDimensions();
  const layoutMode: SendLayoutMode = windowHeight < 680 ? "dense" : windowHeight < 760 ? "compact" : "regular";
  const styles = useMemo(() => createStyles(palette, shadows, layoutMode), [layoutMode, palette, shadows]);
  const noteInputRef = useRef<TextInput | null>(null);
  const resultIconScale = useRef(new Animated.Value(0.84)).current;
  const resultIconOpacity = useRef(new Animated.Value(0)).current;
  const tipExitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tipSubmissionLockedRef = useRef(false);

  const [step, setStep] = useState<SendStep>("recipient");
  const [phase, setPhase] = useState<SendPhase>("editing");
  const [entryMode, setEntryMode] = useState<RecipientEntryMode>(defaultEntryMode);
  const [recipientInput, setRecipientInput] = useState("");
  const [activeTarget, setActiveTarget] = useState<SendTarget | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [memoInput, setMemoInput] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [scanLocked, setScanLocked] = useState(false);
  const [recipientLookup, setRecipientLookup] = useState<AppWalletOwnerLookup | null>(null);
  const [draftRecipient, setDraftRecipient] = useState<RecipientSuggestion | null>(null);
  const [resultAttempt, setResultAttempt] = useState<SendAttempt | null>(null);
  const [tipChoice, setTipChoice] = useState<TipChoice | null>(null);
  const [customTipInput, setCustomTipInput] = useState("");
  const [tipStatus, setTipStatus] = useState<"idle" | "sending" | "sent" | "error" | "unconfirmed">("idle");
  const [tipMessage, setTipMessage] = useState<string | null>(null);
  const [noteFocused, setNoteFocused] = useState(false);
  const { permission, access: cameraAccess, ask: askCamera } = useCameraAccess();
  const { t } = useTranslation();
  const entryModeTabs: Array<{ value: RecipientEntryMode; label: string }> = [
    { value: "manual", label: t("send.tabSearch") },
    { value: "scan", label: t("send.tabScan") },
  ];
  const { location: userLocation } = useCurrentLocation(step === "recipient" && phase === "editing");

  const parsedTarget = useMemo(() => parseSendTarget(recipientInput, clientConfig), [clientConfig, recipientInput]);
  const lookupAddress = activeTarget?.recipient ?? parsedTarget?.recipient ?? null;
  const parsedBalanceRaw = useMemo(() => {
    try {
      if (!availableBalance.trim() || availableBalance.trim() === "...") {
        return null;
      }
      return ethers.utils.parseUnits(availableBalance.trim(), clientConfig.tokenDecimals);
    } catch {
      return null;
    }
  }, [availableBalance, clientConfig.tokenDecimals]);
  const amountRaw = useMemo(() => parseTokenAmount(amountInput, clientConfig.tokenDecimals), [amountInput, clientConfig.tokenDecimals]);
  // A send the chain must reject should never leave the screen. This is the
  // 7500-for-75.00 typo that once "succeeded" at a pizza counter: the chain
  // reverted it, the old receipt check could not tell, and the phone showed a
  // success screen for a payment that never happened.
  const exceedsBalance = useMemo(
    () => Boolean(parsedBalanceRaw && amountRaw && amountRaw.gt(parsedBalanceRaw)),
    [amountRaw, parsedBalanceRaw],
  );
  const scannerPermissionGranted = permission?.granted === true;

  // A merchant still in setup is offered only to someone standing at it, so
  // the people we send there can pay it and nobody browsing finds it. "At it"
  // is a radius, not "the nearest": merchants sit next door to each other
  // (Emperor Norton's at 510 Larkin, SF OrganiCA at 500), and indoor GPS is
  // often off by more than the gap between them. Without a location, none is
  // offered.
  const payableMerchants = useMemo(
    () =>
      sortLocationsByProximity(merchants.filter((merchant) => Boolean(merchant.payToAddress)), userLocation).filter(
        (merchant) => {
          if (!merchant.inSetup) {
            return true;
          }
          const distance = locationDistanceMeters(merchant, userLocation);
          return distance !== null && distance <= SETUP_MERCHANT_RADIUS_METERS;
        },
      ),
    [merchants, userLocation],
  );

  const merchantSuggestions = useMemo<RecipientSuggestion[]>(
    () =>
      payableMerchants
        .filter((merchant) => merchant.payToAddress)
        .map((merchant) => {
          const distance = locationDistanceMeters(merchant, userLocation);
          return {
            key: `merchant:${merchant.id}`,
            kind: "merchant" as const,
            label: merchant.name,
            address: merchant.payToAddress!,
            tipToAddress: merchant.tipToAddress,
            subtitle: distance !== null
              ? formatDistanceLabel(distance)
              : [merchant.type, merchant.city].filter(Boolean).join(" • "),
          };
        }),
    [payableMerchants, userLocation],
  );

  const contactSuggestions = useMemo<RecipientSuggestion[]>(
    () =>
      contacts.map((contact) => ({
        key: `contact:${contact.id}`,
        kind: "contact",
        label: contact.name,
        address: contact.address,
      })),
    [contacts],
  );

  const allSuggestions = useMemo(() => {
    const next = new Map<string, RecipientSuggestion>();
    for (const suggestion of [...merchantSuggestions, ...contactSuggestions]) {
      const key = suggestion.address.toLowerCase();
      if (!next.has(key)) {
        next.set(key, suggestion);
      }
    }
    return [...next.values()];
  }, [contactSuggestions, merchantSuggestions]);

  const suggestionByAddress = useMemo(
    () => new Map(allSuggestions.map((suggestion) => [suggestion.address.toLowerCase(), suggestion] as const)),
    [allSuggestions],
  );

  const searchQuery = recipientInput.trim().toLowerCase();

  const filteredSuggestions = useMemo(() => {
    if (!searchQuery) {
      if (userLocation && merchantSuggestions.length > 0) {
        return merchantSuggestions.slice(0, 5);
      }
      return allSuggestions.slice(0, 5);
    }
    return allSuggestions
      .filter((suggestion) => {
        const haystack = `${suggestion.label} ${suggestion.address} ${suggestion.subtitle ?? ""}`.toLowerCase();
        return haystack.includes(searchQuery);
      })
      .slice(0, 5);
  }, [allSuggestions, merchantSuggestions, searchQuery, userLocation]);

  useEffect(() => {
    if (!lookupAddress || !backendClient) {
      setRecipientLookup(null);
      return;
    }

    let cancelled = false;
    void backendClient
      .lookupWalletOwner(lookupAddress)
      .then((lookup) => {
        if (!cancelled) {
          setRecipientLookup(lookup);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRecipientLookup(null);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [backendClient, lookupAddress]);

  const lookedUpRecipient = useMemo<RecipientSuggestion | null>(() => {
    const target = activeTarget ?? parsedTarget;
    if (!target || !recipientLookup?.found || !recipientLookup.isMerchant) {
      return null;
    }
    const label = (recipientLookup.merchantName || recipientLookup.walletName || t("send.merchant")).trim() || t("send.merchant");
    const subtitle =
      recipientLookup.walletName?.trim() && recipientLookup.walletName.trim() !== label
        ? recipientLookup.walletName.trim()
        : undefined;
    return {
      key: `lookup:${target.recipient.toLowerCase()}`,
      kind: "merchant",
      label,
      address: target.recipient,
      subtitle,
    };
  }, [activeTarget, parsedTarget, recipientLookup]);

  const paymentLinkRecipient = useMemo<RecipientSuggestion | null>(() => {
    const target = activeTarget ?? parsedTarget;
    if (
      !target ||
      (target.source !== "sfluv-link" &&
        target.source !== "citizenwallet-link" &&
        target.source !== "citizenwallet-plugin-link")
    ) {
      return null;
    }
    return {
      key: `payment-link:${target.recipient.toLowerCase()}`,
      kind: "payment-link",
      label: t("send.paymentLink"),
      address: target.recipient,
      subtitle: shortAddress(target.recipient),
      tipToAddress: target.tipToAddress,
    };
  }, [activeTarget, parsedTarget]);

  const resolvedRecipient = useMemo<RecipientSuggestion | null>(() => {
    const target = activeTarget ?? parsedTarget;
    if (!target) {
      return null;
    }
    const matched = suggestionByAddress.get(target.recipient.toLowerCase());
    if (matched) {
      return matched;
    }
    if (draftRecipient && draftRecipient.address.toLowerCase() === target.recipient.toLowerCase()) {
      return draftRecipient;
    }
    if (lookedUpRecipient) {
      return lookedUpRecipient;
    }
    return paymentLinkRecipient;
  }, [activeTarget, draftRecipient, lookedUpRecipient, parsedTarget, paymentLinkRecipient, suggestionByAddress]);

  const resolvedTipTarget = useMemo<TipTarget | null>(() => {
    const target = activeTarget ?? parsedTarget;
    if (!target) {
      return null;
    }

    if (target.tipToAddress) {
      return {
        merchantName:
          resolvedRecipient?.kind === "payment-link"
            ? t("send.thisMerchant")
            : resolvedRecipient?.label || t("send.thisMerchant"),
        tipToAddress: target.tipToAddress,
      };
    }

    if (
      recipientLookup?.found &&
      recipientLookup.isMerchant &&
      recipientLookup.tipToAddress &&
      recipientLookup.tipToAddress.toLowerCase() !== target.recipient.toLowerCase()
    ) {
      return {
        merchantName: (recipientLookup.merchantName || recipientLookup.walletName || resolvedRecipient?.label || t("send.merchant")).trim() || t("send.merchant"),
        tipToAddress: recipientLookup.tipToAddress,
      };
    }

    const merchant = merchants.find(
      (entry) =>
        entry.payToAddress?.toLowerCase() === target.recipient.toLowerCase() &&
        entry.tipToAddress &&
        entry.tipToAddress.toLowerCase() !== target.recipient.toLowerCase(),
    );

    if (!merchant?.tipToAddress) {
      return null;
    }

    return {
      merchantName: merchant.name,
      tipToAddress: merchant.tipToAddress,
    };
  }, [activeTarget, merchants, parsedTarget, recipientLookup, resolvedRecipient?.kind, resolvedRecipient?.label]);

  useEffect(() => {
    if (!draft) {
      return;
    }

    const target: SendTarget = {
      recipient: draft.recipient,
      amount: draft.amount?.trim() || undefined,
      memo: draft.memo?.trim() || undefined,
      tipToAddress:
        draft.tipToAddress &&
        draft.tipToAddress.trim().toLowerCase() !== draft.recipient.trim().toLowerCase()
          ? draft.tipToAddress.trim()
          : undefined,
      source: draft.source,
      amountUnit: "token",
    };

    setRecipientInput(draft.recipient);
    setActiveTarget(target);
    setAmountInput(draft.amount ? sanitizeTokenInput(draft.amount, clientConfig.tokenDecimals) : "");
    setMemoInput(draft.memo ?? "");
    setDraftRecipient(
      draft.recipientLabel
        ? {
            key: `draft:${draft.recipient.toLowerCase()}`,
            kind: draft.recipientKind ?? "merchant",
            label: draft.recipientLabel,
            address: draft.recipient,
          }
        : null,
    );
    setStep("amount");
    setPhase("editing");
    setFeedback(null);
    setResultAttempt(null);
    setTipChoice(null);
    setCustomTipInput("");
    setTipStatus("idle");
    setTipMessage(null);
    onDraftApplied?.();
  }, [clientConfig.tokenDecimals, draft, onDraftApplied]);

  useEffect(() => {
    setEntryMode(defaultEntryMode);
  }, [defaultEntryMode]);

  useLayoutEffect(() => {
    onNavigationSwipeEnabledChange?.(step !== "amount");
    return () => {
      onNavigationSwipeEnabledChange?.(true);
    };
  }, [onNavigationSwipeEnabledChange, step]);

  useEffect(() => {
    if (!feedback) {
      return;
    }
    const timeout = setTimeout(() => {
      setFeedback((current) => (current === feedback ? null : current));
    }, 2600);
    return () => {
      clearTimeout(timeout);
    };
  }, [feedback]);

  useEffect(() => {
    if (phase !== "success" && phase !== "failure" && phase !== "unconfirmed") {
      resultIconScale.setValue(0.84);
      resultIconOpacity.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.spring(resultIconScale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 14,
        bounciness: 9,
      }),
      Animated.timing(resultIconOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [phase, resultIconOpacity, resultIconScale]);

  useEffect(() => {
    return () => {
      if (tipExitTimeoutRef.current) {
        clearTimeout(tipExitTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (entryMode !== "scan" || step !== "recipient" || phase !== "editing") {
      setScanLocked(false);
    }
  }, [entryMode, phase, step]);

  useEffect(() => {
    if (
      step === "recipient" &&
      phase === "editing" &&
      entryMode === "scan" &&
      permission?.status === "undetermined"
    ) {
      void askCamera();
    }
  }, [askCamera, entryMode, permission?.status, phase, step]);

  const dismissNoteEditor = useCallback(() => {
    setNoteFocused(false);
    noteInputRef.current?.blur();
    Keyboard.dismiss();
  }, []);

  const clearTipState = useCallback(() => {
    tipSubmissionLockedRef.current = false;
    setTipChoice(null);
    setCustomTipInput("");
    setTipStatus("idle");
    setTipMessage(null);
  }, []);

  const exitFlow = useCallback(() => {
    if (tipExitTimeoutRef.current) {
      clearTimeout(tipExitTimeoutRef.current);
      tipExitTimeoutRef.current = null;
    }
    onCompleteFlow?.();
  }, [onCompleteFlow]);

  const handleBack = useCallback(() => {
    if (phase !== "editing") {
      return;
    }
    if (step === "amount") {
      dismissNoteEditor();
      setStep("recipient");
      return;
    }
    onExitFlow?.();
  }, [dismissNoteEditor, onExitFlow, phase, step]);

  const continueToAmount = useCallback(
    (target: SendTarget, suggestion?: RecipientSuggestion | null) => {
      const nextTarget =
        suggestion?.tipToAddress && suggestion.tipToAddress.toLowerCase() !== target.recipient.toLowerCase()
          ? { ...target, tipToAddress: target.tipToAddress ?? suggestion.tipToAddress }
          : target;
      setActiveTarget(nextTarget);
      setRecipientInput(target.recipient);
      if (suggestion) {
        setDraftRecipient(suggestion);
      }
      const targetAmount = formatTargetAmount(target, clientConfig.tokenDecimals);
      if (targetAmount) {
        setAmountInput((current) => (current.trim() ? current : targetAmount));
      }
      if (target.memo) {
        setMemoInput((current) => (current.trim() ? current : target.memo || ""));
      }
      setFeedback(null);
      setStep("amount");
      setPhase("editing");
      clearTipState();
      setResultAttempt(null);
    },
    [clearTipState, clientConfig.tokenDecimals],
  );

  const selectSuggestion = useCallback(
    (suggestion: RecipientSuggestion) => {
      const target: SendTarget = {
        recipient: suggestion.address,
        tipToAddress:
          suggestion.tipToAddress && suggestion.tipToAddress.toLowerCase() !== suggestion.address.toLowerCase()
            ? suggestion.tipToAddress
            : undefined,
        amountUnit: "token",
      };
      setDraftRecipient(suggestion);
      continueToAmount(target, suggestion);
    },
    [continueToAmount],
  );

  const clearRecipientSelection = useCallback(() => {
    setRecipientInput("");
    setActiveTarget(null);
    setDraftRecipient(null);
    setRecipientLookup(null);
    setFeedback(null);
  }, []);

  const primaryRecipient = activeTarget?.recipient ?? parsedTarget?.recipient ?? "";
  const primaryRecipientLabel =
    resolvedRecipient?.kind === "payment-link" && primaryRecipient
      ? shortAddress(primaryRecipient)
      : resolvedRecipient?.label || (primaryRecipient ? shortAddress(primaryRecipient) : "");
  const selectedRecipientForInput = activeTarget ? resolvedRecipient : null;

  const submitPayment = useCallback(async () => {
    const target = activeTarget ?? parsedTarget;
    const normalizedAmount = sanitizeTokenInput(amountInput, clientConfig.tokenDecimals).trim();
    if (!target || !amountRaw || amountRaw.lte(0) || !normalizedAmount) {
      return;
    }
    if (exceedsBalance) {
      return;
    }

    dismissNoteEditor();
    clearTipState();

    const amountLabel = normalizedAmount;
    const remainingBalanceRaw =
      parsedBalanceRaw && parsedBalanceRaw.gte(amountRaw) ? parsedBalanceRaw.sub(amountRaw) : parsedBalanceRaw;
    const nextAttempt: SendAttempt = {
      recipient: target.recipient,
      recipientLabel: resolvedRecipient?.label || shortAddress(target.recipient),
      amountLabel,
      amountRaw,
      tipTarget: resolvedTipTarget,
      remainingBalanceRaw,
    };

    setResultAttempt(nextAttempt);
    setPhase("sending");
    try {
      await onPrepareSend(target.recipient, normalizedAmount, "token", memoInput.trim());
      setPhase("success");
      triggerClickHaptic(hapticsEnabled, "medium");
    } catch (error) {
      setPhase(error instanceof PaymentUnconfirmedError ? "unconfirmed" : "failure");
    }
  }, [
    activeTarget,
    amountInput,
    amountRaw,
    clearTipState,
    clientConfig.tokenDecimals,
    dismissNoteEditor,
    exceedsBalance,
    hapticsEnabled,
    memoInput,
    onPrepareSend,
    parsedBalanceRaw,
    parsedTarget,
    resolvedRecipient?.label,
    resolvedTipTarget,
  ]);

  const retryPayment = useCallback(() => {
    void submitPayment();
  }, [submitPayment]);

  const tipPresetOptions = useMemo(() => {
    if (!resultAttempt?.tipTarget) {
      return [];
    }
    return [10, 15, 20]
      .map((percentage) => {
        const amount = resultAttempt.amountRaw.mul(percentage).div(100);
        if (amount.lte(0)) {
          return null;
        }
        if (resultAttempt.remainingBalanceRaw && amount.gt(resultAttempt.remainingBalanceRaw)) {
          return null;
        }
        return {
          key: `${percentage}` as TipChoice,
          label: `${percentage}%`,
          amountValue: ethers.utils.formatUnits(amount, clientConfig.tokenDecimals),
          amountLabel: `${formatTokenAmount(amount, clientConfig.tokenDecimals, 2)} ${clientConfig.tokenSymbol}`,
        };
      })
      .filter(Boolean) as Array<{ key: TipChoice; label: string; amountValue: string; amountLabel: string }>;
  }, [clientConfig.tokenDecimals, clientConfig.tokenSymbol, resultAttempt]);

  const canUseCustomTip = useMemo(
    () => {
      if (!resultAttempt?.tipTarget) {
        return false;
      }
      return !resultAttempt.remainingBalanceRaw || resultAttempt.remainingBalanceRaw.gt(0);
    },
    [resultAttempt],
  );

  const selectedTipAmount = useMemo(() => {
    if (!resultAttempt?.tipTarget) {
      return "";
    }
    if (tipChoice === "custom") {
      return sanitizeTokenInput(customTipInput, clientConfig.tokenDecimals);
    }
    return tipPresetOptions.find((option) => option.key === tipChoice)?.amountValue || "";
  }, [clientConfig.tokenDecimals, customTipInput, resultAttempt, tipChoice, tipPresetOptions]);

  const selectedTipAmountRaw = useMemo(
    () => parseTokenAmount(selectedTipAmount, clientConfig.tokenDecimals),
    [clientConfig.tokenDecimals, selectedTipAmount],
  );

  const sendTip = useCallback(async () => {
    if (
      tipSubmissionLockedRef.current ||
      !resultAttempt?.tipTarget ||
      !selectedTipAmountRaw ||
      selectedTipAmountRaw.lte(0)
    ) {
      return;
    }

    tipSubmissionLockedRef.current = true;
    setTipStatus("sending");
    setTipMessage(null);
    try {
      await onPrepareSend(resultAttempt.tipTarget.tipToAddress, selectedTipAmount, "token", "");
      setTipStatus("sent");
      setTipMessage(t("send.tipSent"));
      tipExitTimeoutRef.current = setTimeout(() => {
        exitFlow();
      }, 2000);
    } catch (error) {
      if (error instanceof PaymentUnconfirmedError) {
        // Stays locked: the tip may still go through, so it can't be sent again
        // from here.
        setTipStatus("unconfirmed");
        setTipMessage(t("send.tipUnconfirmed"));
        return;
      }
      tipSubmissionLockedRef.current = false;
      setTipStatus("error");
      setTipMessage(t("send.tipFailed"));
      setTipChoice(null);
      setCustomTipInput("");
    }
  }, [exitFlow, onPrepareSend, resultAttempt, selectedTipAmount, selectedTipAmountRaw]);

  const handlePrimarySuccessAction = useCallback(() => {
    Keyboard.dismiss();
    if (tipStatus === "unconfirmed") {
      exitFlow();
      return;
    }
    if (tipSubmissionLockedRef.current || tipStatus === "sending" || tipStatus === "sent") {
      return;
    }
    if (selectedTipAmountRaw && selectedTipAmountRaw.gt(0)) {
      void sendTip();
      return;
    }
    exitFlow();
  }, [exitFlow, selectedTipAmountRaw, sendTip, tipStatus]);

  const handleInlineScan = useCallback(
    (rawValue: string) => {
      if (scanLocked) {
        return;
      }

      setScanLocked(true);
      triggerClickHaptic(hapticsEnabled, "medium");

      const universalLink = parseSfluvUniversalLink(rawValue, clientConfig);
      if (universalLink?.type === "redeem" || universalLink?.type === "addcontact") {
        if (onOpenUniversalLink) {
          onOpenUniversalLink(universalLink);
          return;
        }
        setFeedback(t("send.unsupportedQr"));
        setScanLocked(false);
        return;
      }

      const scannedTarget = parseSendTarget(rawValue, clientConfig);
      if (scannedTarget) {
        const suggestion = suggestionByAddress.get(scannedTarget.recipient.toLowerCase()) || undefined;
        if (suggestion) {
          setDraftRecipient(suggestion);
        }
        continueToAmount(scannedTarget, suggestion);
        return;
      }

      setRecipientInput(rawValue);
      setActiveTarget(null);
      setDraftRecipient(null);
      setEntryMode("manual");
      setFeedback(t("send.scanned"));
    },
    [clientConfig, continueToAmount, hapticsEnabled, onOpenUniversalLink, scanLocked, suggestionByAddress],
  );

  const renderSuggestionCard = (suggestion: RecipientSuggestion) => (
    <Pressable key={suggestion.key} style={styles.suggestionCard} onPress={() => selectSuggestion(suggestion)}>
      <View style={styles.suggestionAvatar}>
        <Text style={styles.suggestionAvatarText}>{initials(suggestion.label)}</Text>
      </View>
      <View style={styles.suggestionBody}>
        <View style={styles.suggestionHeader}>
          <Text style={styles.suggestionTitle}>{suggestion.label}</Text>
          <View
            style={[
              styles.kindBadge,
              suggestion.kind === "merchant" ? styles.kindBadgeMerchant : styles.kindBadgeContact,
            ]}
          >
            <Text
              style={[
                styles.kindBadgeText,
                suggestion.kind === "merchant" ? styles.kindBadgeTextMerchant : styles.kindBadgeTextContact,
              ]}
            >
              {suggestion.kind === "merchant" ? t("send.merchant") : suggestion.kind === "payment-link" ? t("send.link") : t("send.contact")}
            </Text>
          </View>
        </View>
        <Text style={styles.suggestionMeta}>{suggestion.subtitle || shortAddress(suggestion.address)}</Text>
      </View>
    </Pressable>
  );

  const renderSelectedRecipientInput = (suggestion: RecipientSuggestion) => (
    <View style={styles.selectedRecipientPill}>
      <View style={styles.selectedRecipientAvatar}>
        <Text style={styles.selectedRecipientAvatarText}>{initials(suggestion.label)}</Text>
      </View>
      <View style={styles.selectedRecipientBody}>
        <View style={styles.selectedRecipientHeader}>
          <Text style={styles.selectedRecipientTitle} numberOfLines={1}>
            {suggestion.label}
          </Text>
          <View
            style={[
              styles.kindBadge,
              suggestion.kind === "merchant" ? styles.kindBadgeMerchant : styles.kindBadgeContact,
            ]}
          >
            <Text
              style={[
                styles.kindBadgeText,
                suggestion.kind === "merchant" ? styles.kindBadgeTextMerchant : styles.kindBadgeTextContact,
              ]}
            >
              {suggestion.kind === "merchant" ? t("send.merchant") : suggestion.kind === "payment-link" ? t("send.link") : t("send.contact")}
            </Text>
          </View>
        </View>
        <Text style={styles.selectedRecipientMeta} numberOfLines={1}>
          {suggestion.subtitle || shortAddress(suggestion.address)}
        </Text>
      </View>
      <Pressable
        style={styles.selectedRecipientClearButton}
        accessibilityLabel={t("send.clearRecipient")}
        accessibilityRole="button"
        onPress={clearRecipientSelection}
      >
        <Ionicons name="close" size={18} color={palette.primaryStrong} />
      </Pressable>
    </View>
  );

  const renderRecipientStep = () => (
    <View style={styles.flex}>
      <ScrollView
        contentContainerStyle={[
          styles.recipientContainer,
          {
            paddingTop: spacing.sm,
            paddingBottom: entryMode === "manual" ? 136 : spacing.xl,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {feedback ? (
          <View style={styles.feedbackCard}>
            <Text style={styles.feedbackText}>{feedback}</Text>
          </View>
        ) : null}

        <View style={styles.entryModeHeaderRow}>
          <Pressable style={styles.iconButton} onPress={handleBack}>
            <Ionicons name={dirIcon("arrow-back")} size={18} color={palette.primaryStrong} />
          </Pressable>
          <SegmentedTabs
            style={styles.entryModeRowFill}
            segments={entryModeTabs}
            value={entryMode}
            onChange={setEntryMode}
            hapticsEnabled={hapticsEnabled}
          />
        </View>

        {entryMode === "manual" ? (
          <>
            <View style={styles.recipientSearchCard}>
              <View style={styles.searchRow}>
                {selectedRecipientForInput ? (
                  renderSelectedRecipientInput(selectedRecipientForInput)
                ) : (
                  <TextInput
                    style={styles.searchInput}
                    value={recipientInput}
                    onChangeText={(value) => {
                      setRecipientInput(value);
                      setActiveTarget(null);
                      setDraftRecipient(null);
                      setFeedback(null);
                    }}
                    placeholder={t("send.searchPlaceholder")}
                    placeholderTextColor={palette.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="done"
                    blurOnSubmit
                  />
                )}
              </View>
            </View>

            {!selectedRecipientForInput && filteredSuggestions.length > 0 ? (
              <View style={styles.suggestionList}>{filteredSuggestions.map((suggestion) => renderSuggestionCard(suggestion))}</View>
            ) : null}
          </>
        ) : (
          <View style={styles.inlineScannerCard}>
            <View style={styles.inlineScannerFrame}>
              {scannerPermissionGranted ? (
                <>
                  <CameraView
                    style={StyleSheet.absoluteFillObject}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={(result) => {
                      handleInlineScan(result.data);
                    }}
                  />
                  <ScannerCornerGuide color={palette.primaryStrong} style={styles.inlineScannerGuide} />
                </>
              ) : (
                <View style={styles.inlinePermissionCard}>
                  <Ionicons name="camera-outline" size={28} color={palette.primaryStrong} />
                  <Text style={styles.inlinePermissionTitle}>
                    {cameraAccess === "blocked" ? t("permissions.camera.offTitle") : t("permissions.camera.neededTitle")}
                  </Text>
                  <Text style={styles.inlinePermissionBody}>
                    {cameraAccess === "blocked"
                      ? t("permissions.camera.turnOnForPayments")
                      : t("permissions.camera.allowForPayments")}
                  </Text>
                  <Pressable
                    style={styles.inlinePermissionButton}
                    onPress={() => {
                      if (cameraAccess === "blocked") {
                        openPhoneSettings();
                        return;
                      }
                      void askCamera();
                    }}
                  >
                    <Text style={styles.inlinePermissionButtonText}>
                      {cameraAccess === "blocked" ? t("common.openSettings") : t("permissions.camera.enable")}
                    </Text>
                  </Pressable>
                </View>
              )}
            </View>

            <Text style={styles.inlineScannerHint}>{t("send.scanHint")}</Text>
          </View>
        )}
      </ScrollView>

      {entryMode === "manual" ? (
        <View style={styles.footerDock}>
          <Pressable
            style={[styles.primaryButton, !parsedTarget ? styles.primaryButtonDisabled : undefined]}
            disabled={!parsedTarget}
            onPress={() => {
              if (parsedTarget) {
                continueToAmount(activeTarget ?? parsedTarget, resolvedRecipient);
              }
            }}
          >
            <Text style={styles.primaryButtonText}>{t("send.continue")}</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );

  const renderAmountStep = () => (
    <View style={styles.flex}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <TouchableWithoutFeedback
          accessible={false}
          onPress={() => {
            if (noteFocused) {
              dismissNoteEditor();
            }
          }}
        >
          <View style={[styles.amountScreen, { paddingTop: spacing.sm }]}>
            {feedback ? (
              <View style={styles.feedbackCard}>
                <Text style={styles.feedbackText}>{feedback}</Text>
              </View>
            ) : null}

            <View style={styles.amountHero}>
              <View style={styles.amountHeroTop}>
                <Pressable style={styles.iconButton} onPress={handleBack}>
                  <Ionicons name={dirIcon("arrow-back")} size={18} color={palette.primaryStrong} />
                </Pressable>
                <Text style={[styles.recipientLine, styles.recipientLineInline]} numberOfLines={1}>
                  {t("send.to", { name: primaryRecipientLabel || t("send.recipient") })}
                </Text>
              </View>
              <Pressable
                style={styles.amountDisplay}
                onPress={() => {
                  dismissNoteEditor();
                }}
              >
                <Text
                  style={styles.amountValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.4}
                >
                  {amountInput || "0"}
                </Text>
                <Text style={styles.amountSuffix}>{clientConfig.tokenSymbol}</Text>
              </Pressable>
            </View>

            <View style={styles.flexGrow} />

            <View style={styles.amountMetaBlock}>
              {exceedsBalance ? (
                <Text style={[styles.balanceLabel, { color: palette.danger ?? "#c62828", fontWeight: "600" }]}>
                  {t("send.moreThanAvailableBalance")}
                </Text>
              ) : null}
              <Text style={styles.balanceLabel}>
                {formatBalanceText(availableBalance, clientConfig.tokenDecimals, clientConfig.tokenSymbol)}
              </Text>
              <View style={styles.noteWrap}>
                <TextInput
                  ref={noteInputRef}
                  style={styles.noteInput}
                  value={memoInput}
                  onChangeText={setMemoInput}
                  onFocus={() => setNoteFocused(true)}
                  onBlur={() => setNoteFocused(false)}
                  placeholder={t("send.notePlaceholder")}
                  placeholderTextColor={palette.textMuted}
                  returnKeyType="done"
                />
              </View>
            </View>

            {!noteFocused ? (
              <NumberPad
                layoutMode={layoutMode}
                onDigit={(digit) => setAmountInput((current) => appendAmountCharacter(current, digit, clientConfig.tokenDecimals))}
                onDecimal={() => setAmountInput((current) => appendAmountCharacter(current, ".", clientConfig.tokenDecimals))}
                onBackspace={() => setAmountInput((current) => removeAmountCharacter(current))}
              />
            ) : (
              <View style={styles.keypadGap} />
            )}

            <View style={styles.sendDock}>
              <SwipeToSend
                layoutMode={layoutMode}
                disabled={!activeTarget || !amountRaw || amountRaw.lte(0) || exceedsBalance || phase !== "editing"}
                loading={phase === "sending"}
                label={t("send.slideToSend")}
                onComplete={() => {
                  void submitPayment();
                }}
              />
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </View>
  );

  const renderStateScreen = (result: "success" | "failure" | "unconfirmed") => {
    const success = result === "success";
    const unconfirmed = result === "unconfirmed";
    const title = success ? t("send.sent") : unconfirmed ? t("send.unconfirmed") : t("send.failed");
    const attempt = resultAttempt
      ? { amount: resultAttempt.amountLabel, name: resultAttempt.recipientLabel }
      : null;
    const message = !attempt
      ? title
      : success
        ? t("send.sentAmountTo", attempt)
        : unconfirmed
          ? t("send.unconfirmedAmountTo", attempt)
          : t("send.failedAmountTo", attempt);
    const canTip = success && Boolean(resultAttempt?.tipTarget);
    const tipSelectionLocked = tipStatus === "sending" || tipStatus === "sent" || tipStatus === "unconfirmed";
    const customTipActive = tipChoice === "custom";

    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <TouchableWithoutFeedback accessible={false} onPress={Keyboard.dismiss}>
          <View style={[styles.stateScreen, { paddingTop: spacing.lg, paddingBottom: spacing.xl }]}>
            <View style={[styles.stateInner, customTipActive ? styles.stateInnerCustomTip : undefined]}>
              <Animated.View
                style={[
                  styles.resultIconWrap,
                  customTipActive ? styles.resultIconWrapCompact : undefined,
                  success
                    ? styles.resultIconSuccess
                    : unconfirmed
                      ? styles.resultIconUnconfirmed
                      : styles.resultIconFailure,
                  {
                    opacity: resultIconOpacity,
                    transform: [{ scale: resultIconScale }],
                  },
                ]}
              >
                <Ionicons
                  name={success ? "checkmark" : unconfirmed ? "time-outline" : "close"}
                  size={customTipActive ? 38 : 68}
                  color={palette.white}
                />
              </Animated.View>

              <Text style={styles.resultTitle}>{title}</Text>
              <Text style={styles.resultMessage}>{message}</Text>

              {canTip ? (
                <View style={styles.tipCard}>
                  <Text style={styles.tipTitle}>{t("send.addTip")}</Text>
                  {resultAttempt?.tipTarget ? (
                    <Text style={styles.tipBody}>{t("send.tipFor", { merchant: resultAttempt.tipTarget.merchantName })}</Text>
                  ) : null}

                  {customTipActive ? (
                    <View style={styles.customTipBlock}>
                      <Text style={styles.customTipLabel}>{t("send.customTipAmount")}</Text>
                      <TextInput
                        style={[
                          styles.customTipInput,
                          tipSelectionLocked ? styles.customTipInputDisabled : undefined,
                        ]}
                        value={customTipInput}
                        editable={!tipSelectionLocked}
                        onChangeText={(value) => {
                          if (tipSelectionLocked || tipSubmissionLockedRef.current) {
                            return;
                          }
                          setCustomTipInput(sanitizeTokenInput(value, clientConfig.tokenDecimals));
                          setTipStatus("idle");
                          setTipMessage(null);
                        }}
                        placeholder="0"
                        placeholderTextColor={palette.textMuted}
                        keyboardType={Platform.select({ ios: "decimal-pad", android: "numeric" })}
                        autoFocus
                      />
                    </View>
                  ) : null}

                  <View style={styles.tipChoices}>
                    {tipPresetOptions.map((option) => {
                      const selected = tipChoice === option.key;
                      return (
                        <Pressable
                          key={option.key}
                          style={[
                            styles.tipChoice,
                            selected ? styles.tipChoiceActive : undefined,
                            tipSelectionLocked ? styles.tipChoiceDisabled : undefined,
                          ]}
                          disabled={tipSelectionLocked}
                          onPress={() => {
                            if (tipSelectionLocked || tipSubmissionLockedRef.current) {
                              return;
                            }
                            Keyboard.dismiss();
                            setTipChoice(selected ? null : option.key);
                            setCustomTipInput("");
                            setTipStatus("idle");
                            setTipMessage(null);
                          }}
                        >
                          <Text
                            style={[
                              styles.tipChoiceText,
                              selected ? styles.tipChoiceTextActive : undefined,
                              tipSelectionLocked ? styles.tipChoiceTextDisabled : undefined,
                            ]}
                          >
                            {option.label}
                          </Text>
                          <Text
                            style={[
                              styles.tipChoiceAmountText,
                              selected ? styles.tipChoiceAmountTextActive : undefined,
                              tipSelectionLocked ? styles.tipChoiceTextDisabled : undefined,
                            ]}
                          >
                            {option.amountLabel}
                          </Text>
                        </Pressable>
                      );
                    })}

                    {canUseCustomTip ? (
                      <Pressable
                        style={[
                          styles.tipChoice,
                          tipChoice === "custom" ? styles.tipChoiceActive : undefined,
                          tipSelectionLocked ? styles.tipChoiceDisabled : undefined,
                        ]}
                        disabled={tipSelectionLocked}
                        onPress={() => {
                          if (tipSelectionLocked || tipSubmissionLockedRef.current) {
                            return;
                          }
                          if (tipChoice === "custom") {
                            Keyboard.dismiss();
                            setTipChoice(null);
                            setCustomTipInput("");
                          } else {
                            setTipChoice("custom");
                          }
                          setTipStatus("idle");
                          setTipMessage(null);
                        }}
                      >
                        <Text
                          style={[
                            styles.tipChoiceText,
                            tipChoice === "custom" ? styles.tipChoiceTextActive : undefined,
                            tipSelectionLocked ? styles.tipChoiceTextDisabled : undefined,
                          ]}
                        >
                          {t("send.custom")}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {tipMessage ? (
                    <View style={styles.tipMessageRow}>
                      {tipStatus === "sent" ? (
                        <Ionicons name="checkmark-circle" size={16} color={palette.success} />
                      ) : tipStatus === "error" ? (
                        <Ionicons name="close-circle" size={16} color={palette.danger} />
                      ) : tipStatus === "unconfirmed" ? (
                        <Ionicons name="time-outline" size={16} color={palette.warning} />
                      ) : null}
                      <Text
                        style={[
                          styles.tipMessageText,
                          tipStatus === "sent"
                            ? styles.tipMessageTextSuccess
                            : tipStatus === "error"
                              ? styles.tipMessageTextError
                              : tipStatus === "unconfirmed"
                                ? styles.tipMessageTextUnconfirmed
                                : undefined,
                        ]}
                      >
                        {tipMessage}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </View>

            <View style={styles.resultFooter}>
              {success ? (
                <Pressable
                  style={[styles.primaryButton, tipStatus === "sending" ? styles.primaryButtonDisabled : undefined]}
                  disabled={tipStatus === "sending" || tipStatus === "sent"}
                  onPress={handlePrimarySuccessAction}
                >
                  {tipStatus === "sending" ? (
                    <ThemedActivityIndicator size="small" color={palette.white} />
                  ) : tipStatus === "sent" ? (
                    <View style={styles.buttonRow}>
                      <Ionicons name="checkmark-circle" size={16} color={palette.white} />
                      <Text style={styles.primaryButtonText}>{t("send.tipSentButton")}</Text>
                    </View>
                  ) : (
                    <Text style={styles.primaryButtonText}>
                      {tipStatus !== "unconfirmed" && selectedTipAmountRaw && selectedTipAmountRaw.gt(0)
                        ? t("send.sendTip")
                        : t("common.done")}
                    </Text>
                  )}
                </Pressable>
              ) : unconfirmed ? (
                // No way to send it again from here: it may already be on its way.
                <Pressable style={styles.primaryButton} onPress={exitFlow}>
                  <Text style={styles.primaryButtonText}>{t("common.done")}</Text>
                </Pressable>
              ) : (
                <>
                  <Pressable style={styles.primaryButton} onPress={retryPayment}>
                    <Text style={styles.primaryButtonText}>{t("send.tryAgain")}</Text>
                  </Pressable>
                  <Pressable style={styles.secondaryButton} onPress={exitFlow}>
                    <Text style={styles.secondaryButtonText}>{t("common.done")}</Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    );
  };

  if (phase === "sending") {
    return (
      <View style={[styles.stateScreen, { paddingTop: spacing.lg, paddingBottom: spacing.xl }]}>
        <View style={styles.stateInner}>
          <ThemedActivityIndicator size="large" color={palette.primaryStrong} />
          <Text style={styles.resultTitle}>{t("send.sending")}</Text>
        </View>
      </View>
    );
  }

  if (phase === "success" || phase === "failure" || phase === "unconfirmed") {
    return renderStateScreen(phase);
  }

  return (
    <View style={styles.flex}>
      {step === "recipient" ? renderRecipientStep() : renderAmountStep()}
    </View>
  );
}

function createStyles(
  palette: Palette,
  shadows: ReturnType<typeof getShadows>,
  layoutMode: SendLayoutMode = "regular",
) {
  const compactLayout = layoutMode !== "regular";
  const denseLayout = layoutMode === "dense";
  const amountDisplayMinHeight = denseLayout ? 78 : compactLayout ? 104 : 148;
  const amountValueFontSize = denseLayout ? 50 : compactLayout ? 62 : 78;
  const keypadGap = denseLayout ? 4 : compactLayout ? spacing.xs : spacing.sm;
  const focusedNoteGap = denseLayout ? spacing.sm : compactLayout ? spacing.md : spacing.lg;
  const keypadKeyHeight = denseLayout ? 40 : compactLayout ? 46 : 56;
  const swipeTrackHeight = denseLayout ? 54 : compactLayout ? 60 : 64;
  const swipeThumbWidth = denseLayout ? 48 : compactLayout ? 54 : 58;

  return StyleSheet.create({
    flex: {
      flex: 1,
    },
    flexGrow: {
      flex: 1,
    },
    recipientContainer: {
      paddingHorizontal: spacing.lg,
      gap: spacing.md,
    },
    stepHeader: {
      flexDirection: "row",
      justifyContent: "flex-start",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 44,
    },
    iconButton: {
      width: 42,
      height: 42,
      borderRadius: radii.pill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
    },
    feedbackCard: {
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    feedbackText: {
      color: palette.text,
      lineHeight: 18,
      fontWeight: "700",
      textAlign: "center",
    },
    recipientSearchCard: {
      borderRadius: radii.xl,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      padding: spacing.sm,
      ...shadows.soft,
    },
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    searchInput: {
      flex: 1,
      minHeight: 56,
      borderRadius: radii.lg,
      backgroundColor: palette.surfaceStrong,
      paddingHorizontal: spacing.md,
      color: palette.text,
      fontSize: 15,
    },
    selectedRecipientPill: {
      flex: 1,
      minHeight: 64,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      borderRadius: radii.lg,
      backgroundColor: palette.surfaceStrong,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
    },
    selectedRecipientAvatar: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: palette.primarySoft,
      borderWidth: 1,
      borderColor: palette.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    selectedRecipientAvatarText: {
      color: palette.primaryStrong,
      fontWeight: "800",
      fontSize: 13,
    },
    selectedRecipientBody: {
      flex: 1,
      minWidth: 0,
      gap: 3,
    },
    selectedRecipientHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    selectedRecipientTitle: {
      flex: 1,
      color: palette.text,
      fontSize: 15,
      fontWeight: "800",
    },
    selectedRecipientMeta: {
      color: palette.textMuted,
      fontSize: 12,
      lineHeight: 16,
    },
    selectedRecipientClearButton: {
      width: 34,
      height: 34,
      borderRadius: 17,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
    },
    entryModeHeaderRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    entryModeRowFill: {
      flex: 1,
    },
    inlineScannerCard: {
      gap: spacing.sm,
    },
    inlineScannerFrame: {
      width: "100%",
      aspectRatio: 1,
      borderRadius: radii.xl,
      overflow: "hidden",
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: "#04161c",
      alignItems: "center",
      justifyContent: "center",
      ...shadows.card,
    },
    inlineScannerGuide: {
      position: "absolute",
    },
    inlineScannerHint: {
      color: palette.textMuted,
      textAlign: "center",
      fontSize: 13,
      lineHeight: 18,
    },
    inlinePermissionCard: {
      width: "100%",
      maxWidth: 280,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      paddingHorizontal: spacing.lg,
    },
    inlinePermissionTitle: {
      color: palette.white,
      fontSize: 18,
      fontWeight: "800",
      textAlign: "center",
    },
    inlinePermissionBody: {
      color: "rgba(255,255,255,0.78)",
      textAlign: "center",
      lineHeight: 20,
    },
    inlinePermissionButton: {
      minHeight: 44,
      borderRadius: radii.pill,
      backgroundColor: palette.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
      marginTop: spacing.xs,
    },
    inlinePermissionButtonText: {
      color: palette.white,
      fontWeight: "800",
    },
    suggestionList: {
      gap: spacing.sm,
    },
    suggestionCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      ...shadows.soft,
    },
    suggestionAvatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: palette.primarySoft,
      borderWidth: 1,
      borderColor: palette.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    suggestionAvatarText: {
      color: palette.primaryStrong,
      fontWeight: "800",
      fontSize: 14,
    },
    suggestionBody: {
      flex: 1,
      gap: 4,
    },
    suggestionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    suggestionTitle: {
      color: palette.text,
      fontSize: 15,
      fontWeight: "800",
      flex: 1,
    },
    suggestionMeta: {
      color: palette.textMuted,
      fontSize: 12,
      lineHeight: 16,
    },
    kindBadge: {
      borderRadius: radii.pill,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderWidth: 1,
    },
    kindBadgeMerchant: {
      backgroundColor: palette.primarySoft,
      borderColor: palette.primary,
    },
    kindBadgeContact: {
      backgroundColor: palette.surfaceStrong,
      borderColor: palette.border,
    },
    kindBadgeText: {
      fontSize: 10,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.4,
    },
    kindBadgeTextMerchant: {
      color: palette.primaryStrong,
    },
    kindBadgeTextContact: {
      color: palette.textMuted,
    },
    footerDock: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.sm,
      paddingBottom: spacing.xl,
      backgroundColor: palette.background,
    },
    primaryButton: {
      minHeight: 54,
      borderRadius: radii.pill,
      backgroundColor: palette.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
    },
    primaryButtonDisabled: {
      opacity: 0.6,
    },
    primaryButtonText: {
      color: palette.white,
      fontSize: 15,
      fontWeight: "800",
    },
    secondaryButton: {
      minHeight: 54,
      borderRadius: radii.pill,
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: spacing.lg,
    },
    secondaryButtonText: {
      color: palette.primaryStrong,
      fontSize: 15,
      fontWeight: "800",
    },
    amountScreen: {
      flex: 1,
      paddingHorizontal: spacing.lg,
      gap: denseLayout ? spacing.xs : compactLayout ? spacing.sm : spacing.md,
    },
    amountHeroTop: {
      alignSelf: "stretch",
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    amountHero: {
      alignItems: "center",
      justifyContent: "center",
      paddingTop: 0,
      gap: denseLayout ? 4 : compactLayout ? spacing.xs : spacing.sm,
    },
    recipientLine: {
      color: palette.textMuted,
      fontSize: 13,
      fontWeight: "800",
    },
    // Offsets the back button's width so the label stays optically centred.
    recipientLineInline: {
      flex: 1,
      textAlign: "center",
      marginRight: 42,
    },
    amountDisplay: {
      alignItems: "center",
      justifyContent: "center",
      minHeight: amountDisplayMinHeight,
      paddingHorizontal: spacing.md,
      gap: spacing.xs,
    },
    amountValue: {
      flexShrink: 1,
      color: palette.primaryStrong,
      fontSize: amountValueFontSize,
      fontWeight: "900",
      textAlign: "center",
      letterSpacing: 0,
    },
    amountSuffix: {
      color: palette.textMuted,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 0.7,
    },
    amountMetaBlock: {
      gap: denseLayout ? 4 : compactLayout ? spacing.xs : spacing.sm,
    },
    balanceLabel: {
      color: palette.textMuted,
      fontSize: 12,
      fontWeight: "700",
      textAlign: "center",
    },
    noteWrap: {
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      paddingHorizontal: spacing.md,
      ...shadows.soft,
    },
    noteInput: {
      minHeight: denseLayout ? 38 : compactLayout ? 44 : 50,
      color: palette.text,
      fontSize: 15,
    },
    keypad: {
      gap: keypadGap,
    },
    keypadGap: {
      minHeight: focusedNoteGap,
    },
    keypadRow: {
      // Number pads read 1-2-3 left to right in every language, Arabic too.
      flexDirection: "row",
      direction: "ltr",
      gap: keypadGap,
    },
    keypadKey: {
      flex: 1,
      minHeight: keypadKeyHeight,
      borderRadius: radii.lg,
      backgroundColor: palette.surface,
      borderWidth: 1,
      borderColor: palette.border,
      alignItems: "center",
      justifyContent: "center",
      ...shadows.soft,
    },
    keypadKeyAction: {
      backgroundColor: palette.primarySoft,
    },
    keypadKeyText: {
      color: palette.text,
      fontSize: 24,
      fontWeight: "800",
    },
    sendDock: {
      paddingTop: denseLayout ? 4 : compactLayout ? spacing.xs : spacing.sm,
      paddingBottom: denseLayout ? spacing.md : compactLayout ? spacing.lg : spacing.xl,
    },
    swipeTrack: {
      minHeight: swipeTrackHeight,
      borderRadius: radii.pill,
      backgroundColor: palette.primaryStrong,
      justifyContent: "center",
      paddingHorizontal: 8,
      position: "relative",
      overflow: "hidden",
      ...shadows.card,
    },
    swipeTrackDisabled: {
      backgroundColor: palette.borderStrong,
    },
    swipeTrackText: {
      color: palette.white,
      textAlign: "center",
      fontSize: 15,
      fontWeight: "800",
      paddingHorizontal: 72,
    },
    swipeTrackTextDisabled: {
      color: palette.surface,
    },
    swipeThumb: {
      position: "absolute",
      left: 4,
      top: 4,
      bottom: 4,
      width: swipeThumbWidth,
      borderRadius: radii.pill,
      backgroundColor: palette.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    swipeThumbDisabled: {
      backgroundColor: palette.surfaceStrong,
    },
    stateScreen: {
      flex: 1,
      paddingHorizontal: spacing.lg,
      justifyContent: "space-between",
    },
    stateInner: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.md,
    },
    stateInnerCustomTip: {
      justifyContent: "flex-start",
      paddingTop: denseLayout ? spacing.xs : compactLayout ? spacing.sm : spacing.md,
    },
    resultIconWrap: {
      width: 140,
      height: 140,
      borderRadius: 70,
      alignItems: "center",
      justifyContent: "center",
      ...shadows.card,
    },
    resultIconWrapCompact: {
      width: 76,
      height: 76,
      borderRadius: 38,
    },
    resultIconSuccess: {
      backgroundColor: palette.success,
    },
    resultIconFailure: {
      backgroundColor: palette.danger,
    },
    resultIconUnconfirmed: {
      backgroundColor: palette.warning,
    },
    resultTitle: {
      color: palette.text,
      fontSize: 28,
      fontWeight: "800",
      textAlign: "center",
    },
    resultMessage: {
      color: palette.textMuted,
      fontSize: 15,
      lineHeight: 22,
      textAlign: "center",
      maxWidth: 320,
    },
    resultFooter: {
      gap: spacing.sm,
      paddingBottom: spacing.lg,
    },
    tipCard: {
      width: "100%",
      borderRadius: radii.xl,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surface,
      padding: spacing.md,
      gap: spacing.sm,
      ...shadows.soft,
    },
    tipTitle: {
      color: palette.text,
      fontSize: 16,
      fontWeight: "800",
      textAlign: "center",
    },
    tipBody: {
      color: palette.textMuted,
      fontSize: 13,
      textAlign: "center",
    },
    tipChoices: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
      justifyContent: "center",
    },
    tipChoice: {
      minWidth: 84,
      minHeight: 52,
      borderRadius: radii.pill,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceStrong,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: spacing.md,
      gap: 2,
    },
    tipChoiceActive: {
      borderColor: palette.primary,
      backgroundColor: palette.primarySoft,
    },
    tipChoiceDisabled: {
      opacity: 0.48,
    },
    tipChoiceText: {
      color: palette.text,
      fontWeight: "800",
      fontSize: 13,
    },
    tipChoiceTextActive: {
      color: palette.primaryStrong,
    },
    tipChoiceTextDisabled: {
      color: palette.textMuted,
    },
    tipChoiceAmountText: {
      color: palette.textMuted,
      fontSize: 11,
      fontWeight: "800",
    },
    tipChoiceAmountTextActive: {
      color: palette.primaryStrong,
    },
    customTipBlock: {
      width: "100%",
      gap: spacing.xs,
    },
    customTipLabel: {
      color: palette.textMuted,
      fontSize: 12,
      fontWeight: "800",
      textAlign: "center",
    },
    customTipInput: {
      minHeight: 50,
      borderRadius: radii.lg,
      borderWidth: 1,
      borderColor: palette.border,
      backgroundColor: palette.surfaceStrong,
      paddingHorizontal: spacing.md,
      color: palette.text,
      fontSize: 18,
      fontWeight: "800",
      textAlign: "center",
    },
    customTipInputDisabled: {
      opacity: 0.55,
    },
    tipMessageRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    tipMessageText: {
      color: palette.textMuted,
      fontSize: 13,
      fontWeight: "700",
    },
    tipMessageTextSuccess: {
      color: palette.success,
    },
    tipMessageTextError: {
      color: palette.danger,
    },
    tipMessageTextUnconfirmed: {
      color: palette.warning,
    },
    buttonRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
  });
}
