import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import SignatureScreen, { type SignatureViewRef } from "react-native-signature-canvas";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./AppText";
import { ThemedActivityIndicator } from "./ThemedActivityIndicator";
import { Palette, radii, spacing, useAppTheme } from "../theme";
import { t } from "../i18n";
import type { AppEventWaiver, AppEventWaiverSignature } from "../types/app";

/*
 * Signing an event's waivers inside the app's signup.
 *
 * The same fields and rules as the Forms page on sfluv.org (and the backend
 * checks them the same way): the exact current text, any choice the waiver
 * asks for, an under-18 section with a guardian's signature when the waiver
 * has one, a drawn signature, and agreement to sign electronically. The name
 * comes from the account; the email and event come from the signup.
 *
 * The signature pad is react-native-signature-canvas, which is JavaScript on
 * top of react-native-webview (already in the binary), so this ships by OTA.
 */

const CHOICES_TOKEN = "{{choices}}";
const PAD_HEIGHT = 170;

type PadKey = `${string}:participant` | `${string}:guardian`;

type WaiverAnswers = {
  choice: string;
  isMinor: boolean;
  guardianName: string;
  guardianRelationship: string;
};

const emptyAnswers: WaiverAnswers = { choice: "", isMinor: false, guardianName: "", guardianRelationship: "" };

