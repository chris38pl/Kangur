import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * iOS reads the app's languages from the binary, not from our JS catalogs.
 * Without this list the App Store shows "English" only and iOS keeps system
 * UI (permission prompts, pickers, Sign in with Apple) in English.
 *
 * Same ids as shared/locales.ts, which the config loader cannot import;
 * `pnpm test:locales` (backend) keeps the two in sync.
 * `native-locales/{id}.json` holds the translated permission prompts; English
 * stays in the plugin options below.
 */
const IOS_LANGUAGES = ["en", "pl", "de", "ru", "uk", "fr", "es", "it", "cs", "be"];

const IOS_LOCALIZED_STRINGS = Object.fromEntries(
  IOS_LANGUAGES.filter((id) => id !== "en").map((id) => [
    id,
    `./native-locales/${id}.json`,
  ]),
);

function shortCommit(): string | undefined {
  const raw =
    process.env.EAS_BUILD_GIT_COMMIT_HASH?.trim() ||
    process.env.EXPO_PUBLIC_GIT_COMMIT?.trim() ||
    "";
  if (!raw) return undefined;
  return raw.slice(0, 7);
}

type AppEnv = "development" | "preview" | "production";

function appEnv(): AppEnv {
  const raw = process.env.EXPO_PUBLIC_APP_ENV?.trim();
  if (raw === "preview" || raw === "production" || raw === "development") {
    return raw;
  }
  return process.env.NODE_ENV === "production" ? "production" : "development";
}

/**
 * Invitation links of the site open the app right away (Universal Links, App Links), when
 * the site vouches for it: backend/app/.well-known. Only the www host, which every link we
 * make uses: the bare domain redirects, and neither Apple nor Android follow a redirect
 * there. Only the store app claims them: Kangur DEV and Kangur TEST keep the browser, so
 * the store app on the same phone wins.
 */
const SITE_HOST = "www.getkangur.com";

/**
 * Three apps that sit side by side on one phone, each with its own id, name, link scheme
 * and icon, so none of them replaces another:
 * - development: "Kangur DEV", a dev client for Metro;
 * - preview: "Kangur TEST", installed from an EAS link against staging (EAS environment
 *   preview), to test a release before it goes to the stores;
 * - production: "Kangur", the store app.
 */
const VARIANTS: Record<
  AppEnv,
  {
    name: string;
    id: string;
    scheme: string;
    icon: string;
    iosIcon: string;
    androidForeground: string;
    androidMonochrome: string;
  }
> = {
  development: {
    name: "Kangur DEV",
    id: "app.kangur.dev",
    scheme: "kangur-dev",
    icon: "./assets/images/icon-dev.png",
    iosIcon: "./assets/images/icon-dev.png",
    androidForeground: "./assets/images/android-icon-foreground-dev.png",
    androidMonochrome: "./assets/images/android-icon-monochrome.png",
  },
  preview: {
    name: "Kangur TEST",
    id: "app.kangur.test",
    scheme: "kangur-test",
    icon: "./assets/images/icon-test.png",
    iosIcon: "./assets/images/icon-ios-test.png",
    androidForeground: "./assets/images/android-icon-foreground-test.png",
    androidMonochrome: "./assets/images/android-icon-monochrome-test.png",
  },
  production: {
    name: "Kangur",
    id: "app.kangur",
    scheme: "kangur",
    icon: "./assets/images/icon.png",
    iosIcon: "./assets/images/icon-ios.png",
    androidForeground: "./assets/images/android-icon-foreground.png",
    androidMonochrome: "./assets/images/android-icon-monochrome.png",
  },
};

