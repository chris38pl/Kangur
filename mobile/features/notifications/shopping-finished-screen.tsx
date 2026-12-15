import { useAuth } from "@clerk/clerk-expo";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Screen } from "@/components/Screen";
import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import { brand, colors, radius, spacing, typography } from "@/design-system/tokens";
import { BackIcon } from "@/features/auth/auth-icons";
import {
  listNotifications,
  markNotificationRead,
} from "@/features/notifications/api";
import { formatNotificationTime } from "@/features/notifications/format-time";
import type { AppNotification } from "@/features/notifications/schemas";
import { NOTIFICATIONS_QUERY_KEY } from "@/features/notifications/useNotifications";
import {
  completeNotificationTaskAndOpen,
  dismissNotificationTask,
} from "@/features/notifications/notification-task-intent";
import { MissingCarryOverQuick } from "@/features/shopping-list/carry-over/missing-carry-over-quick";
import { ListUnavailableNotice } from "@/features/shopping-list/list-unavailable-notice";
import { useNotificationListGone } from "@/features/notifications/useNotificationListGone";

type ShoppingFinishedPayload = {
  listId?: string;
  listName?: string;
  listEmoji?: string;
  sessionId?: string;
  screen?: string;
  unavailableCount?: number;
  boughtCount?: number;
  itemCount?: number;
  workspaceId?: string;
  workspaceName?: string;
  workspaceIcon?: string;
  actorDisplayName?: string;
};

function paramString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return typeof value === "string" ? value : "";
}

function ListBagIcon({ size = 44 }: { size?: number }) {
  const brandAssets = useBrandAssets();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius.lg,
        backgroundColor: brand.accent,
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
      }}
    >
      <Image
        source={brandAssets.listBag}
        style={{
          width: size * 0.82,
          height: size * 0.82,
          resizeMode: "contain",
        }}
        accessibilityLabel=""
      />
    </View>
  );
}