export function EventWaiverModal({
  visible,
  eventTitle,
  defaultSignerName,
  loadWaivers,
  onSubmit,
  onClose,
  alreadySignedUp = false,
}: {
  /** Signing waivers for a signup that already exists, rather than signing up. */
  alreadySignedUp?: boolean;
  visible: boolean;
  eventTitle: string;
  defaultSignerName: string;
  /** The waivers this person still has to sign (already-signed ones filtered out). */
  loadWaivers: () => Promise<AppEventWaiver[]>;
  /** Signs up with the signatures. Resolves true when the signup went through. */
  onSubmit: (signatures: AppEventWaiverSignature[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [waivers, setWaivers] = useState<AppEventWaiver[]>([]);
  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">("loading");
  const [signerName, setSignerName] = useState(defaultSignerName);
  const [answers, setAnswers] = useState<Record<string, WaiverAnswers>>({});
  const [esign, setEsign] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Drawing and scrolling fight over the same finger, so the page holds still
  // while a pad is being signed.
  const [drawing, setDrawing] = useState(false);
  const pads = useRef<Record<string, SignatureViewRef | null>>({});
  const signatures = useRef<Record<string, string>>({});

  const reload = useCallback(async () => {
    setLoadState("loading");
    setError("");
    try {
      const next = await loadWaivers();
      setWaivers(next);
      setAnswers({});
      signatures.current = {};
      setLoadState("ready");
    } catch {
      setLoadState("error");
    }
  }, [loadWaivers]);

  useEffect(() => {
    if (visible) {
      setSignerName(defaultSignerName);
      setEsign(false);
      void reload();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on open only
  }, [visible]);

  const patch = (formId: string, changes: Partial<WaiverAnswers>) =>
    setAnswers((current) => ({ ...current, [formId]: { ...(current[formId] ?? emptyAnswers), ...changes } }));

  const submit = async () => {
    const name = signerName.trim();
    if (name.length < 2) return setError(t("waivers.enterYourFullName"));
    const out: AppEventWaiverSignature[] = [];
    for (const waiver of waivers) {
      const a = answers[waiver.formId] ?? emptyAnswers;
      const participant = signatures.current[`${waiver.formId}:participant`] ?? "";
      const guardian = signatures.current[`${waiver.formId}:guardian`] ?? "";
      if (waiver.choices.length > 0 && !a.choice) return setError(t("waivers.chooseAnOption", { title: waiver.title }));
      if (a.isMinor) {
        if (a.guardianName.trim().length < 2) return setError(t("waivers.enterGuardianName", { title: waiver.title }));
        if (!a.guardianRelationship.trim()) return setError(t("waivers.enterGuardianRelationship", { title: waiver.title }));
        if (!guardian) return setError(t("waivers.guardianMustSign", { title: waiver.title }));
      } else if (!participant) {
        return setError(t("waivers.pleaseSign", { title: waiver.title }));
      }
      out.push({
        formId: waiver.formId,
        version: waiver.version,
        signerName: name,
        choice: a.choice,
        isMinor: a.isMinor,
        guardianName: a.isMinor ? a.guardianName.trim() : "",
        guardianRelationship: a.isMinor ? a.guardianRelationship.trim() : "",
        signaturePng: participant,
        guardianSignaturePng: a.isMinor ? guardian : "",
        esignConsent: esign,
      });
    }
    // Nothing left to sign (it was all signed elsewhere since this opened): sign up as-is.
    if (waivers.length > 0 && !esign) return setError(t("waivers.agreeToSignElectronically"));

    setError("");
    setBusy(true);
    try {
      const ok = await onSubmit(out);
      if (!ok) {
        // A stale wording or a new waiver: show what is current.
        void reload();
      }
    } finally {
      setBusy(false);
    }
  };

  const renderPad = (key: PadKey, label: string) => (
    <View style={styles.padBlock}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.pad}>
        <SignatureScreen
          ref={(ref) => {
            pads.current[key] = ref;
          }}
          onBegin={() => setDrawing(true)}
          onEnd={() => {
            setDrawing(false);
            // Read on every stroke, so the latest signature is always to hand.
            pads.current[key]?.readSignature();
          }}
          onOK={(dataUrl) => {
            signatures.current[key] = dataUrl;
          }}
          onEmpty={() => {
            delete signatures.current[key];
          }}
          onClear={() => {
            delete signatures.current[key];
          }}
          autoClear={false}
          imageType="image/png"
          descriptionText=""
          webStyle={PAD_WEB_STYLE}
          style={styles.padCanvas}
        />
      </View>
      <Pressable
        onPress={() => {
          pads.current[key]?.clearSignature();
          delete signatures.current[key];
        }}
        hitSlop={8}
      >
        <Text style={styles.clearText}>{t("waivers.clearSignature")}</Text>
      </Pressable>
    </View>
  );

  const renderChoices = (waiver: AppEventWaiver) => {
    if (waiver.choices.length === 0) return null;
    const selected = answers[waiver.formId]?.choice ?? "";
    return (
      <View style={styles.choices}>
        {waiver.choicesPrompt ? <Text style={styles.fieldLabel}>{waiver.choicesPrompt}</Text> : null}
        {waiver.choices.map((choice) => {
          const on = selected === choice.id;
          return (
            <Pressable
              key={choice.id}
              style={[styles.choice, on ? styles.choiceOn : undefined]}
              onPress={() => patch(waiver.formId, { choice: choice.id })}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
            >
              <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={18} color={palette.primary} />
              <Text style={styles.choiceText}>
                <Text style={styles.choiceLabel}>{choice.label}</Text>
                {choice.description ? ` ${choice.description}` : ""}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={busy ? undefined : onClose}>
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={2}>
            {waivers.length > 1 ? t("waivers.signTheWaivers") : t("waivers.signTheWaiver")}
          </Text>
          <Pressable onPress={onClose} disabled={busy} hitSlop={10} accessibilityLabel={t("waivers.close")}>
            <Ionicons name="close" size={22} color={palette.primaryStrong} />
          </Pressable>
        </View>

        {loadState === "loading" ? (
          <View style={styles.center}>
            <ThemedActivityIndicator />
          </View>
        ) : loadState === "error" ? (
          <View style={styles.center}>
            <Text style={styles.body}>{t("waivers.couldNotLoad")}</Text>
            <Pressable style={styles.secondaryButton} onPress={() => void reload()}>
              <Text style={styles.secondaryButtonText}>{t("waivers.tryAgain")}</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} scrollEnabled={!drawing} keyboardShouldPersistTaps="handled">
            <Text style={styles.body}>
              {waivers.length === 0
                ? t("waivers.nothingLeftToSign")
                : alreadySignedUp
                  ? waivers.length > 1
                    ? t("waivers.alreadySignedUpIntroPlural", { title: eventTitle })
                    : t("waivers.alreadySignedUpIntro", { title: eventTitle })
                  : waivers.length > 1
                  ? t("waivers.introPlural", { title: eventTitle })
                  : t("waivers.intro", { title: eventTitle })}
            </Text>

            <Text style={styles.fieldLabel}>{t("waivers.yourFullName")}</Text>
            <TextInput
              value={signerName}
              onChangeText={setSignerName}
              style={styles.input}
              autoComplete="name"
              maxLength={120}
              placeholderTextColor={palette.textMuted}
            />

            {waivers.map((waiver) => {
              const a = answers[waiver.formId] ?? emptyAnswers;
              return (
                <View key={`${waiver.formId}-${waiver.version}`} style={styles.waiverCard}>
                  <Text style={styles.waiverTitle}>{waiver.title}</Text>
                  {waiver.summary ? <Text style={styles.muted}>{waiver.summary}</Text> : null}
                  <WaiverBody body={waiver.body} choices={renderChoices(waiver)} styles={styles} />
                  {!waiver.body.includes(CHOICES_TOKEN) ? renderChoices(waiver) : null}

                  {waiver.guardianSection ? (
                    <View style={styles.switchRow}>
                      <Text style={styles.switchLabel}>{t("waivers.participantIsUnder18")}</Text>
                      <Switch
                        value={a.isMinor}
                        onValueChange={(isMinor) => patch(waiver.formId, { isMinor })}
                        trackColor={{ false: palette.border, true: palette.primary }}
                      />
                    </View>
                  ) : null}

                  {renderPad(
                    `${waiver.formId}:participant`,
                    a.isMinor ? t("waivers.participantSignatureOptional") : t("waivers.yourSignature"),
                  )}

                  {a.isMinor ? (
                    <View style={styles.guardianBlock}>
                      <Text style={styles.muted}>{t("waivers.guardianStatement")}</Text>
                      <Text style={styles.fieldLabel}>{t("waivers.guardianName")}</Text>
                      <TextInput
                        value={a.guardianName}
                        onChangeText={(guardianName) => patch(waiver.formId, { guardianName })}
                        style={styles.input}
                        maxLength={120}
                      />
                      <Text style={styles.fieldLabel}>{t("waivers.guardianRelationship")}</Text>
                      <TextInput
                        value={a.guardianRelationship}
                        onChangeText={(guardianRelationship) => patch(waiver.formId, { guardianRelationship })}
                        style={styles.input}
                        maxLength={80}
                      />
                      {renderPad(`${waiver.formId}:guardian`, t("waivers.guardianSignature"))}
                    </View>
                  ) : null}
                </View>
              );
            })}

            {waivers.length > 0 ? (
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>
                  {waivers.length > 1 ? t("waivers.esignAgreementPlural") : t("waivers.esignAgreement")}
                </Text>
                <Switch value={esign} onValueChange={setEsign} trackColor={{ false: palette.border, true: palette.primary }} />
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={[styles.primaryButton, busy ? styles.buttonDisabled : undefined]}
              disabled={busy}
              onPress={() => void submit()}
            >
              {busy ? <ThemedActivityIndicator size="small" color={palette.white} /> : null}
              <Text style={styles.primaryButtonText}>
                {busy ? t("waivers.signingUp") : alreadySignedUp ? t("waivers.signAndSave") : t("waivers.signAndSignUp")}
              </Text>
            </Pressable>
            <Text style={styles.muted}>{t("waivers.copyEmailed")}</Text>
          </ScrollView>
        )}
      </View>
    </Modal>
  );
}

/**
 * The waiver text, using the same light markup as the website: "## " is a
 * heading, a blank line starts a paragraph, "- " lines are bullets, and
 * {{choices}} is where the options go.
 */
function WaiverBody({
  body,
  choices,
  styles,
}: {
  body: string;
  choices: React.ReactNode;
  styles: ReturnType<typeof createStyles>;
}) {
  const blocks = body.split(/\n\s*\n/).map((block) => block.trim()).filter(Boolean);
  return (
    <View style={styles.waiverBody}>
      {blocks.map((block, index) => {
        if (block === CHOICES_TOKEN) return <React.Fragment key={index}>{choices}</React.Fragment>;
        if (block.startsWith("## ")) {
          return (
            <Text key={index} style={styles.bodyHeading}>
              {block.slice(3)}
            </Text>
          );
        }
        if (block.startsWith("- ")) {
          return (
            <View key={index}>
              {block.split("\n").map((line, i) => (
                <Text key={i} style={styles.bodyText}>
                  {"• "}
                  {line.replace(/^\s*-\s*/, "")}
                </Text>
              ))}
            </View>
          );
        }
        return (
          <Text key={index} style={styles.bodyText}>
            {block}
          </Text>
        );
      })}
    </View>
  );
}

// The pad's own page: no buttons (ours are native), white so ink always shows.
const PAD_WEB_STYLE = `
  .m-signature-pad { box-shadow: none; border: none; margin: 0; width: 100%; height: 100%; }
  .m-signature-pad--body { border: none; }
  .m-signature-pad--footer { display: none; margin: 0; }
  body, html { width: 100%; height: 100%; background: #ffffff; }
`;

function createStyles(palette: Palette) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: palette.background },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.md,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.lg,
      paddingBottom: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: palette.border,
    },
    title: { flex: 1, fontSize: 18, fontWeight: "700", color: palette.text },
    center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.lg },
    scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: 60 },
    body: { fontSize: 15, color: palette.text, lineHeight: 21 },
    muted: { fontSize: 13, color: palette.textMuted, lineHeight: 18 },
    fieldLabel: { fontSize: 14, fontWeight: "600", color: palette.text, marginTop: spacing.xs },
    input: {
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      fontSize: 15,
      color: palette.text,
      backgroundColor: palette.surface,
    },
    waiverCard: {
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.sm,
      backgroundColor: palette.surface,
    },
    waiverTitle: { fontSize: 16, fontWeight: "700", color: palette.text },
    waiverBody: {
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.md,
      padding: spacing.md,
      backgroundColor: palette.surfaceStrong,
    },
    bodyHeading: { fontSize: 13, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase", color: palette.primaryStrong },
    bodyText: { fontSize: 14, lineHeight: 20, color: palette.text },
    choices: { gap: spacing.sm },
    choice: {
      flexDirection: "row",
      gap: spacing.sm,
      alignItems: "flex-start",
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.md,
      padding: spacing.sm,
    },
    choiceOn: { borderColor: palette.primary },
    choiceText: { flex: 1, fontSize: 14, color: palette.textMuted, lineHeight: 20 },
    choiceLabel: { fontWeight: "700", color: palette.text },
    switchRow: { flexDirection: "row", alignItems: "center", gap: spacing.md, marginTop: spacing.xs },
    switchLabel: { flex: 1, fontSize: 14, color: palette.text, lineHeight: 20 },
    padBlock: { gap: spacing.xs },
    pad: {
      height: PAD_HEIGHT,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.md,
      overflow: "hidden",
      backgroundColor: "#ffffff",
    },
    padCanvas: { flex: 1 },
    clearText: { fontSize: 13, color: palette.primary, fontWeight: "600" },
    guardianBlock: { gap: spacing.sm, marginTop: spacing.sm },
    error: { fontSize: 14, color: palette.danger },
    primaryButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      backgroundColor: palette.primary,
      borderRadius: radii.pill,
      paddingVertical: 14,
      marginTop: spacing.sm,
    },
    primaryButtonText: { color: palette.white, fontSize: 16, fontWeight: "700" },
    buttonDisabled: { opacity: 0.6 },
    secondaryButton: {
      borderWidth: 1,
      borderColor: palette.primary,
      borderRadius: radii.pill,
      paddingVertical: 10,
      paddingHorizontal: spacing.lg,
    },
    secondaryButtonText: { color: palette.primary, fontWeight: "600" },
  });
}
