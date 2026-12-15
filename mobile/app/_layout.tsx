import { GestureHandlerRootView } from "react-native-gesture-handler";
import "react-native-reanimated";

import { ClerkProvider, useAuth } from "@clerk/clerk-expo";
import { tokenCache } from "@clerk/clerk-expo/token-cache";
import { Stack } from "expo-router";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import Constants from "expo-constants";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { type ReactNode, useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AppResultProvider } from "@/components/AppResultProvider";
import { useColorScheme } from "@/components/useColorScheme";
import { colors } from "@/design-system/tokens";
import { AppUpdateGate } from "@/features/app-update/AppUpdateGate";
import { useDataSyncEngineBootstrap } from "@/features/data-sync-engine/useBootstrap";
import { NotificationSyncTrigger } from "@/features/notifications/NotificationSyncTrigger";
import { loadThemePreference } from "@/features/theme/theme-preference";
import { WorkspaceListIndexSync } from "@/features/shopping-list/workspace-list-index-sync";
import { usePushRegistration } from "@/features/notifications/usePushRegistration";
import { AppStartupController } from "@/features/startup/AppStartupController";
import { WhatsNewGate } from "@/features/whats-new/WhatsNewGate";
import {
  bootLog,
  checkRequiredPublicEnv,
  hideNativeSplashLogged,
} from "@/lib/boot-diagnostics";
import { startAppOpenTracking } from "@/lib/analytics/app-open";
import { captureInstallReferrerOnce } from "@/lib/analytics/install-referrer";
import { getPostHog, isAnalyticsEnabled } from "@/lib/analytics/posthog";
import { setApiAppVersion } from "@/lib/api/client";
import { AppQueryProvider } from "@/lib/query/client";
import { SentryErrorBoundary } from "@/lib/sentry/ErrorBoundary";
import { initSentry } from "@/lib/sentry/init";
import { suppressClerkDevKeysWarning } from "@/lib/suppress-clerk-dev-warning";
import { suppressNestableDragMeasureLayoutWarning } from "@/lib/suppress-nestable-drag-measure-layout-warning";

import "../global.css";
import "@/lib/i18n";

bootLog("root_layout_module", "app/_layout.tsx evaluating");

// Before any request: the server tells app versions apart by this header.
setApiAppVersion(Constants.expoConfig?.version);
suppressClerkDevKeysWarning();
suppressNestableDragMeasureLayoutWarning();
// The stored light/dark choice settles under the brand splash, before any screen shows.
void loadThemePreference();
initSentry();
bootLog("root_layout_module", "initSentry done");

export { SentryErrorBoundary as ErrorBoundary };

export const unstable_settings = {
  initialRouteName: "index",
};

SplashScreen.preventAutoHideAsync().catch((e: unknown) => {
  bootLog(
    "splash_native_hide",
    `preventAutoHideAsync failed: ${e instanceof Error ? e.message : String(e)}`,
  );
});

const publishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

const lightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    primary: colors.light.primary,
    background: colors.light.bg,
    card: colors.light.surface,
    text: colors.light.text,
    border: colors.light.border,
    notification: colors.light.primary,
  },
};

const darkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: colors.dark.primary,
    background: colors.dark.bg,
    card: colors.dark.surface,
    text: colors.dark.text,
    border: colors.dark.border,
    notification: colors.dark.primary,
  },
};

/**
 * Side-effects that need Clerk context. Must stay nested under ClerkProvider
 * and must not replace the navigator (Expo Router needs Stack/Slot always mounted).
 * Native splash hide is owned by AppStartupController (brand handoff).
 */
function ClerkEffects({ children }: { children: ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();
  useEffect(() => {
    bootLog(
      "clerk_provider",
      `useAuth isLoaded=${String(isLoaded)} isSignedIn=${String(isSignedIn)}`,
    );
  }, [isLoaded, isSignedIn]);
  useDataSyncEngineBootstrap();
  usePushRegistration(Boolean(isSignedIn));
  return (
    <>
      <NotificationSyncTrigger enabled={Boolean(isSignedIn)} />
      <WorkspaceListIndexSync enabled={Boolean(isSignedIn)} />
      {children}
    </>
  );
}

function PostHogBootProbe() {
  useEffect(() => {
    const enabled = isAnalyticsEnabled();
    bootLog("posthog", `isAnalyticsEnabled=${String(enabled)}`);
    if (enabled) {
      const client = getPostHog();
      bootLog("posthog", `getPostHog client=${client ? "ok" : "null"}`);
      startAppOpenTracking();
      void captureInstallReferrerOnce();
    }
  }, []);
  return null;
}

function NavigationBootProbe() {
  useEffect(() => {
    bootLog("navigation_stack", "Stack mounted (ThemeProvider+Stack tree)");
  }, []);
  return null;
}

export default function RootLayout() {
  bootLog("root_layout_render", "RootLayout render()");
  const env = checkRequiredPublicEnv();
  const scheme = useColorScheme();

  if (!publishableKey) {
    void hideNativeSplashLogged("missing_clerk_key");
    throw new Error(
      `Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY (env missing: ${env.missing.join(",") || "none listed"})`,
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
          <AppQueryProvider>
            <ThemeProvider value={scheme === "dark" ? darkTheme : lightTheme}>
              {/* Clock and battery: light on the dark theme, dark on the light one. */}
              <StatusBar style={scheme === "dark" ? "light" : "dark"} />
              <AppResultProvider>
                <ClerkEffects>
                  <PostHogBootProbe />
                  <AppStartupController>
                    <NavigationBootProbe />
                    <AppUpdateGate>
                      <WhatsNewGate>
                        <Stack>
                          <Stack.Screen name="index" options={{ headerShown: false }} />
                          <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                          <Stack.Screen name="account" options={{ headerShown: false }} />
                          <Stack.Screen
                            name="change-password"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="notifications"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="notification-center"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen name="about" options={{ headerShown: false }} />
                          <Stack.Screen name="whats-new" options={{ headerShown: false }} />
                          <Stack.Screen name="help" options={{ headerShown: false }} />
                          <Stack.Screen name="feedback" options={{ headerShown: false }} />
                          <Stack.Screen name="privacy" options={{ headerShown: false }} />
                          <Stack.Screen name="language" options={{ headerShown: false }} />
                          <Stack.Screen name="premium" options={{ headerShown: false }} />
                          <Stack.Screen
                            name="platform-console"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="workspace-browser"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="platform-feedback"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="platform-feedback/[feedbackId]"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="invite/[token]"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="invite/id/[invitationId]"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="notification/shopping-started"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="notification/shopping-finished"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen
                            name="notification/list-created"
                            options={{ headerShown: false }}
                          />
                          <Stack.Screen name="list/[listId]" />
                        </Stack>
                      </WhatsNewGate>
                    </AppUpdateGate>

                  </AppStartupController>
                </ClerkEffects>
              </AppResultProvider>
            </ThemeProvider>
          </AppQueryProvider>
        </ClerkProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
