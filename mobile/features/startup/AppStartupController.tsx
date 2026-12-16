import { useAuth } from "@clerk/clerk-expo";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { StyleSheet, View } from "react-native";

import { BootDiagnosticsOverlay } from "@/components/BootDiagnosticsOverlay";
import { BrandedBootSplash } from "@/components/BrandedBootSplash";
import { useColorScheme } from "@/components/useColorScheme";
import { colors } from "@/design-system/tokens";
import {
  bootLog,
  hideNativeSplashLogged,
} from "@/lib/boot-diagnostics";

const MIN_MS = 850;
const MAX_MS = 1500;
/** The splash fades in 260 ms and reports back. After this long it goes without the report. */
const EXIT_MAX_MS = 1000;

/** Once per JS process - warm navigation must never re-show the brand splash. */
let coldStartSplashConsumed = false;

type StartupPhase = "enter" | "exit" | "done";

type AppStartupContextValue = {
  /** Call when signed-in home (or equivalent) is ready to reveal. */
  notifyBootReady: () => void;
  /** True while brand overlay is covering content (enter + exit). */
  isBrandSplashActive: boolean;
};

const AppStartupContext = createContext<AppStartupContextValue | null>(null);

export function useAppStartup(): AppStartupContextValue {
  const ctx = useContext(AppStartupContext);
  if (!ctx) {
    return {
      notifyBootReady: () => {},
      isBrandSplashActive: false,
    };
  }
  return ctx;
}

type Props = { children: ReactNode };

/**
 * Orchestrates cold-start brand boot. Covers loading - never invents waiting
 * beyond the min aesthetic window. Soft update lives in AppUpdateGate (sibling).
 */
export function AppStartupController({ children }: Props) {
  const theme = colors[useColorScheme() ?? "light"];
  const { isLoaded, isSignedIn } = useAuth();
  const [phase, setPhase] = useState<StartupPhase>(() =>
    coldStartSplashConsumed ? "done" : "enter",
  );
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const bootReadyRef = useRef(false);
  const startedAtRef = useRef(0);
  const exitRequestedRef = useRef(false);

  useEffect(() => {
    bootLog(
      "app_startup_controller",
      `mount phase=${phase} clerkLoaded=${String(isLoaded)} signedIn=${String(isSignedIn)}`,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount-only probe
  }, []);

  const requestExit = useCallback(() => {
    if (exitRequestedRef.current) return;
    if (phaseRef.current !== "enter") return;
    if (startedAtRef.current === 0) return;

    const elapsed = Date.now() - startedAtRef.current;
    const minOk = elapsed >= MIN_MS;
    const maxHit = elapsed >= MAX_MS;
    if (!(maxHit || (bootReadyRef.current && minOk))) return;

    exitRequestedRef.current = true;
    bootLog(
      "app_startup_controller",
      `exit phase start elapsed=${elapsed} bootReady=${String(bootReadyRef.current)}`,
    );
    setPhase("exit");
  }, []);

  const notifyBootReady = useCallback(() => {
    bootReadyRef.current = true;
    bootLog("boot_ready", "notifyBootReady()");
    requestExit();
  }, [requestExit]);

  // Hide native splash as soon as branded overlay (or app) is up - do not wait for Clerk.
  useEffect(() => {
    void hideNativeSplashLogged("AppStartupController.mount");
  }, []);

  // Timers: try exit at min and hard-cap at max.
  useEffect(() => {
    if (phase !== "enter") return;
    startedAtRef.current = Date.now();
    const tMin = setTimeout(() => requestExit(), MIN_MS);
    const tMax = setTimeout(() => requestExit(), MAX_MS);
    return () => {
      clearTimeout(tMin);
      clearTimeout(tMax);
    };
  }, [phase, requestExit]);

  // Signed-out: boot is ready once Clerk loaded (auth screens under overlay).
  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      // Defer to avoid cascading setState-in-effect lint on bootReady flag.
      queueMicrotask(() => notifyBootReady());
    }
  }, [isLoaded, isSignedIn, notifyBootReady]);

  const onExitComplete = useCallback(() => {
    coldStartSplashConsumed = true;
    bootLog("app_startup_controller", "brand splash exit complete → done");
    setPhase("done");
  }, []);

  // The end of the fade comes from an animation. Should it never report, the splash must still go.
  useEffect(() => {
    if (phase !== "exit") return;
    const timer = setTimeout(() => {
      bootLog("app_startup_controller", "splash fade did not report its end");
      onExitComplete();
    }, EXIT_MAX_MS);
    return () => clearTimeout(timer);
  }, [phase, onExitComplete]);

  const value = useMemo(
    () => ({
      notifyBootReady,
      isBrandSplashActive: phase === "enter" || phase === "exit",
    }),
    [notifyBootReady, phase],
  );

  const showSplash = phase === "enter" || phase === "exit";

  return (
    <AppStartupContext.Provider value={value}>
      {/* Shows through while the splash fades out; without it a white flash in dark. */}
      <View style={[styles.root, { backgroundColor: theme.bg }]}>
        {/*
          The app is never hidden here, the splash above only covers it. It used to fade in from
          opacity 0, and Reanimated could lose the final value (a busy start, the app left right
          after it), which left the whole screen empty until a restart.
        */}
        <View
          style={styles.root}
          collapsable={false}
          pointerEvents={phase === "enter" ? "none" : "auto"}
        >
          {children}
        </View>
        {showSplash ? (
          <BrandedBootSplash
            exiting={phase === "exit"}
            onExitComplete={onExitComplete}
          />
        ) : null}
        {process.env.EXPO_PUBLIC_BOOT_DIAG === "1" ? (
          <BootDiagnosticsOverlay bootComplete={phase === "done"} />
        ) : null}
      </View>
    </AppStartupContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
