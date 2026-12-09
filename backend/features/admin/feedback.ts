import type { AdminUser } from "@/features/admin/auth";
import {
  FEEDBACK_MESSAGE,
  FEEDBACK_SCOPE_STATUSES,
  type FeedbackRow,
  type FeedbackStatusId,
} from "@/lib/admin/feedbackRules";
import type { ActionState } from "@/lib/admin/premiumRules";
import { prisma } from "@/lib/prisma";

/**
 * Every feedback row with its person and household, newest first. The app gets a few a week,
 * so the page filters and pages in memory, like the other panel tables.
 */
export async function loadFeedback(): Promise<FeedbackRow[]> {
  const rows = await prisma.feedback.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: {
      id: true,
      type: true,
      status: true,
      title: true,
      description: true,
      language: true,
      attachmentUrl: true,
      adminNote: true,
      appVersion: true,
      buildNumber: true,
      platform: true,
      deviceModel: true,
      osVersion: true,
      createdAt: true,
      workspaceId: true,
      user: {
        select: { id: true, email: true, displayName: true, lastNameInitial: true, accountTag: true },
      },
    },
  });

  const householdIds = [...new Set(rows.flatMap((row) => (row.workspaceId ? [row.workspaceId] : [])))];
  const households =
    householdIds.length > 0
      ? await prisma.workspace.findMany({ where: { id: { in: householdIds } }, select: { id: true, name: true } })
      : [];
  const householdById = new Map(households.map((home) => [home.id, home]));

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    status: row.status,
    title: row.title,
    description: row.description,
    language: row.language,
    attachmentUrl: row.attachmentUrl,
    adminNote: row.adminNote,
    appVersion: row.appVersion,
    buildNumber: row.buildNumber,
    platform: row.platform,
    deviceModel: row.deviceModel,
    osVersion: row.osVersion,
    createdAt: row.createdAt,
    person: row.user,
    household: row.workspaceId ? (householdById.get(row.workspaceId) ?? null) : null,
  }));
}

/** The number next to "Zgłoszenia" in the menu: new ones from ordinary accounts. */
export async function countNewFeedback(): Promise<number> {
  return prisma.feedback.count({ where: { status: "NEW", user: { accountTag: "regular" } } });
}

/** New and open feedback for the Przegląd card, with test and own accounts when switched on. */
export async function countFeedback(includeTagged: boolean): Promise<{ fresh: number; open: number }> {
  const accounts = includeTagged ? {} : { user: { accountTag: "regular" as const } };
  const [fresh, open] = await Promise.all([
    prisma.feedback.count({
      where: { status: { in: [...FEEDBACK_SCOPE_STATUSES.nowe] }, ...accounts },
    }),
    prisma.feedback.count({
      where: { status: { in: [...FEEDBACK_SCOPE_STATUSES.otwarte] }, ...accounts },
    }),
  ]);
  return { fresh, open };
}

/**
 * The status and the note, like the app's console (features/feedback/updateFeedback.ts): the
 * person's title, text and picture never change. `admin` was checked by the caller.
 */
export async function updateFeedbackStatus(
  admin: AdminUser,
  feedbackId: string,
  status: FeedbackStatusId,
  adminNote: string | null,
): Promise<ActionState> {
  const result = await prisma.feedback.updateMany({
    where: { id: feedbackId },
    data: { status, adminNote },
  });
  if (result.count === 0) return { status: "error", message: FEEDBACK_MESSAGE.missing };
  console.info("[feedback]", "Updated in the admin panel", { id: feedbackId, status, by: admin.id });
  return { status: "ok", message: FEEDBACK_MESSAGE.saved };
}
