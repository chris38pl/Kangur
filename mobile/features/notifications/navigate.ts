import type { QueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";

import type { Workspace } from "@/features/workspace/schemas";
import { setActiveWorkspaceId } from "@/features/workspace/useActiveWorkspace";
import { goRoot } from "@/lib/navigation";

import { joinedSpaceTarget, type JoinedSpaceTarget } from "./notification-open";
import type { AppNotification } from "./schemas";

type AppRouter = ReturnType<typeof useRouter>;

/**
 * Idempotent navigation from notification taps.
 * Prefer replace to avoid stacking Home/Shopping duplicates.
 * Informational types (WORKSPACE) mark-read only - no dedicated screen.
 */
export function navigateFromNotification(
  router: AppRouter,
  notification: AppNotification,
  queryClient: QueryClient,
): void {
  const payload = (notification.payload ?? {}) as Record<string, unknown>;

  // Someone joined with an invitation: the member list of that space shows them.
  const joined = joinedSpaceTarget(
    notification,
    queryClient.getQueryData<Workspace[]>(["workspaces"]),
  );
  if (joined) {
    void openJoinedSpace(router, queryClient, joined);
    return;
  }

  switch (notification.payloadType) {
    case "INVITE": {
      const invitationId =
        typeof payload.invitationId === "string" ? payload.invitationId : null;
      if (invitationId) {
        const q = new URLSearchParams({ notificationId: notification.id });
        router.replace(
          `/invite/id/${invitationId}?${q.toString()}` as never,
        );
      } else {
        router.replace("/(tabs)/workspace" as never);
      }
      return;
    }
    case "SHOPPING": {
      const listId = typeof payload.listId === "string" ? payload.listId : null;
      if (!listId) {
        goRoot();
        return;
      }
      // listId too: when the list is gone the server drops the notification, and the
      // screen still says "Tej listy już nie ma" for a push tapped later (8 XII 2026).
      const q = new URLSearchParams({ notificationId: notification.id, listId });
      if (payload.screen === "finish") {
        router.replace(
          `/notification/shopping-finished?${q.toString()}` as never,
        );
        return;
      }
      router.replace(
        `/notification/shopping-started?${q.toString()}` as never,
      );
      return;
    }
    case "LIST": {
      const q = new URLSearchParams({ notificationId: notification.id });
      if (typeof payload.listId === "string" && payload.listId) {
        q.set("listId", payload.listId);
      }
      router.replace(`/notification/list-created?${q.toString()}` as never);
      return;
    }
    case "WORKSPACE":
      // List deleted (and similar) - no detail screen.
      return;
    default:
      goRoot();
  }
}

/** The Space screen of the space someone joined, made active first; Start if the user left it. */
async function openJoinedSpace(
  router: AppRouter,
  queryClient: QueryClient,
  target: JoinedSpaceTarget,
): Promise<void> {
  if (target.kind === "start") {
    goRoot();
    return;
  }
  if (target.workspaceId) {
    try {
      await setActiveWorkspaceId(queryClient, target.workspaceId);
    } catch {
      // Phone storage failed: the Space screen still opens.
    }
  }
  router.replace("/(tabs)/workspace" as never);
}

export function iconForNotification(notification: AppNotification): string {
  switch (notification.type) {
    case "WORKSPACE_INVITATION":
      return "👤";
    case "SHOPPING_STARTED":
      return "🛒";
    case "SHOPPING_FINISHED":
      return "📋";
    case "SHOPPING_LIST_CREATED":
      return "📝";
    case "SHOPPING_LIST_DELETED":
      return "🗑️";
    case "WORKSPACE_MEMBER_JOINED":
      return "🙋";
    default:
      return "🔔";
  }
}
