import { useAuth } from "@clerk/clerk-expo";
import { Redirect, Stack } from "expo-router";
import { useEffect } from "react";

import { bootLog } from "@/lib/boot-diagnostics";
import { pendingInvitePath } from "@/lib/invite/pending-invite";
import { pendingListLinkPath } from "@/lib/list-link/list-link-route";

export default function AuthLayout() {
  const { isSignedIn, isLoaded } = useAuth();

  useEffect(() => {
    bootLog(
      "first_screen",
      `auth/_layout isLoaded=${String(isLoaded)} isSignedIn=${String(isSignedIn)}`,
    );
  }, [isLoaded, isSignedIn]);

  if (!isLoaded) {
    return null;
  }

  if (isSignedIn) {
    // Signed in on the way to an invitation or a list from getkangur.com: back to it,
    // not to Home.
    return (
      <Redirect
        href={(pendingInvitePath() ?? pendingListLinkPath() ?? "/(tabs)") as never}
      />
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="sign-in" />
      <Stack.Screen name="sign-up" />
      <Stack.Screen name="forgot-password" />
    </Stack>
  );
}
