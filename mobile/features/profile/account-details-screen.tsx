import { useClerk, useUser } from "@clerk/clerk-expo";
import * as ImagePicker from "expo-image-picker";
import { openSettings } from "expo-linking";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { FeedbackSheet } from "@/components/feedback-sheet";
import { Screen } from "@/components/Screen";
import { useColorScheme } from "@/components/useColorScheme";
import { useBrandAssets } from "@/hooks/useBrandAssets";
import {
  colors,
  radius,
  spacing,
  typography,
} from "@/design-system/tokens";
import { BackIcon } from "@/features/auth/auth-icons";
import { useMe } from "@/features/auth/useMe";
import { NameSheet } from "@/features/profile/name-sheet";
import { changePhoto, removePhoto } from "@/features/profile/profile-photo";
import { useSyncPhoto } from "@/features/profile/useSyncPhoto";
import {
  EmailOnlyPasswordRow,
  LoginMethodsSection,
} from "@/features/profile/login-methods-section";
import {
  ProfileIconCamera,
  ProfileIconChevronRight,
} from "@/features/profile/profile-icons";

function InfoRow({
  label,
  value,
  hint,
  trailing,
  showDivider,
  onPress,
}: {
  label: string;
  value: string;
  /** A quiet line under the value. */
  hint?: string;
  trailing?: ReactNode;
  showDivider?: boolean;
  onPress?: () => void;
}) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  const body = (
    <View
      style={{
        width: "100%",
        minHeight: 64,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: spacing[4],
        borderBottomWidth: showDivider ? 1 : 0,
        borderBottomColor: theme.border,
      }}
    >
      <View style={{ flex: 1, minWidth: 0, paddingVertical: spacing[3] }}>
        <Text style={{ ...typography.caption, color: theme.textMuted }}>
          {label}
        </Text>
        <Text
          style={{
            ...typography.body,
            color: theme.text,
            fontWeight: "600",
            marginTop: 2,
          }}
          numberOfLines={1}
        >
          {value}
        </Text>
        {hint ? (
          <Text style={{ ...typography.caption, color: theme.textMuted, marginTop: 2 }}>
            {hint}
          </Text>
        ) : null}
      </View>
      {trailing}
    </View>
  );

  if (!onPress) return body;

  return (
    <Pressable onPress={onPress} accessibilityRole="button">
      {({ pressed }) => (
        <View style={{ opacity: pressed ? 0.7 : 1 }}>{body}</View>
      )}
    </Pressable>
  );
}

function Card({ children }: { children: ReactNode }) {
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];

  return (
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
  );
}

