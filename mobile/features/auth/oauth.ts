import * as Linking from "expo-linking";
import { Keyboard } from "react-native";
import type { useOAuth } from "@clerk/clerk-expo";

import {
  describeOAuthNoSession,
  type OAuthNoSession,
} from "@/features/auth/oauth-outcome";

type StartOAuthFlow = ReturnType<typeof useOAuth>["startOAuthFlow"];

export type ClerkOAuthProvider = "google" | "apple";

export type RunClerkOAuthResult = {
  createdSessionId: string | null;
  /** Why there is no session, for analytics and the message. Null with a session. */
  noSession: OAuthNoSession | null;
  /** From the tap to Clerk's answer. */
  elapsedMs: number;
};

/**
 * Shared Clerk OAuth start for sign-in / sign-up / account linking.
 * Does not activate the session — caller decides setActive + logging.
 */
export async function runClerkOAuth(input: {
  startOAuthFlow: StartOAuthFlow;
  redirectPath?: string;
}): Promise<RunClerkOAuthResult> {
  // The sign-in window opens over the screen: an open keyboard from the e-mail
  // field must not be in its way.
  Keyboard.dismiss();
  const startedAt = Date.now();
  const result = await input.startOAuthFlow({
    redirectUrl: Linking.createURL(input.redirectPath ?? "/"),
  });
  const createdSessionId = result.createdSessionId || null;
  return {
    createdSessionId,
    noSession: createdSessionId ? null : describeOAuthNoSession(result),
    elapsedMs: Date.now() - startedAt,
  };
}

/** DEV-only diagnostic (no tokens). Private Relay is logged, never branched on. */
export function logAuthSuccess(input: {
  event: "SignIn" | "SignUp" | "LinkProvider";
  provider: ClerkOAuthProvider | "email";
  email?: string | null;
  userId?: string | null;
  createdSession?: boolean;
}): void {
  if (!__DEV__) return;
  const email = input.email?.trim() ?? null;
  const isPrivateRelay =
    typeof email === "string" &&
    email.toLowerCase().endsWith("@privaterelay.appleid.com");
  console.info("[auth]", input.event, {
    provider: input.provider,
    email,
    isPrivateRelay,
    userId: input.userId ?? null,
    createdSession: Boolean(input.createdSession),
  });
}
