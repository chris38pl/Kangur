import { prisma } from "@/lib/prisma";

import { toWorkspaceDto, workspaceDtoInclude } from "./toWorkspaceDto";
import type { WorkspaceDTO } from "./schemas";

export async function listWorkspaces(userId: string): Promise<WorkspaceDTO[]> {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: {
      workspace: { include: workspaceDtoInclude },
    },
    orderBy: { joinedAt: "asc" },
  });

  return memberships.map((m) => toWorkspaceDto(m.workspace, m.role));
}
