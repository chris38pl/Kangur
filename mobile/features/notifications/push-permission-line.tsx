import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useTranslation } from "react-i18next";

import { IconBell } from "@/components/tab-bar/tab-icons";
import { useColorScheme } from "@/components/useColorScheme";
import { colors, radius, spacing, typography } from "@/design-system/tokens";

import { kangurSendsPushes, pushPermissionLine } from "./push-ask";
import { describePushFailure } from "./push-error";
import { openSystemNotificationSettings } from "./push-permission";
import { reportPushFailure } from "./push-report";
import {
  PUSH_DEVICE,
  askSystemForPush,
  usePushAnswers,
  usePushPermission,
} from "./push-state";
import { useNotificationPreferences } from "./useNotifications";

/**
 * Quiet line in the notification settings and panel when Kangur would send
 * pushes but the phone does not show them. No pop-up: the person taps it.
 * After the system settings the permission is read again on return
 * (usePushRegistration), so the line goes away by itself.
 */
export function PushPermissionLine({
  style,
}: {
  style?: StyleProp<ViewStyle>;
}) {
  const queryClient = useQueryClient();
  const prefsQuery = useNotificationPreferences();
  const permissionQuery = usePushPermission();
  const answersQuery = usePushAnswers();
  const [asking, setAsking] = useState(false);

  const line = pushPermissionLine({
    device: PUSH_DEVICE,
    permission: permissionQuery.data ?? null,
    kangurNotificationsOn: kangurSendsPushes(prefsQuery.data),
    answers: answersQuery.data?.answers ?? null,
  });
  if (line === "none") return null;

  const onPress = async () => {
    if (asking) return;
    try {
      if (line === "blocked") {
        await openSystemNotificationSettings();
        return;
      }
      setAsking(true);
      await askSystemForPush(queryClient, "settings");
    } catch (error) {
      reportPushFailure(describePushFailure("permission", error));
    } finally {
      setAsking(false);
    }
  };

  return (
    <PushPermissionLineView
      line={line}
      phone={Platform.OS === "ios" ? "ios" : "android"}
      asking={asking}
      onPress={() => void onPress()}
      style={style}
    />
  );
}

function BellOffIcon({ color }: { color: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: 22,
        height: 22,
        alignItems: "center",
        justifyContent: "center",
        marginTop: 1,
      }}
    >
      <IconBell color={color} size={20} />
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          width: 22,
          height: 2,
          borderRadius: 1,
          backgroundColor: color,
          transform: [{ rotate: "-42deg" }],
        }}
      />
    </View>
  );
}

/** The line itself, without the rules. */
export function PushPermissionLineView({
  line,
  phone,
  asking,
  onPress,
  style,
}: {
  line: "turn-on" | "blocked";
  phone: "ios" | "android";
  asking: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const blocked = line === "blocked";
  const message = blocked
    ? phone === "ios"
      ? t("pushPermission.blockedIos")
      : t("pushPermission.blockedAndroid")
    : t("pushPermission.off");
  const action = blocked
    ? t("pushPermission.openSettings")
    : t("pushPermission.turnOn");

  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "flex-start",
          gap: spacing[3],
          backgroundColor: theme.section,
          borderRadius: radius.lg,
          borderWidth: 1,
          borderColor: theme.border,
          paddingTop: spacing[3],
          paddingBottom: spacing[1],
          paddingHorizontal: spacing[4],
        },
        style,
      ]}
    >
      <BellOffIcon color={theme.textMuted} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          style={{
            ...typography.body,
            fontSize: 15,
            lineHeight: 22,
            color: theme.textBody,
          }}
        >
          {message}
        </Text>
        <Pressable
          onPress={onPress}
          disabled={asking}
          hitSlop={{ top: 4, bottom: 4, left: 8, right: 8 }}
          accessibilityRole="button"
          accessibilityLabel={action}
          accessibilityHint={
            blocked
              ? t("pushPermission.openSettingsHint")
              : t("pushPermission.askHint")
          }
          accessibilityState={{ disabled: asking, busy: asking }}
          style={{
            alignSelf: "flex-start",
            minHeight: 44,
            justifyContent: "center",
          }}
        >
          {asking ? (
            <ActivityIndicator color={theme.primaryPressed} />
          ) : (
            <Text
              style={{
                ...typography.label,
                color: theme.primaryPressed,
              }}
            >
              {action}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}
