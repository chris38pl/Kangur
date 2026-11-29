import { Analytics } from "@/lib/analytics";
import { hashInviteToken, isValidInviteRawToken } from "@/lib/invite/token";
import { isPrivateRelayEmail } from "@/lib/names/displayName";
import { prisma } from "@/lib/prisma";

import { inviteOpenedProps } from "./inviteOpened";

/**
 * The address an e-mail invitation went to, so the sign-in form on the invitation path can
 * have it filled in. Before sign-in, so it answers only to the secret token, which came in
 * that very e-mail. Nothing for a link, an invitation that no longer works, or an Apple
 * relay address.
 *
 * The app asks for it on the sign-in and sign-up screens of any invitation, so it is
 * also where `invite_link_opened` sees someone open one before signing in.
 */
export async function peekInvitation(
  rawToken: string,
  now: Date = new Date(),
): Promise<{ invitedEmail: string | null }> {
  const token = rawToken.trim();
  if (!isValidInviteRawToken(token)) return { invitedEmail: null };

  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashInviteToken(token) },
    select: {
      id: true,
      workspaceId: true,
      kind: true,
      email: true,
      status: true,
      expiresAt: true,
      createdAt: true,
    },
  });
  if (invitation) {
    // No person yet: the workspace is the distinct id, as for billing events.
    Analytics.track(
      "invite_link_opened",
      inviteOpenedProps({ invitation, step: "peek" }),
    );
  }
  if (
    !invitation ||
    invitation.kind !== "email" ||
    !invitation.email ||
    invitation.status !== "pending" ||
    invitation.expiresAt < now ||
    isPrivateRelayEmail(invitation.email)
  ) {
    return { invitedEmail: null };
  }
  return { invitedEmail: invitation.email };
}
