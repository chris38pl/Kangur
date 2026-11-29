import type { EventPropsMap, InviteOpenedStep } from "@shared/analytics/events";

/**
 * Props of `invite_link_opened`. Pure (no Prisma, no PostHog), so `pnpm test:unit`
 * covers it. Only ids and kinds: never the address, the token or a name.
 */
export function inviteOpenedProps(input: {
  invitation: {
    id: string;
    workspaceId: string;
    kind: "email" | "link";
    createdAt: Date;
  };
  step: InviteOpenedStep;
  /** The signed-in person on the join screen; none before sign-in. */
  viewer?: { createdAt?: Date | null } | null;
  alreadyMember?: boolean;
}): EventPropsMap["invite_link_opened"] {
  const signedIn = Boolean(input.viewer);
  const createdAt = input.viewer?.createdAt ?? null;
  return {
    workspace_id: input.invitation.workspaceId,
    invitation_id: input.invitation.id,
    kind: input.invitation.kind,
    step: input.step,
    signed_in: signedIn,
    // An account older than the invitation existed before it; a newer one was
    // most likely made on the way to it.
    ...(createdAt
      ? { had_account: createdAt.getTime() < input.invitation.createdAt.getTime() }
      : {}),
    ...(signedIn ? { already_member: Boolean(input.alreadyMember) } : {}),
  };
}
