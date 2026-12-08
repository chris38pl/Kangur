import { NextResponse } from "next/server";

import { archiveGoneListNotifications } from "@/features/notifications/archiveGoneListNotifications";
import { notificationRepository } from "@/features/notifications/notificationRepository";
import {
  hiddenNotificationTypes,
  presentNotifications,
} from "@/features/notifications/presentNotifications";
import { NotificationListResponseSchema } from "@/features/notifications/schemas";
import { ensureNotificationHandlersRegistered } from "@/features/notifications/registerHandlers";
import { ApiError } from "@/lib/auth/errors";
import { requireUser } from "@/lib/auth/requireUser";
import { readClientVersion } from "@/lib/clientVersion";
import { assertRateLimit } from "@/lib/rateLimit";

export async function GET(request: Request) {
  try {
    ensureNotificationHandlersRegistered();
    const { user } = await requireUser(request);
    assertRateLimit("notifications", user.id);
    const client = readClientVersion(request);
    const hiddenTypes = hiddenNotificationTypes(client);
    const [rows, unreadCount] = await Promise.all([
      notificationRepository.listForUser(user.id, { hiddenTypes }),
      notificationRepository.unreadCount(user.id, { hiddenTypes }),
    ]);
    // A list deleted (or a household left) since the notification was sent: it would
    // open an empty screen, so it leaves the list and the unread count (8 XII 2026).
    const gone = await archiveGoneListNotifications(user.id, rows);
    const visible = rows.filter((row) => !gone.has(row.id));
    const goneUnread = rows.filter(
      (row) => gone.has(row.id) && row.status === "UNREAD",
    ).length;

    const body = NotificationListResponseSchema.parse({
      unreadCount: Math.max(0, unreadCount - goneUnread),
      notifications: presentNotifications(visible, client),
    });

    return NextResponse.json(body);
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json(error.toJSON(), { status: error.status });
    }
    console.error("[notifications]", "ListFailed", error);
    return NextResponse.json(
      { code: "INVALID_TOKEN", message: "Unable to authenticate request." },
      { status: 401 },
    );
  }
}
