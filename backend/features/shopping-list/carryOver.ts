import { Prisma, type ShoppingList, type ShoppingListCarryOver } from "@prisma/client";

import { conflict, notFound, validationError } from "@/lib/auth/errors";
import { authorizeList } from "@/lib/authorize";
import { appendShoppingEvent } from "@/lib/events/appendShoppingEvent";
import { resolveDisplayName } from "@/lib/names/displayName";
import { prisma } from "@/lib/prisma";

import { CARRY_OVER_STATUSES, planCarryOver } from "./carryOverPlan";
import { normalizeShoppingListName } from "./normalizeName";
import type { CarryOverDTO, CarryOverResponse } from "./schemas";
import { toShoppingListDto } from "./toShoppingListDto";

const NEW_LIST_EMOJI = "🛒";

export type CarryOverTarget =
  | { kind: "new"; name: string }
  | { kind: "list"; listId: string };

type CarryOverRow = ShoppingListCarryOver & {
  targetList: ShoppingList;
  actor: { displayName: string | null; email: string };
};

const withTargetAndActor = {
  targetList: true,
  actor: { select: { displayName: true, email: true } },
} as const;

function toCarryOverDto(row: CarryOverRow): CarryOverDTO {
  return {
    listId: row.targetList.id,
    listName: row.targetList.name,
    listEmoji: row.targetList.emoji,
    listStatus: row.targetList.status,
    actorUserId: row.actorUserId,
    actorDisplayName: resolveDisplayName(row.actor),
    itemCount: row.itemCount,
    createdNew: row.createdNew,
    createdAt: row.createdAt.toISOString(),
  };
}

async function countItems(listId: string): Promise<number> {
  return prisma.shoppingItem.count({
    where: { listId, status: { not: "removed" } },
  });
}

/** A carry-over whose target was deleted no longer counts: the products can go again. */
async function findLiveCarryOver(sourceListId: string): Promise<CarryOverRow | null> {
  const row = await prisma.shoppingListCarryOver.findUnique({
    where: { sourceListId },
    include: withTargetAndActor,
  });
  if (!row || row.targetList.status === "deleted") return null;
  return row;
}

async function alreadyResponse(row: CarryOverRow): Promise<CarryOverResponse> {
  return {
    status: "already",
    carryOver: toCarryOverDto(row),
    list: toShoppingListDto({
      ...row.targetList,
      itemCount: await countItems(row.targetList.id),
    }),
    addedCount: 0,
    skippedCount: 0,
  };
}

/** GET: has anyone added the missing products of this list somewhere yet? */
export async function getCarryOver(input: {
  listId: string;
  userId: string;
}): Promise<CarryOverDTO | null> {
  const { list } = await authorizeList(input.listId, input.userId, {
    allowArchived: true,
  });
  const row = await findLiveCarryOver(list.id);
  return row ? toCarryOverDto(row) : null;
}

/**
 * POST: add the picked products of a finished (or finishing) list to a new list or to an open
 * list of the same space. Once per source list: a second call, also by another person, adds
 * nothing and says where they went. Names already on the target are not added twice.
 */
