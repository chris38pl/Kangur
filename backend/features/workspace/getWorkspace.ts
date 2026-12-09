import { prisma } from "@/lib/prisma";
import { authorize } from "@/lib/authorize";

import { toWorkspaceDto, workspaceDtoInclude } from "./toWorkspaceDto";
import type { WorkspaceDTO } from "./schemas";

export async function getWorkspace(
  workspaceId: string,
  userId: string,
): Promise<WorkspaceDTO> {
  const { membership } = await authorize(workspaceId, userId);

  const workspace = await prisma.workspace.findUniqueOrThrow({
    where: { id: workspaceId },
    include: workspaceDtoInclude,
  });

  return toWorkspaceDto(workspace, membership.role);
}
