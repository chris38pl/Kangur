import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { IconBell } from "@/components/tab-bar/tab-icons";
import { useColorScheme } from "@/components/useColorScheme";
import { colors, radius, spacing, typography } from "@/design-system/tokens";
import { useAdminBrowsingWorkspaceId } from "@/features/platform-workspaces/admin-browsing";
import type { Workspace } from "@/features/workspace/schemas";

import {
  NO_PUSH_ANSWERS,
  kangurSendsPushes,
  recordPushDecline,
  shouldShowPushPrompt,
} from "./push-ask";
import { describePushFailure } from "./push-error";
import { askForPushPermission } from "./push-permission";
import { reportPushFailure } from "./push-report";
import {
  savePushAnswers,
  setPushPermission,
  usePushAnswers,
  usePushPermission,
} from "./push-state";
import { useNotificationPreferences } from "./useNotifications";

const BUTTON_MIN_HEIGHT = 48;

/**
 * Home card that asks for notifications in a shared space only. The system
 * dialog shows after "Turn on". "Not now", or a "no" in the system dialog,
 * hides the card for 30 days, the second time for good (push-ask.ts).
 */
export function PushPromptCard({
  workspace,
}: {
  workspace: Pick<Workspace, "id" | "memberCount"> | null;
}) {
  const queryClient = useQueryClient();
  const prefsQuery = useNotificationPreferences();
  const permissionQuery = usePushPermission();
  const answersQuery = usePushAnswers();
  const { browsingId } = useAdminBrowsingWorkspaceId();
  const [asking, setAsking] = useState(false);

  // An admin looking into someone else's space is not part of it.
  const sharedWorkspace =
    workspace !== null &&
    workspace.memberCount > 1 &&
    workspace.id !== browsingId;

  const visible =
    asking ||
    shouldShowPushPrompt({
      platformOS: Platform.OS,
      permission: permissionQuery.data ?? null,
      sharedWorkspace,
      kangurNotificationsOn: kangurSendsPushes(prefsQuery.data),
      answers: answersQuery.data?.answers ?? null,
      nowMs: answersQuery.data?.readAtMs ?? 0,
    });
  if (!visible) return null;

  const decline = () =>
    savePushAnswers(
      queryClient,
      recordPushDecline(
        answersQuery.data?.answers ?? NO_PUSH_ANSWERS,
        Date.now(),
      ),
    );

  const onEnable = async () => {
    if (asking) return;
    setAsking(true);
    try {
      const permission = await askForPushPermission();
      setPushPermission(queryClient, permission);
      // A "no" in the system dialog is a "Not now" too.
      if (permission.status !== "granted") await decline();
    } catch (error) {
      reportPushFailure(describePushFailure("permission", error));
    } finally {
      setAsking(false);
    }
  };

  return (
    <PushPromptCardView
      asking={asking}
      onEnable={() => void onEnable()}
      onLater={() => void decline()}
    />
  );
}

/** The card itself, without the rules. */
export function PushPromptCardView({
  asking,
  onEnable,
  onLater,
}: {
  asking: boolean;
  onEnable: () => void;
  onLater: () => void;
}) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderRadius: radius.xl,
        borderWidth: 1,
        borderColor: theme.border,
        padding: spacing[4],
        marginBottom: spacing[5],
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: spacing[3],
        }}
      >
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            width: 40,
            height: 40,
            borderRadius: radius.full,
            backgroundColor: theme.accent,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <IconBell color={theme.primaryPressed} size={22} />
        </View>
        <Text
          style={{
            ...typography.label,
            color: theme.text,
            flex: 1,
          }}
        >
          {t("pushPermission.promptQuestion")}
        </Text>
      </View>

      <View
        style={{
          flexDirection: "row",
          gap: spacing[2],
          marginTop: spacing[4],
        }}
      >
        <Pressable
          onPress={onLater}
          disabled={asking}
          accessibilityRole="button"
          accessibilityState={{ disabled: asking }}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: BUTTON_MIN_HEIGHT,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: theme.border,
            backgroundColor: pressed ? theme.section : theme.surface,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[2],
          })}
        >
          <Text
            style={{
              ...typography.label,
              color: theme.textBody,
              textAlign: "center",
            }}
          >
            {t("pushPermission.promptLater")}
          </Text>
        </Pressable>
        <Pressable
          onPress={onEnable}
          disabled={asking}
          accessibilityRole="button"
          accessibilityHint={t("pushPermission.askHint")}
          accessibilityState={{ disabled: asking, busy: asking }}
          style={({ pressed }) => ({
            flex: 1,
            minHeight: BUTTON_MIN_HEIGHT,
            borderRadius: radius.md,
            backgroundColor: pressed ? theme.primaryPressed : theme.primary,
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[2],
          })}
        >
          {asking ? (
            <ActivityIndicator color={theme.onPrimary} />
          ) : (
            <Text
              style={{
                ...typography.label,
                color: theme.onPrimary,
                textAlign: "center",
              }}
            >
              {t("pushPermission.promptEnable")}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