export async function carryOverMissing(input: {
  listId: string;
  userId: string;
  itemIds: string[];
  target: CarryOverTarget;
}): Promise<CarryOverResponse> {
  const { list: source } = await authorizeList(input.listId, input.userId, {
    allowArchived: true,
  });

  const before = await findLiveCarryOver(source.id);
  if (before) return alreadyResponse(before);

  const newName =
    input.target.kind === "new" ? normalizeShoppingListName(input.target.name) : null;
  if (newName !== null && (newName.length < 1 || newName.length > 64)) {
    throw validationError("Name must be between 1 and 64 characters.");
  }

  let existingTarget: ShoppingList | null = null;
  if (input.target.kind === "list") {
    if (input.target.listId === source.id) {
      throw validationError("The target must be another list.");
    }
    existingTarget = await prisma.shoppingList.findFirst({
      where: { id: input.target.listId, workspaceId: source.workspaceId },
    });
    if (!existingTarget || existingTarget.status === "deleted") {
      throw notFound("Target list not found.");
    }
    if (existingTarget.status !== "active") {
      throw conflict("The target list is not open.");
    }
  }

  const sourceItems = await prisma.shoppingItem.findMany({
    where: {
      listId: source.id,
      status: { in: [...CARRY_OVER_STATUSES] },
      OR: [{ id: { in: input.itemIds } }, { clientId: { in: input.itemIds } }],
    },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  if (sourceItems.length === 0) {
    throw validationError("None of the picked products can be carried over.");
  }

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      // A carry-over to a list deleted since then is cleared, so the unique row is free.
      await tx.shoppingListCarryOver.deleteMany({
        where: { sourceListId: source.id, targetList: { status: "deleted" } },
      });

      let target: ShoppingList;
      let targetItems: { name: string; normalizedName: string | null }[] = [];
      let nextSortOrder = 0;

      if (existingTarget) {
        target = existingTarget;
        targetItems = await tx.shoppingItem.findMany({
          where: { listId: target.id, status: { not: "removed" } },
          select: { name: true, normalizedName: true },
        });
        const last = await tx.shoppingItem.findFirst({
          where: { listId: target.id },
          orderBy: [{ sortOrder: "desc" }, { createdAt: "desc" }],
          select: { sortOrder: true },
        });
        nextSortOrder = (last?.sortOrder ?? -1) + 1;
      } else {
        target = await tx.shoppingList.create({
          data: {
            workspaceId: source.workspaceId,
            name: newName ?? source.name,
            emoji: NEW_LIST_EMOJI,
            isUntitled: false,
            categoryOrder: source.categoryOrder,
            status: "active",
            createdByUserId: input.userId,
          },
        });
      }

      const plan = planCarryOver({
        sourceItems,
        pickedIds: input.itemIds,
        targetItems,
      });

      for (const [index, item] of plan.add.entries()) {
        const created = await tx.shoppingItem.create({
          data: {
            listId: target.id,
            name: item.name,
            normalizedName: item.normalizedName ?? item.name.toLowerCase(),
            amount: item.amount,
            note: item.note,
            category: item.category,
            status: "pending",
            sortOrder: nextSortOrder + index,
            addedByUserId: input.userId,
            updatedByUserId: input.userId,
          },
        });
        if (existingTarget) {
          await appendShoppingEvent(tx, {
            listId: target.id,
            actorUserId: input.userId,
            type: "item_created",
            payload: {
              itemId: created.id,
              clientId: null,
              category: created.category,
              status: created.status,
              carriedFromListId: source.id,
            },
          });
        }
      }

      if (!existingTarget) {
        await appendShoppingEvent(tx, {
          listId: target.id,
          actorUserId: input.userId,
          type: "list_created",
          payload: {
            action: "carry_over",
            sourceListId: source.id,
            itemCount: plan.add.length,
          },
        });
      } else if (plan.add.length > 0) {
        // Bumps updatedAt, so the list moves up on Home like after any edit.
        await tx.shoppingList.update({
          where: { id: target.id },
          data: { updatedAt: new Date() },
        });
      }

      const row = await tx.shoppingListCarryOver.create({
        data: {
          sourceListId: source.id,
          targetListId: target.id,
          actorUserId: input.userId,
          itemCount: plan.add.length,
          createdNew: !existingTarget,
        },
        include: withTargetAndActor,
      });

      return { row, plan };
    });

    return {
      status: "added",
      carryOver: toCarryOverDto(outcome.row),
      list: toShoppingListDto({
        ...outcome.row.targetList,
        itemCount: await countItems(outcome.row.targetList.id),
      }),
      addedCount: outcome.plan.add.length,
      skippedCount: outcome.plan.skippedCount,
    };
  } catch (error) {
    // Two people at once: the second insert hits the unique source and rolls back.
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const winner = await findLiveCarryOver(source.id);
      if (winner) return alreadyResponse(winner);
    }
    throw error;
  }
}
