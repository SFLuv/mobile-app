import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./AppText";
import { ThemedActivityIndicator } from "./ThemedActivityIndicator";
import { Palette, radii, spacing, useAppTheme } from "../theme";
import { t } from "../i18n";
import type {
  AppEventSurvey,
  AppEventSurveyAnswer,
  AppEventSurveyQuestion,
  AppEventSurveyResult,
} from "../types/app";

/*
 * An event's feedback survey, opened by scanning an already-redeemed QR code
 * again (or from the "take the survey" button after redeeming). Native rather
 * than the web page in an in-app browser, which would make people sign in a
 * second time. JS only, so it ships by OTA.
 *
 * The questions and the result message come from the backend in the language
 * the organizer wrote them in; everything else here is translated.
 */

type Phase = "form" | "sending" | "done";

export function EventSurveyModal({
  visible,
  survey,
  onSubmit,
  onClose,
  onFinished,
}: {
  visible: boolean;
  survey: AppEventSurvey | null;
  onSubmit: (answers: AppEventSurveyAnswer[]) => Promise<AppEventSurveyResult>;
  onClose: () => void;
  /** Leaves the survey for the wallet, after a bonus that is on its way. */
  onFinished: () => void;
}) {
  const { palette } = useAppTheme();
  const styles = useMemo(() => createStyles(palette), [palette]);

  const [phase, setPhase] = useState<Phase>("form");
  const [answers, setAnswers] = useState<Record<string, AppEventSurveyAnswer>>({});
  const [error, setError] = useState("");
  const [result, setResult] = useState<AppEventSurveyResult | null>(null);
  // Set only by a submit made just now, so reopening an answered survey
  // doesn't jump straight to the wallet.
  const [justSubmitted, setJustSubmitted] = useState(false);

  const send = useCallback(
    async (list: AppEventSurveyAnswer[]) => {
      setPhase("sending");
      setError("");
      try {
        setResult(await onSubmit(list));
        setJustSubmitted(true);
        setPhase("done");
      } catch (e) {
        setError((e as Error)?.message || t("surveys.couldNotSend"));
        setPhase("form");
      }
    },
    [onSubmit],
  );

  // Reset for each survey shown. Answered surveys go straight to their state:
  // a bonus that was refused or failed is claimed by sending again (the
  // backend keeps the original answers).
  useEffect(() => {
    if (!visible || !survey) {
      return;
    }
    setAnswers({});
    setError("");
    setResult(null);
    setJustSubmitted(false);
    if (survey.status === "answered") {
      if (survey.payoutState === "blocked" || survey.payoutState === "failed") {
        void send([]);
        return;
      }
      setResult({
        payoutState: survey.payoutState ?? "none",
        bonusSfluv: survey.bonusSfluv,
        message: t("surveys.alreadyAnswered"),
      });
      setPhase("done");
      return;
    }
    if (survey.status === "closed") {
      setResult({ payoutState: "none", bonusSfluv: 0, message: t("surveys.closed") });
      setPhase("done");
      return;
    }
    setPhase("form");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, survey?.eventId, survey?.status]);

  // A paid (or still confirming) bonus: show the "+N" for a moment, then go to
  // the wallet so they see it arrive. A bonus held or refused for a W-9 stays
  // on screen: its message says what to do next.
  const bonusOnItsWay =
    result?.payoutState === "paid" || result?.payoutState === "pending" || result?.payoutState === "none";
  // A ref, not a dependency: the parent passes a new function on every
  // render, which would keep restarting the timer.
  const onFinishedRef = useRef(onFinished);
  onFinishedRef.current = onFinished;
  useEffect(() => {
    if (!visible || phase !== "done" || !justSubmitted || !bonusOnItsWay) return;
    const timer = setTimeout(() => onFinishedRef.current(), 2500);
    return () => clearTimeout(timer);
  }, [visible, phase, justSubmitted, bonusOnItsWay]);

  const setAnswer = (q: AppEventSurveyQuestion, patch: Partial<AppEventSurveyAnswer>) =>
    setAnswers((prev) => ({ ...prev, [q.id]: { ...prev[q.id], ...patch, questionId: q.id } }));

  const submit = () => {
    if (!survey) return;
    for (const [i, q] of survey.questions.entries()) {
      const a = answers[q.id];
      const answered = Boolean(a && (a.rating != null || a.choice || (a.choices?.length ?? 0) > 0 || (a.text ?? "").trim()));
      if (q.required && !answered) {
        setError(t("surveys.questionNeedsAnswer", { number: i + 1 }));
        return;
      }
    }
    void send(Object.values(answers));
  };

  const renderQuestion = (q: AppEventSurveyQuestion, index: number) => (
    <View key={q.id} style={styles.question}>
      <Text style={styles.prompt}>
        {index + 1}. {q.prompt}
        {!q.required ? <Text style={styles.optional}> {t("surveys.optional")}</Text> : null}
      </Text>
      {q.kind === "rating" ? (
        <View>
          <View style={styles.ratingRow}>
            {Array.from({ length: q.scaleMax }, (_, i) => i + 1).map((n) => {
              const on = answers[q.id]?.rating === n;
              return (
                <Pressable
                  key={n}
                  style={[styles.ratingButton, on ? styles.ratingButtonOn : undefined]}
                  onPress={() => setAnswer(q, { rating: n })}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Text style={[styles.ratingText, on ? styles.ratingTextOn : undefined]}>{n}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.ratingLegend}>
            <Text style={styles.muted}>{t("surveys.ratingPoor")}</Text>
            <Text style={styles.muted}>{t("surveys.ratingGreat", { max: q.scaleMax })}</Text>
          </View>
        </View>
      ) : q.kind === "choice" ? (
        <View style={styles.choices}>
          {q.options.map((option) => {
            const on = answers[q.id]?.choice === option;
            return (
              <Pressable
                key={option}
                style={[styles.choice, on ? styles.choiceOn : undefined]}
                onPress={() => setAnswer(q, { choice: option })}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
              >
                <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={18} color={palette.primary} />
                <Text style={styles.choiceText}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : q.kind === "multi" ? (
        <View style={styles.choices}>
          <Text style={styles.muted}>{t("surveys.pickAll")}</Text>
          {q.options.map((option) => {
            const picked = answers[q.id]?.choices ?? [];
            const on = picked.includes(option);
            return (
              <Pressable
                key={option}
                style={[styles.choice, on ? styles.choiceOn : undefined]}
                // Kept in the survey's option order, whatever order they're tapped in.
                onPress={() => setAnswer(q, { choices: q.options.filter((o) => (o === option ? !on : picked.includes(o))) })}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                <Ionicons name={on ? "checkbox" : "square-outline"} size={18} color={palette.primary} />
                <Text style={styles.choiceText}>{option}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <TextInput
          value={answers[q.id]?.text ?? ""}
          onChangeText={(text) => setAnswer(q, { text })}
          style={styles.input}
          multiline
          maxLength={1000}
          placeholder={t("surveys.yourAnswer")}
          placeholderTextColor={palette.textMuted}
        />
      )}
    </View>
  );

  const doneTitle =
    result?.payoutState === "paid" && result.bonusSfluv > 0
      ? t("surveys.bonusPaidTitle", { amount: result.bonusSfluv })
      : t("surveys.thankYou");

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={phase === "sending" ? undefined : onClose}
    >
      <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={2}>
            {survey?.eventTitle || t("surveys.eventSurvey")}
          </Text>
          <Pressable onPress={onClose} disabled={phase === "sending"} hitSlop={10} accessibilityLabel={t("surveys.close")}>
            <Ionicons name="close" size={22} color={palette.primaryStrong} />
          </Pressable>
        </View>

        {!survey || phase === "sending" ? (
          <View style={styles.center}>
            <ThemedActivityIndicator />
            {phase === "sending" ? <Text style={styles.muted}>{t("surveys.sending")}</Text> : null}
          </View>
        ) : phase === "done" && result ? (
          <View style={styles.center}>
            <Ionicons
              name={result.payoutState === "blocked" || result.payoutState === "failed" ? "document-text-outline" : "checkmark-circle"}
              size={48}
              color={result.payoutState === "blocked" || result.payoutState === "failed" ? palette.primaryStrong : palette.success}
            />
            <Text style={styles.doneTitle}>{doneTitle}</Text>
            <Text style={styles.doneText}>{result.message}</Text>
            {justSubmitted && bonusOnItsWay ? <Text style={styles.muted}>{t("surveys.takingYouToWallet")}</Text> : null}
            <Pressable style={styles.primaryButton} onPress={onFinished}>
              <Text style={styles.primaryButtonText}>{t("surveys.goToWallet")}</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <Text style={styles.kicker}>{t("surveys.eventSurvey")}</Text>
            {survey.intro ? <Text style={styles.body}>{survey.intro}</Text> : null}
            {survey.bonusSfluv > 0 ? (
              <View style={styles.bonus}>
                <Text style={styles.bonusText}>{t("surveys.answerToGet", { amount: survey.bonusSfluv })}</Text>
              </View>
            ) : null}
            {survey.questions.map(renderQuestion)}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable style={styles.primaryButton} onPress={submit}>
              <Text style={styles.primaryButtonText}>
                {survey.bonusSfluv > 0 ? t("surveys.sendAndGet", { amount: survey.bonusSfluv }) : t("surveys.send")}
              </Text>
            </Pressable>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
}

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
    scroll: { padding: spacing.lg, gap: spacing.lg, paddingBottom: 60 },
    kicker: { fontSize: 12, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase", color: palette.textMuted },
    body: { fontSize: 15, color: palette.text, lineHeight: 21 },
    muted: { fontSize: 12, color: palette.textMuted },
    bonus: { borderRadius: radii.md, backgroundColor: palette.surfaceStrong, padding: spacing.md },
    bonusText: { fontSize: 14, fontWeight: "600", color: palette.primaryStrong },
    question: { gap: spacing.sm },
    prompt: { fontSize: 15, fontWeight: "600", color: palette.text, lineHeight: 21 },
    optional: { fontWeight: "400", color: palette.textMuted },
    ratingRow: { flexDirection: "row", gap: spacing.sm },
    ratingButton: {
      flex: 1,
      height: 48,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.md,
      backgroundColor: palette.surface,
    },
    ratingButtonOn: { borderColor: palette.primary, backgroundColor: palette.primary },
    ratingText: { fontSize: 18, fontWeight: "700", color: palette.text },
    ratingTextOn: { color: palette.white },
    ratingLegend: { flexDirection: "row", justifyContent: "space-between", marginTop: spacing.xs },
    choices: { gap: spacing.sm },
    choice: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 46,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: palette.surface,
    },
    choiceOn: { borderColor: palette.primary },
    choiceText: { flex: 1, fontSize: 15, color: palette.text },
    input: {
      minHeight: 88,
      borderWidth: 1,
      borderColor: palette.border,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: 10,
      fontSize: 15,
      color: palette.text,
      backgroundColor: palette.surface,
      textAlignVertical: "top",
    },
    error: { fontSize: 14, color: palette.danger },
    doneTitle: { fontSize: 22, fontWeight: "700", color: palette.text, textAlign: "center" },
    doneText: { fontSize: 15, color: palette.textMuted, textAlign: "center", lineHeight: 21 },
    primaryButton: {
      alignSelf: "stretch",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: palette.primary,
      borderRadius: radii.pill,
      paddingVertical: 14,
      marginTop: spacing.sm,
    },
    primaryButtonText: { color: palette.white, fontSize: 16, fontWeight: "700" },
  });
}