export function AccountDetailsScreen() {
  const brandAssets = useBrandAssets();
  const { t } = useTranslation();
  const scheme = useColorScheme() ?? "light";
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const clerk = useClerk();
  const { user, isLoaded } = useUser();
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  /** The window that asks before the picture goes away. Null when it is closed. */
  const [removal, setRemoval] = useState<"asking" | "busy" | "failed" | null>(null);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const [nameOpen, setNameOpen] = useState(false);
  const me = useMe();
  const syncPhoto = useSyncPhoto();

  const showSoon = () => setComingSoonOpen(true);

  // The name the household sees, kept in Kangur (not the Clerk profile).
  const myName = me.data?.displayName ?? null;

  const clerkEmail =
    user?.primaryEmailAddress?.emailAddress ??
    user?.emailAddresses?.[0]?.emailAddress ??
    "-";
  const emailHidden =
    me.data?.emailHidden ?? clerkEmail.toLowerCase().endsWith("@privaterelay.appleid.com");
  const email = emailHidden ? t("profile.emailHiddenValue") : clerkEmail;

  const isEmailOnlyAuth =
    Boolean(user?.passwordEnabled) &&
    !(
      user?.externalAccounts.some(
        (account) =>
          account.provider === "google" || account.provider === "apple",
      ) ?? false
    );

  const avatarSource = user?.imageUrl
    ? { uri: user.imageUrl }
    : brandAssets.icon;

  const onChangePhoto = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t("feedback.permissionTitle"), t("profile.photoPermissionBody"), [
        { text: t("common.cancel") },
        {
          text: t("feedback.openSettings"),
          onPress: () => void openSettings(),
        },
      ]);
      return;
    }

    let asset: ImagePicker.ImagePickerAsset | undefined;
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });
      asset = result.assets?.[0];
    } catch {
      // A damaged picture, or one whose file is gone while the gallery still lists it.
      Alert.alert(t("profile.photoUnreadable"));
      return;
    }

    if (!asset || !user) return;

    setUploadingPhoto(true);
    try {
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      await changePhoto(user, blob);
      syncPhoto.mutate();
    } catch {
      Alert.alert(t("profile.changePhotoFailed"));
    } finally {
      setUploadingPhoto(false);
    }
  };

  const onRemovePhoto = async () => {
    setRemoval("busy");
    try {
      await removePhoto(clerk);
      syncPhoto.mutate();
      setRemoval(null);
    } catch {
      setRemoval("failed");
    }
  };

  return (
    <Screen edges={["top"]} style={{ backgroundColor: theme.section }}>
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
            minHeight: 40,
          }}
        >
          <Pressable
            onPress={() => {
              if (router.canGoBack()) router.back();
              else router.replace("/(tabs)/profile");
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={t("auth.back")}
            style={{
              width: 40,
              height: 40,
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1,
            }}
          >
            <BackIcon size={20} />
          </Pressable>

          <Text
            numberOfLines={1}
            style={{
              ...typography.headline,
              color: theme.text,
              position: "absolute",
              left: 48,
              right: 48,
              textAlign: "center",
            }}
          >
            {t("profile.accountScreenTitle")}
          </Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing[6],
          paddingTop: spacing[6],
          paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[6],
        }}
      >
        <View
          style={{
            alignItems: "center",
            marginBottom: user?.hasImage ? spacing[3] : spacing[6],
          }}
        >
          <View style={{ width: 112, height: 112 }}>
            <View
              style={{
                width: 112,
                height: 112,
                borderRadius: radius.full,
                backgroundColor: theme.backdrop,
                overflow: "hidden",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {isLoaded ? (
                <Image
                  source={avatarSource}
                  style={{ width: 112, height: 112, resizeMode: "cover" }}
                  accessibilityLabel=""
                />
              ) : (
                <ActivityIndicator color={theme.primary} />
              )}
            </View>

            <Pressable
              onPress={() => void onChangePhoto()}
              disabled={uploadingPhoto}
              accessibilityRole="button"
              accessibilityLabel={t("profile.changePhotoA11y")}
              style={{
                position: "absolute",
                right: 2,
                bottom: 2,
                width: 36,
                height: 36,
                borderRadius: radius.full,
                backgroundColor: theme.primary,
                borderWidth: 3,
                borderColor: theme.bg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {uploadingPhoto ? (
                <ActivityIndicator color={theme.onPrimary} size="small" />
              ) : (
                <ProfileIconCamera color={theme.onPrimary} size={16} />
              )}
            </Pressable>
          </View>

          {/* Only for a real picture: Clerk draws one for everybody else. */}
          {user?.hasImage ? (
            <Pressable
              onPress={() => setRemoval("asking")}
              disabled={uploadingPhoto}
              accessibilityRole="button"
              style={{
                minHeight: 44,
                marginTop: spacing[2],
                paddingHorizontal: spacing[4],
                justifyContent: "center",
              }}
            >
              <Text style={{ ...typography.label, color: theme.danger }}>
                {t("feedback.removePhoto")}
              </Text>
            </Pressable>
          ) : null}
        </View>

        <Card>
          <InfoRow
            label={t("name.fieldLabelProfile")}
            value={myName ?? t("name.add")}
            hint={t("name.profileHint")}
            showDivider
            onPress={() => setNameOpen(true)}
            trailing={
              <ProfileIconChevronRight color={theme.textMuted} size={16} />
            }
          />
          <InfoRow
            label={t("profile.emailLabel")}
            value={email}
            hint={emailHidden ? t("profile.emailHiddenHint") : undefined}
            showDivider={isEmailOnlyAuth}
            onPress={showSoon}
            trailing={
              <ProfileIconChevronRight color={theme.textMuted} size={16} />
            }
          />
          <EmailOnlyPasswordRow />
        </Card>

        <LoginMethodsSection />
      </ScrollView>

      <NameSheet
        visible={nameOpen}
        place="profile"
        currentName={myName}
        onClose={() => setNameOpen(false)}
      />

      <FeedbackSheet
        visible={removal !== null}
        image={brandAssets.deleteList}
        title={t("profile.removePhotoTitle")}
        body={t(
          removal === "failed"
            ? "profile.removePhotoFailed"
            : "profile.removePhotoBody",
        )}
        primaryLabel={t("feedback.removePhoto")}
        onPrimary={() => void onRemovePhoto()}
        secondaryLabel={t("common.cancel")}
        onSecondary={() => setRemoval(null)}
        primaryDestructive
        busy={removal === "busy"}
        imageWidth={200}
        imageHeight={200}
      />

      <FeedbackSheet
        visible={comingSoonOpen}
        image={brandAssets.createListMascot}
        title={t("profile.comingSoon")}
        body={t("profile.comingSoonBody")}
        primaryLabel={t("common.return")}
        onPrimary={() => setComingSoonOpen(false)}
      />
    </Screen>
  );
}