export default ({ config }: ConfigContext): ExpoConfig => {
  const env = appEnv();
  const isDevApp = env === "development";
  const isStoreApp = env === "production";
  const variant = VARIANTS[env];

  return {
    ...config,
    name: variant.name,
    slug: "kangur",
    owner: "chris38pl",
    // The server tells app versions apart by this (X-Kangur-App-Version).
    version: "1.0.11",
    orientation: "portrait",
    icon: variant.icon,
    scheme: variant.scheme,
    // The app picks light or dark itself (Profil › Motyw aplikacji, light by default) and
    // tells the system through Appearance.setColorScheme. "automatic" lets "Jak w systemie"
    // follow the phone on iOS; a fixed "light" here would pin system dialogs to light.
    userInterfaceStyle: "automatic",
    ios: {
      supportsTablet: false,
      icon: variant.iosIcon,
      bundleIdentifier: variant.id,
      usesAppleSignIn: true,
      // Unset, not [], for the other apps: Expo writes even an empty list as the Associated
      // Domains entitlement, and their provisioning profiles do not have that capability.
      associatedDomains: isStoreApp ? [`applinks:${SITE_HOST}`] : undefined,
      infoPlist: {
        ITSAppUsesNonExemptEncryption: false,
      },
    },
    locales: IOS_LOCALIZED_STRINGS,
    android: {
      package: variant.id,
      googleServicesFile: "./google-services.json",
      // Expo Config types lag behind; required for LAN HTTP in development APKs.
      // @ts-expect-error Android.usesCleartextTraffic not in ExpoConfig typings yet
      usesCleartextTraffic: isDevApp,
      adaptiveIcon: {
        backgroundColor: "#DFF5EF",
        foregroundImage: variant.androidForeground,
        backgroundImage: "./assets/images/android-icon-background.png",
        monochromeImage: variant.androidMonochrome,
      },
      predictiveBackGestureEnabled: false,
      intentFilters: isStoreApp
        ? [
            {
              action: "VIEW",
              autoVerify: true,
              // The same paths as APP_LINK_PATHS in backend/lib/marketing/appLinks.ts.
              data: [
                { scheme: "https", host: SITE_HOST, path: "/invite" },
                { scheme: "https", host: SITE_HOST, path: "/invite/" },
                { scheme: "https", host: SITE_HOST, pathPattern: "/../invite" },
                { scheme: "https", host: SITE_HOST, pathPattern: "/../invite/" },
              ],
              category: ["BROWSABLE", "DEFAULT"],
            },
          ]
        : [],
      permissions: ["android.permission.RECORD_AUDIO"],
      // The Expo template asks to draw over other apps for the developer overlay. Released
      // builds do not need it, and in Poland it is known as a permission scammers ask for.
      blockedPermissions: isDevApp ? [] : ["android.permission.SYSTEM_ALERT_WINDOW"],
    },
    web: {
      bundler: "metro",
      output: "static",
      favicon: "./assets/images/favicon.png",
    },
    plugins: [
      "expo-router",
      [
        "expo-dev-client",
        {
          // Only DEV registers exp+kangur:// so Metro QR does not open Play build.
          addGeneratedScheme: isDevApp,
        },
      ],
      "expo-apple-authentication",
      [
        "expo-splash-screen",
        {
          image: "./assets/images/splash-icon.png",
          resizeMode: "contain",
          backgroundColor: "#FFFFFF",
        },
      ],
      // Android: the strip with the system buttons follows the theme picked in the app.
      "./plugins/with-navigation-bar-theme",
      [
        "expo-localization",
        // iOS only: writes CFBundleLocalizations. Android per-app language
        // would also change build.gradle and the manifest, so it stays off.
        { supportedLocales: { ios: IOS_LANGUAGES } },
      ],
      "expo-secure-store",
      [
        // Android status bar and notification header: the white Kangur head,
        // not the launcher icon (owner, 3 XII: it showed the old logo).
        "expo-notifications",
        { icon: "./assets/images/notification-icon.png", color: "#1E7F6E" },
      ],
      "expo-iap",
      [
        "expo-image-picker",
        {
          photosPermission:
            "Allow Kangur to access your photos to import shopping lists.",
          cameraPermission:
            "Allow Kangur to use the camera to capture shopping lists.",
        },
      ],
      [
        "expo-speech-recognition",
        {
          microphonePermission:
            "Allow Kangur to use the microphone to dictate shopping list items.",
          speechRecognitionPermission:
            "Allow Kangur to use speech recognition to dictate shopping list items.",
        },
      ],
      [
        "@sentry/react-native/expo",
        {
          organization: process.env.SENTRY_ORG ?? undefined,
          project: process.env.SENTRY_PROJECT ?? undefined,
          // Source-map upload: SENTRY_ORG + SENTRY_PROJECT + SENTRY_AUTH_TOKEN on EAS.
          // The Sentry Gradle plugin uploads native symbols and puts a ProGuard UUID
          // into the app. It does not upload mapping.txt: that upload answered 404
          // "Project does not exist" on EAS (1 XII) and failed the build, while JS
          // source maps and native symbols with the same token went through.
          // mapping.txt stays an EAS build artifact (eas.json) for Play Console and
          // can be sent to Sentry by hand: sentry-cli upload-proguard --uuid <UUID>.
          experimental_android: {
            enableAndroidGradlePlugin: true,
            includeProguardMapping: true,
            autoUploadProguardMapping: false,
          },
        },
      ],
      [
        "expo-build-properties",
        {
          android: {
            // R8 shrinks and optimises the release code: Play Console flags
            // DEX optimisation at 1% (Google's threshold 25%, deadline
            // February 2027) and 1.0.9 downloads 32 MB against a 16 MB median.
            enableMinifyInReleaseBuilds: true,
            enableShrinkResourcesInReleaseBuilds: true,
            // A class R8 strips here would break Premium only in release
            // builds, so the purchase bridge stays whole.
            extraProguardRules: [
              "-keep class expo.modules.iap.** { *; }",
              "-keep class dev.hyo.openiap.** { *; }",
            ].join("\n"),
          },
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      router: {},
      eas: {
        projectId: "8d080cd8-2957-4fc7-99cd-f894cacbc0cd",
      },
      appEnv: env,
      gitCommit: shortCommit(),
    },
  };
};
