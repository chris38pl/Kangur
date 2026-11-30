import type { NotificationType } from "@prisma/client";

import { Analytics } from "@/lib/analytics";
import { prisma } from "@/lib/prisma";

import { preferencesChange, type NotificationSwitchKey } from "./preferencesChange";

export async function getOrCreateNotificationPreferences(userId: string) {
  return prisma.userNotificationPreferences.upsert({
    where: { userId },
    create: { userId },
    update: {},
  });
}

/** Saves switches from the app's settings; `notification_preferences_changed` when one moved. */
export async function updateNotificationPreferences(
  userId: string,
  data: Partial<Record<NotificationSwitchKey, boolean>>,
) {
  const before = await getOrCreateNotificationPreferences(userId);
  const updated = await prisma.userNotificationPreferences.update({
    where: { userId },
    data,
  });
  const change = preferencesChange(before, updated);
  if (change) {
    Analytics.track("notification_preferences_changed", change, userId);
  }
  return updated;
}

export function prefAllowsType(
  prefs: {
    silentMode: boolean;
    workspaceInvitations: boolean;
    shoppingStarted: boolean;
    shoppingFinished: boolean;
    shoppingListCreated: boolean;
    shoppingListDeleted: boolean;
  },
  type: NotificationType,
): boolean {
  if (prefs.silentMode) return false;

  switch (type) {
    case "WORKSPACE_INVITATION":
    // "Workspace invitations" covers both sides: invited, and someone used your invitation.
    case "WORKSPACE_MEMBER_JOINED":
      return prefs.workspaceInvitations;
    case "SHOPPING_STARTED":
      return prefs.shoppingStarted;
    case "SHOPPING_FINISHED":
      return prefs.shoppingFinished;
    case "SHOPPING_LIST_CREATED":
      return prefs.shoppingListCreated;
    case "SHOPPING_LIST_DELETED":
      return prefs.shoppingListDeleted;
    default:
      return false;
  }
}
