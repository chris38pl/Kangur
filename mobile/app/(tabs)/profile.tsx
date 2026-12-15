import { useAuth } from "@clerk/clerk-expo";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { type ReactNode, useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useTranslation } from "react-i18next";

import { Screen } from "@/components/Screen";
import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import {
  brand,
  colors,
  radius,
  spacing,
  typography,
} from "@/design-system/tokens";
import { BackIcon } from "@/features/auth/auth-icons";
import { useMe } from "@/features/auth/useMe";
import { clearLocalUserData } from "@/features/profile/clearLocalUserData";
import {
  ProfileIconBag,
  ProfileIconBell,
  ProfileIconCard,
  ProfileIconChevronRight,
  ProfileIconCrown,
  ProfileIconGlobe,
  ProfileIconHelp,
  ProfileIconHome,
  ProfileIconInfo,
  ProfileIconList,
  ProfileIconLogout,
  ProfileIconPalette,
  ProfileIconPeople,
  ProfileIconPerson,
  ProfileIconShield,
} from "@/features/profile/profile-icons";
import {
  THEME_OPTION_TEXT,
  ThemePickerSheet,
} from "@/features/profile/theme-picker-sheet";
import { useShoppingLists } from "@/features/shopping-list/useShoppingLists";
import { useThemePreference } from "@/features/theme/use-app-color-scheme";
import { useActiveWorkspace } from "@/features/workspace/useActiveWorkspace";
import { useWorkspaces } from "@/features/workspace/useWorkspaces";
import { useTabBarClearance } from "@/hooks/useSafeAreaLayout";
import { getAppBuildInfo } from "@/lib/app-build-info";
import i18n, { localeMeta, resolveAppLocale } from "@/lib/i18n";
import { goRoot } from "@/lib/navigation";
import { premiumHref } from "@/features/billing/premium-source";