export function ShoppingFinishedNotificationScreen() {
  const brandAssets = useBrandAssets();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const { getToken } = useAuth();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{
    notificationId?: string | string[];
    listId?: string | string[];
  }>();
  const notificationId = paramString(params.notificationId);

  const [notification, setNotification] = useState<AppNotification | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const run = async () => {
      if (!notificationId) {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
        return;
      }

      const cached = queryClient.getQueryData<{
        notifications: AppNotification[];
      }>(NOTIFICATIONS_QUERY_KEY);
      const fromCache = cached?.notifications.find(
        (n) => n.id === notificationId,
      );
      if (fromCache) {
        if (!cancelled) {
          setNotification(fromCache);
          setLoading(false);
        }
        return;
      }

      try {
        const token = await getToken();
        if (!token || cancelled) {
          if (!cancelled) {
            setError(true);
            setLoading(false);
          }
          return;
        }
        const list = await listNotifications(token);
        const found = list.notifications.find((n) => n.id === notificationId);
        if (!cancelled) {
          if (found) setNotification(found);
          else setError(true);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError(true);
          setLoading(false);
        }
      }
    };

    void run();
    return () => {
      cancelled = true;
    };
  }, [notificationId, getToken, queryClient]);

  const payload = (notification?.payload ?? {}) as ShoppingFinishedPayload;
  const listId = payload.listId || paramString(params.listId);
  /** The finished list was deleted later (from History): no summary to open. */
  const { gone: listGone, checking: listChecking } = useNotificationListGone(listId);
  const listName = payload.listName || "";
  const itemCount =
    typeof payload.itemCount === "number" ? payload.itemCount : 0;
  const boughtCount =
    typeof payload.boughtCount === "number" ? payload.boughtCount : 0;
  const unavailableCount =
    typeof payload.unavailableCount === "number"
      ? payload.unavailableCount
      : 0;
  const progress = itemCount > 0 ? Math.min(1, boughtCount / itemCount) : 0;
  /** 1.0.11: what was missing, with one button to add it to a list. */
  const showMissing = unavailableCount > 0 && listId.length > 0;

  const subtitle =
    unavailableCount > 0
      ? t("notifications.shoppingFinishedUnavailable", {
          count: unavailableCount,
        })
      : t("notifications.shoppingFinishedAllBought");

  const markRead = useCallback(async () => {
    if (!notificationId) return;
    try {
      const token = await getToken();
      if (!token) return;
      await markNotificationRead(token, notificationId);
      void queryClient.invalidateQueries({ queryKey: NOTIFICATIONS_QUERY_KEY });
    } catch {
      // best-effort
    }
  }, [getToken, notificationId, queryClient]);

  const goHome = useCallback(() => {
    dismissNotificationTask();
  }, []);

  const onBack = () => {
    void markRead();
    goHome();
  };

  const onMarkRead = async () => {
    setMarking(true);
    await markRead();
    setMarking(false);
    goHome();
  };

  const onOpenCarriedList = (targetListId: string) => {
    void markRead();
    completeNotificationTaskAndOpen(`/list/${targetListId}` as never);
  };

  const onOpenSummary = async () => {
    await markRead();
    if (!listId) {
      goHome();
      return;
    }
    const q = new URLSearchParams({ viewer: "1" });
    if (payload.actorDisplayName) {
      q.set("actor", payload.actorDisplayName);
    }
    completeNotificationTaskAndOpen(
      `/list/${listId}/shop/finish?${q.toString()}` as never,
    );
  };

  return (
    <Screen style={{ backgroundColor: theme.bg }}>
      <View
        style={{
          paddingHorizontal: spacing[4],
          paddingBottom: spacing[2],
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Pressable
          onPress={onBack}
          hitSlop={10}
          accessibilityRole="button"
          style={{
            width: 40,
            height: 40,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <BackIcon size={20} />
        </Pressable>
      </View>

      {loading || (listChecking && (error || !notification)) ? (
        <View
          style={{ flex: 1, alignItems: "center", justifyContent: "center" }}
        >
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : listGone ? (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing[6],
            paddingBottom: spacing[6] + insets.bottom,
            flexGrow: 1,
            justifyContent: "center",
          }}
        >
          <ListUnavailableNotice kind="gone" onHome={onBack} />
        </ScrollView>
      ) : error || !notification ? (
        <View
          style={{
            flex: 1,
            paddingHorizontal: spacing[6],
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <Text
            style={{
              ...typography.title,
              color: theme.text,
              textAlign: "center",
            }}
          >
            {t("notifications.detailMissingTitle")}
          </Text>
          <Pressable
            onPress={goHome}
            style={{
              marginTop: spacing[6],
              alignSelf: "stretch",
              backgroundColor: theme.primary,
              borderRadius: radius.full,
              paddingVertical: spacing[4],
              alignItems: "center",
            }}
          >
            <Text style={{ ...typography.label, color: theme.onPrimary }}>
              {t("invite.goHome")}
            </Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing[6],
            paddingBottom: spacing[6] + insets.bottom,
            alignItems: "center",
            flexGrow: 1,
          }}
        >
          <Image
            source={brandAssets.shoppingFinished}
            style={{
              width: showMissing ? 150 : 220,
              height: showMissing ? 150 : 220,
              resizeMode: "contain",
            }}
            accessibilityLabel=""
          />

          <View
            style={{
              marginTop: spacing[3],
              backgroundColor: theme.section,
              borderRadius: radius.full,
              paddingHorizontal: spacing[3],
              paddingVertical: spacing[1] + 2,
            }}
          >
            <Text style={{ ...typography.caption, color: theme.textBody }}>
              {formatNotificationTime(notification.createdAt, i18n.language)}
            </Text>
          </View>

          <Text
            style={{
              ...typography.title,
              fontSize: 22,
              lineHeight: 30,
              color: theme.text,
              textAlign: "center",
              marginTop: spacing[4],
              paddingHorizontal: spacing[2],
            }}
          >
            {notification.title}
          </Text>

          <Text
            style={{
              ...typography.body,
              color: theme.textMuted,
              textAlign: "center",
              marginTop: spacing[2],
            }}
          >
            {subtitle}
          </Text>

          <View
            style={{
              width: "100%",
              marginTop: spacing[5],
              backgroundColor: theme.surface,
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: theme.border,
              padding: spacing[4],
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: spacing[3],
              }}
            >
              <ListBagIcon size={44} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: spacing[2],
                  }}
                >
                  <Text
                    style={{
                      ...typography.headline,
                      color: theme.text,
                      flex: 1,
                    }}
                    numberOfLines={2}
                  >
                    {listName || t("notifications.shoppingFinishedListFallback")}
                  </Text>
                  {itemCount > 0 ? (
                    <Text
                      style={{
                        ...typography.caption,
                        color: theme.text,
                        fontWeight: "600",
                      }}
                    >
                      {t("notifications.shoppingFinishedBoughtRatio", {
                        bought: boughtCount,
                        total: itemCount,
                      })}
                    </Text>
                  ) : null}
                </View>
                <Text
                  style={{
                    ...typography.caption,
                    color: theme.textMuted,
                    marginTop: 2,
                  }}
                >
                  {t("notifications.productCount", { count: itemCount })}
                </Text>
              </View>
            </View>

            <View
              style={{
                marginTop: spacing[3],
                height: 8,
                borderRadius: radius.full,
                backgroundColor: theme.section,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${Math.round(progress * 100)}%`,
                  height: "100%",
                  backgroundColor: theme.primary,
                  borderRadius: radius.full,
                }}
              />
            </View>
          </View>

          {showMissing ? (
            <View style={{ width: "100%", marginTop: spacing[3] }}>
              <MissingCarryOverQuick
                sourceListId={listId}
                workspaceId={payload.workspaceId}
                onOpenList={onOpenCarriedList}
              />
            </View>
          ) : null}

          <Pressable
            onPress={() => void onOpenSummary()}
            style={{
              marginTop: showMissing ? spacing[5] : spacing[8],
              alignSelf: "stretch",
              backgroundColor: theme.primary,
              borderRadius: radius.full,
              paddingVertical: spacing[4],
              alignItems: "center",
            }}
          >
            <Text style={{ ...typography.label, color: theme.onPrimary }}>
              {t("notifications.viewSummary")}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void onMarkRead()}
            disabled={marking}
            hitSlop={8}
            style={{ marginTop: spacing[4], paddingVertical: spacing[2] }}
          >
            {marking ? (
              <ActivityIndicator color={theme.primary} />
            ) : (
              <Text
                style={{
                  ...typography.label,
                  color: theme.primary,
                  textAlign: "center",
                }}
              >
                {t("notifications.markAsRead")}
              </Text>
            )}
          </Pressable>
        </ScrollView>
      )}
    </Screen>
  );
}
