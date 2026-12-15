import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";

import { useColorScheme } from "@/components/useColorScheme";
import { sheetScrim } from "@/design-system/theme";
import {
  colors,
  radius,
  shadows,
  spacing,
  typography,
  type ThemeColors,
} from "@/design-system/tokens";
import {
  setThemePreference,
  THEME_PREFERENCES,
  type ThemePreference,
} from "@/features/theme/theme-preference";
import { useThemePreference } from "@/features/theme/use-app-color-scheme";
import { track } from "@/lib/analytics";

type Props = {
  visible: boolean;
  onClose: () => void;
};

/** i18n keys of each option: name in the Profile row and the sheet, one-line hint. */
export const THEME_OPTION_TEXT: Record<ThemePreference, { title: string; hint: string }> = {
  light: { title: "profile.themeLight", hint: "profile.themeLightHint" },
  dark: { title: "profile.themeDark", hint: "profile.themeDarkHint" },
  system: { title: "profile.themeSystem", hint: "profile.themeSystemHint" },
};

/** Tiny phone in one palette: a title bar, two rows and a button. */
function MiniPhone({ palette }: { palette: ThemeColors }) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: palette.bg,
        paddingHorizontal: 5,
        paddingTop: 6,
        gap: 4,
      }}
    >
      <View
        style={{
          height: 4,
          width: 18,
          borderRadius: 2,
          backgroundColor: palette.text,
          opacity: 0.85,
        }}
      />
      <View
        style={{
          height: 9,
          borderRadius: 3,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
        }}
      />
      <View
        style={{
          height: 9,
          borderRadius: 3,
          backgroundColor: palette.surface,
          borderWidth: 1,
          borderColor: palette.border,
        }}
      />
      <View
        style={{ height: 6, borderRadius: 3, backgroundColor: palette.primary, marginTop: 1 }}
      />
    </View>
  );
}

/** Light, dark, or half and half for "follow the phone". */
function ThemePreview({ option, border }: { option: ThemePreference; border: string }) {
  return (
    <View
      style={{
        width: 44,
        height: 58,
        borderRadius: 9,
        overflow: "hidden",
        borderWidth: 1.5,
        borderColor: border,
        flexDirection: "row",
      }}
    >
      {option === "system" ? (
        <>
          <View style={{ flex: 1, overflow: "hidden" }}>
            <View style={{ width: 41, flex: 1 }}>
              <MiniPhone palette={colors.light} />
            </View>
          </View>
          <View style={{ flex: 1, overflow: "hidden", alignItems: "flex-end" }}>
            <View style={{ width: 41, flex: 1 }}>
              <MiniPhone palette={colors.dark} />
            </View>
          </View>
        </>
      ) : (
        <MiniPhone palette={option === "dark" ? colors.dark : colors.light} />
      )}
    </View>
  );
}

function Radio({ selected, color, border }: { selected: boolean; color: string; border: string }) {
  return (
    <View
      style={{
        width: 22,
        height: 22,
        borderRadius: 11,
        borderWidth: 2,
        borderColor: selected ? color : border,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {selected ? (
        <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: color }} />
      ) : null}
    </View>
  );
}

/**
 * Profil › Motyw aplikacji. Light is the default; the choice applies at once and is kept
 * on the device (also after signing out).
 */
export function ThemePickerSheet({ visible, onClose }: Props) {
  const { t } = useTranslation();
  const scheme = useColorScheme();
  const theme = colors[scheme];
  const insets = useSafeAreaInsets();
  const current = useThemePreference();

  const select = (option: ThemePreference) => {
    if (option !== current) {
      setThemePreference(option);
      track("app_theme_changed", { theme: option });
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("common.cancel")}
          onPress={onClose}
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: sheetScrim(scheme),
          }}
        />

        <View
          style={{
            backgroundColor: theme.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            paddingTop: spacing[3],
            paddingBottom: Math.max(insets.bottom, spacing[4]) + spacing[2],
            ...shadows.soft,
          }}
        >
          <View style={{ alignItems: "center", paddingBottom: spacing[3] }}>
            <View
              style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: theme.border }}
            />
          </View>

          <Text
            style={{
              ...typography.headline,
              color: theme.text,
              textAlign: "center",
              paddingHorizontal: spacing[6],
              marginBottom: spacing[4],
            }}
          >
            {t("profile.appTheme")}
          </Text>

          <View
            accessibilityRole="radiogroup"
            style={{
              marginHorizontal: spacing[5],
              backgroundColor: theme.bg,
              borderRadius: radius.xl,
              borderWidth: 1,
              borderColor: theme.border,
              overflow: "hidden",
            }}
          >
            {THEME_PREFERENCES.map((option, index) => {
              const selected = option === current;
              const text = THEME_OPTION_TEXT[option];
              return (
                <Pressable
                  key={option}
                  onPress={() => select(option)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${t(text.title)}. ${t(text.hint)}`}
                >
                  {/* The row is a View: a style function on Pressable is lost on phones. */}
                  {({ pressed }) => (
                    <View
                      style={{
                        minHeight: 76,
                        flexDirection: "row",
                        alignItems: "center",
                        paddingHorizontal: spacing[4],
                        paddingVertical: spacing[3],
                        gap: spacing[3],
                        borderBottomWidth: index < THEME_PREFERENCES.length - 1 ? 1 : 0,
                        borderBottomColor: theme.border,
                        backgroundColor: selected
                          ? theme.accent
                          : pressed
                            ? theme.section
                            : "transparent",
                      }}
                    >
                      <ThemePreview
                        option={option}
                        border={selected ? theme.primary : theme.border}
                      />
                      <View style={{ flex: 1 }}>
                        <Text style={{ ...typography.body, color: theme.text, fontWeight: "600" }}>
                          {t(text.title)}
                        </Text>
                        <Text
                          style={{ ...typography.caption, color: theme.textBody, marginTop: 2 }}
                        >
                          {t(text.hint)}
                        </Text>
                      </View>
                      <Radio selected={selected} color={theme.primary} border={theme.textMuted} />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