function ProfileMenuRow({
  icon,
  title,
  value,
  showDivider,
  showChevron = true,
  onPress,
}: {
  icon: ReactNode;
  title: string;
  value?: string;
  showDivider?: boolean;
  showChevron?: boolean;
  onPress?: () => void;
}) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  const content = (
    <View
      style={{
        width: "100%",
        minHeight: 56,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: spacing[4],
        borderBottomWidth: showDivider ? 1 : 0,
        borderBottomColor: theme.border,
      }}
    >
      <View
        style={{
          width: 28,
          height: 28,
          marginRight: spacing[3],
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {icon}
      </View>

      <Text
        style={{
          ...typography.body,
          color: theme.text,
          flexGrow: 1,
          flexShrink: 1,
          fontWeight: "500",
          marginRight: spacing[2],
        }}
        numberOfLines={1}
      >
        {title}
      </Text>

      {value ? (
        <Text
          style={{
            ...typography.caption,
            color: theme.textMuted,
            marginRight: showChevron ? spacing[2] : 0,
            flexShrink: 0,
          }}
          numberOfLines={1}
        >
          {value}
        </Text>
      ) : null}

      {showChevron ? (
        <View
          style={{
            width: 20,
            height: 20,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <ProfileIconChevronRight color={theme.textMuted} size={16} />
        </View>
      ) : null}
    </View>
  );

  if (!onPress) {
    return content;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {({ pressed }) => (
        <View style={{ opacity: pressed ? 0.7 : 1 }}>{content}</View>
      )}
    </Pressable>
  );
}

function SectionCard({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  return (
    <View style={{ marginTop: spacing[6] }}>
      <Text
        style={{
          ...typography.headline,
          color: theme.text,
          marginBottom: spacing[3],
        }}
      >
        {title}
      </Text>
      <View
        style={{
          backgroundColor: theme.surface,
          borderRadius: radius.xl,
          borderWidth: 1,
          borderColor: theme.border,
          overflow: "hidden",
        }}
      >
        {children}
      </View>
    </View>
  );
}

function StatCell({
  icon,
  value,
  label,
}: {
  icon: ReactNode;
  value: number;
  label: string;
}) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  return (
    <View style={{ flex: 1, alignItems: "center", gap: spacing[1] }}>
      <View
        style={{
          width: 36,
          height: 36,
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 2,
        }}
      >
        {icon}
      </View>
      <Text style={{ ...typography.headline, color: theme.text, fontSize: 18 }}>
        {value}
      </Text>
      <Text
        style={{
          ...typography.caption,
          color: theme.textMuted,
          fontSize: 11,
          lineHeight: 14,
        }}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
}

export default function ProfileScreen() {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const tabClearance = useTabBarClearance();
  const router = useRouter();
  const { signOut, userId } = useAuth();
  const { data: me } = useMe();
  const queryClient = useQueryClient();

  const workspacesQuery = useWorkspaces();
  const { activeWorkspace, hydrated, queryWorkspaceId } = useActiveWorkspace(
    workspacesQuery.data,
  );
  const listsQuery = useShoppingLists(
    queryWorkspaceId,
    hydrated && Boolean(queryWorkspaceId),
  );

  const spacesCount = workspacesQuery.data?.length ?? 0;
  const lists = listsQuery.data ?? [];
  const listsCount = lists.length;
  const productsCount = lists.reduce((sum, list) => sum + list.itemCount, 0);
  const isPremium =
    workspacesQuery.data?.some((w) => w.plan === "premium") ?? false;

  const buildInfo = getAppBuildInfo();
  const appVersionLabel = buildInfo.isDevelopment
    ? t("about.developmentBuild")
    : buildInfo.build !== "-"
      ? t("about.versionWithBuild", {
          version: buildInfo.version,
          build: buildInfo.build,
        })
      : t("about.versionLine", { version: buildInfo.version });

  const languageLabel = localeMeta(resolveAppLocale(i18n.language)).nativeName;
  const themePreference = useThemePreference();
  const [themeSheetOpen, setThemeSheetOpen] = useState(false);

  const openAccount = () => {
    router.push("/account");
  };

  const openNotifications = () => {
    router.push("/notifications");
  };

  const onSignOut = async () => {
    console.info("[auth]", "SignOut", { clerkId: userId });
    const { Analytics } = await import("@/lib/analytics");
    Analytics.reset();
    await clearLocalUserData(queryClient);
    await signOut();
  };

  const goHome = () => {
    goRoot();
  };

  return (
    <Screen edges={["top"]} style={{ backgroundColor: theme.bg }}>
      <View
        style={{
          paddingHorizontal: spacing[4],
          paddingBottom: spacing[3],
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
          backgroundColor: theme.bg,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing[2],
          }}
        >
          <Pressable
            onPress={goHome}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("auth.back")}
            style={{
              width: 40,
              height: 40,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BackIcon size={20} />
          </Pressable>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              numberOfLines={1}
              style={{ ...typography.headline, color: theme.text }}
            >
              {t("profile.title")}
            </Text>
            <Text
              style={{
                ...typography.caption,
                color: theme.textMuted,
                marginTop: 2,
              }}
            >
              {t("profile.subtitle")}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing[6],
          paddingTop: spacing[5],
          paddingBottom: tabClearance,
        }}
      >
        <Pressable
          onPress={openAccount}
          accessibilityRole="button"
          accessibilityLabel={t("profile.accountDetails")}
          style={{
            backgroundColor: theme.section,
            borderRadius: radius.xl,
            borderWidth: 1,
            borderColor: `${brand.primary}33`,
            paddingTop: spacing[4],
            overflow: "hidden",
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: spacing[3],
              paddingHorizontal: spacing[4],
              paddingBottom: spacing[4],
            }}
          >
            <View
              style={{
                width: 56,
                height: 56,
                borderRadius: radius.full,
                backgroundColor: theme.backdrop,
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
              }}
            >
              <Image
                source={brandAssets.icon}
                style={{ width: 56, height: 56, resizeMode: "cover" }}
                accessibilityLabel=""
              />
            </View>

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{ ...typography.headline, color: theme.text }}
                numberOfLines={1}
              >
                {me?.displayName ?? t("name.fallback")}
              </Text>
              {me?.email ? (
                <Text
                  style={{
                    ...typography.caption,
                    color: theme.textMuted,
                    marginTop: 1,
                  }}
                  numberOfLines={1}
                >
                  {me.emailHidden ? t("profile.emailHiddenValue") : me.email}
                </Text>
              ) : null}
              {isPremium ? (
                <View
                  style={{
                    marginTop: spacing[2],
                    alignSelf: "flex-start",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    backgroundColor: scheme === "dark" ? theme.accent : "#EAF7F2",
                    borderRadius: radius.full,
                    paddingHorizontal: spacing[2] + 2,
                    paddingVertical: 3,
                  }}
                >
                  <ProfileIconCrown color={brand.unavailable} size={12} />
                  <Text
                    style={{
                      ...typography.caption,
                      fontWeight: "700",
                      color: theme.primary,
                      fontSize: 12,
                    }}
                  >
                    {t("profile.premium")}
                  </Text>
                </View>
              ) : null}
            </View>

            <ProfileIconChevronRight color={theme.textMuted} size={18} />
          </View>

          <View
            style={{
              flexDirection: "row",
              borderTopWidth: 1,
              borderTopColor: theme.border,
              paddingVertical: spacing[3],
              paddingHorizontal: spacing[2],
            }}
          >
            <StatCell
              icon={<ProfileIconHome color={theme.primary} size={28} />}
              value={spacesCount}
              label={t("profile.statSpaces")}
            />
            <View
              style={{
                width: 1,
                backgroundColor: theme.border,
                marginVertical: 4,
              }}
            />
            <StatCell
              icon={<ProfileIconList color={theme.primary} size={28} />}
              value={listsCount}
              label={t("profile.statLists")}
            />
            <View
              style={{
                width: 1,
                backgroundColor: theme.border,
                marginVertical: 4,
              }}
            />
            <StatCell
              icon={<ProfileIconBag color={theme.primary} size={28} />}
              value={productsCount}
              label={t("profile.statProducts")}
            />
          </View>
        </Pressable>

        <SectionCard title={t("profile.accountSection")}>
          <ProfileMenuRow
            icon={<ProfileIconPerson color={theme.primary} />}
            title={t("profile.accountDetails")}
            showDivider
            onPress={openAccount}
          />
          <ProfileMenuRow
            icon={<ProfileIconPeople color={theme.primary} />}
            title={t("profile.manageSpaces")}
            showDivider
            onPress={() => router.push("/(tabs)/workspace")}
          />
          <ProfileMenuRow
            icon={<ProfileIconCard color={theme.primary} />}
            title={t("profile.subscription")}
            showDivider
            onPress={() => router.push(premiumHref("profile"))}
          />
          <ProfileMenuRow
            icon={<ProfileIconBell color={theme.primary} />}
            title={t("profile.notifications")}
            showDivider
            onPress={openNotifications}
          />
          <ProfileMenuRow
            icon={<ProfileIconShield color={theme.primary} />}
            title={t("profile.privacy")}
            onPress={() => router.push("/privacy")}
          />
        </SectionCard>

        <SectionCard title={t("profile.settingsSection")}>
          <ProfileMenuRow
            icon={<ProfileIconGlobe color={theme.primary} />}
            title={t("profile.appLanguage")}
            value={languageLabel}
            showDivider
            onPress={() => router.push("/language")}
          />
          <ProfileMenuRow
            icon={<ProfileIconPalette color={theme.primary} />}
            title={t("profile.appTheme")}
            value={t(THEME_OPTION_TEXT[themePreference].title)}
            showDivider
            onPress={() => setThemeSheetOpen(true)}
          />
          <ProfileMenuRow
            icon={<ProfileIconHelp color={theme.primary} />}
            title={t("profile.helpSupport")}
            showDivider
            onPress={() => router.push("/help" as never)}
          />
          <ProfileMenuRow
            icon={<ProfileIconInfo color={theme.primary} />}
            title={t("profile.aboutApp")}
            value={appVersionLabel}
            onPress={() => router.push("/about" as never)}
          />
        </SectionCard>

        <Pressable
          onPress={() => void onSignOut()}
          accessibilityRole="button"
          accessibilityLabel={t("auth.signOut")}
          style={{
            marginTop: spacing[8],
            marginBottom: spacing[4],
            minHeight: 56,
            borderRadius: radius.full,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.border,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: spacing[2],
            paddingHorizontal: spacing[4],
          }}
        >
          <ProfileIconLogout color={theme.danger} size={18} />
          <Text style={{ ...typography.label, color: theme.danger }}>
            {t("auth.signOut")}
          </Text>
        </Pressable>
      </ScrollView>

      <ThemePickerSheet
        visible={themeSheetOpen}
        onClose={() => setThemeSheetOpen(false)}
      />
    </Screen>
  );
}
