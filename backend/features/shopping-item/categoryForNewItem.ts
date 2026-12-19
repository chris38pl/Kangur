import type { ShoppingCategory } from "@shared/shopping-categories";

import { prisma } from "@/lib/prisma";

import { recogniseCategory } from "./recogniseCategory";

/**
 * The category of a product that came without one (`other`).
 *
 * First the one this home used last time for the same name: somebody may have moved the
 * product there, and a guess must not undo what a person set. Then the name itself.
 * A guess never stops a product from being added.
 */
export async function categoryForNewItem(input: {
  workspaceId: string;
  name: string;
  locale: string | null | undefined;
}): Promise<{ category: ShoppingCategory; guessed: boolean }> {
  try {
    const guess = recogniseCategory(input.name, input.locale);
    const before = await prisma.shoppingItem.findFirst({
      where: {
        normalizedName: input.name.toLowerCase(),
        category: { not: "other" },
        list: { workspaceId: input.workspaceId, status: { not: "deleted" } },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, listId: true, category: true },
    });
    if (before && before.category !== guess && !(guess && (await isOldGuess(before)))) {
      return { category: before.category, guessed: false };
    }
    return { category: guess ?? "other", guessed: guess !== null };
  } catch (error) {
    console.error("[shopping-item]", "CategoryGuessFailed", error);
    return { category: "other", guessed: false };
  }
}

/**
 * The category was our guess and nobody touched it. Without this a home would keep our
 * mistake also after we teach the dictionary the right answer.
 */
async function isOldGuess(item: { id: string; listId: string; category: string }): Promise<boolean> {
  const created = await prisma.shoppingEvent.findFirst({
    where: {
      listId: item.listId,
      type: "item_created",
      AND: [
        { payload: { path: ["itemId"], equals: item.id } },
        { payload: { path: ["category"], equals: item.category } },
        { payload: { path: ["guessed"], equals: true } },
      ],
    },
    select: { id: true },
  });
  return created !== null;
}
