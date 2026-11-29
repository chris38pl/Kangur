import { UTApi } from "uploadthing/server";

import { prisma } from "@/lib/prisma";

import {
  removeUploadedFiles,
  uploadedFileKeys,
  type RemoveFilesOutcome,
} from "./uploadedFiles";

/**
 * Keys of the files this account uploaded (feedback pictures). Read before the account is
 * deleted, because the feedback rows go with it. A failure here never stops the deletion.
 */
export async function accountFileKeys(userId: string): Promise<string[]> {
  try {
    const rows = await prisma.feedback.findMany({
      where: { userId, attachmentKey: { not: null } },
      select: { attachmentKey: true },
    });
    return uploadedFileKeys(rows);
  } catch (error) {
    console.warn("[auth]", "AccountFilesListFailed", error);
    return [];
  }
}

/** Removes the files from UploadThing after the account is deleted. Never throws. */
export async function deleteAccountFiles(
  keys: string[],
): Promise<RemoveFilesOutcome> {
  const outcome = await removeUploadedFiles(keys, (batch) =>
    new UTApi().deleteFiles(batch),
  );
  if (outcome.kind === "removed") {
    console.info("[auth]", "AccountFilesDeleted", {
      count: outcome.count,
      deleted: outcome.deleted,
    });
  } else if (outcome.kind === "failed") {
    // The account stays deleted; the files can be removed by hand in UploadThing.
    console.warn("[auth]", "AccountFilesDeleteFailed", {
      count: outcome.count,
      reason: outcome.reason,
      keys,
    });
  }
  return outcome;
}
