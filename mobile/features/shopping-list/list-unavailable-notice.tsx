import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { colors, radius, spacing, typography } from "@/design-system/tokens";

import type { ListAvailability } from "./list-availability";

type Props = {
  kind: Exclude<ListAvailability, "loading" | "ready">;
  /** "Wróć na Start". */
  onHome: () => void;
  /** Shown for "failed" only. */
  onRetry?: () => void;
  retrying?: boolean;
};

/**
 * A list that cannot be shown, said plainly, with a way out: the list screen and every
 * notification that leads to a list. Never an empty screen (owner, 8 XII 2026).
 */
export function ListUnavailableNotice({ kind, onHome, onRetry, retrying = false }: Props) {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  const copy =
    kind === "gone"
      ? {
          image: brandAssets.deleteList,
          title: t("list.missingTitle"),
          body: t("list.missingBody"),
        }
      : kind === "locked"
        ? {
            image: brandAssets.premiumUpgrade,
            title: t("history.limitTitle"),
            body: t("history.limitBody"),
          }
        : {
            image: brandAssets.error,
            title: t("list.loadFailedTitle"),
            body: t("list.loadFailedBody"),
          };
  const canRetry = kind === "failed" && onRetry != null;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        alignItems: "center",
        paddingVertical: spacing[8],
        paddingHorizontal: spacing[4],
      }}
    >
      <Image
        source={copy.image}
        style={{ width: 180, height: 180, resizeMode: "contain" }}
        accessibilityLabel=""
      />
      <Text
        accessibilityRole="header"
        style={{
          ...typography.title,
          color: theme.text,
          textAlign: "center",
          marginTop: spacing[4],
        }}
      >
        {copy.title}
      </Text>
      <Text
        style={{
          ...typography.body,
          color: theme.textMuted,
          textAlign: "center",
          marginTop: spacing[2],
        }}
      >
        {copy.body}
      </Text>

      <Pressable
        onPress={canRetry ? onRetry : onHome}
        disabled={canRetry && retrying}
        accessibilityRole="button"
        style={{
          marginTop: spacing[6],
          alignSelf: "stretch",
          minHeight: 52,
          backgroundColor: theme.primary,
          borderRadius: radius.full,
          paddingVertical: spacing[4],
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {canRetry && retrying ? (
          <ActivityIndicator color={theme.onPrimary} />
        ) : (
          <Text style={{ ...typography.label, color: theme.onPrimary }}>
            {canRetry ? t("auth.retry") : t("list.goStart")}
          </Text>
        )}
      </Pressable>

      {canRetry ? (
        <Pressable
          onPress={onHome}
          hitSlop={8}
          accessibilityRole="button"
          style={{ marginTop: spacing[4], paddingVertical: spacing[2] }}
        >
          <Text style={{ ...typography.label, color: theme.primary, textAlign: "center" }}>
            {t("list.goStart")}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
