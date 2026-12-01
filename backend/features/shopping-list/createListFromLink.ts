import { isAppLocale } from "@shared/locales";
import { unpackListLink } from "@shared/list-link";
import { matchCatalogProduct } from "@shared/product-catalog";
import {
  SHOPPING_CATEGORIES,
  type ShoppingCategory,
} from "@shared/shopping-categories";

import { validationError } from "@/lib/auth/errors";
import { authorize } from "@/lib/authorize";
import { prisma } from "@/lib/prisma";

import { normalizeShoppingListName } from "./normalizeName";
import { toShoppingListDto } from "./toShoppingListDto";
import type { ShoppingListDTO } from "./schemas";

const LINK_EMOJI = "🛒";

function isCategory(value: string | null): value is ShoppingCategory {
  return value !== null && (SHOPPING_CATEGORIES as readonly string[]).includes(value);
}

/**
 * "Otwórz w Kangurze" on a getkangur.com tool: a new list with the products from the link,
 * without AI and without using an AI credit. The aisle comes from the site; an unknown one
 * from the product catalogue, else "other". A name repeated in the link is added once.
 */
export async function createListFromLink(input: {
  workspaceId: string;
  userId: string;
  link: string;
}): Promise<ShoppingListDTO> {
  await authorize(input.workspaceId, input.userId);

  const linked = unpackListLink(input.link);
  if (!linked) throw validationError("The list link is invalid.");

  const name = normalizeShoppingListName(linked.title);
  if (name.length < 1 || name.length > 64) {
    throw validationError("Name must be between 1 and 64 characters.");
  }
  const locale = isAppLocale(linked.locale) ? linked.locale : "pl";

  const seen = new Set<string>();
  const items = linked.items.flatMap((item, index) => {
    const key = item.name.toLocaleLowerCase(locale);
    if (seen.has(key)) return [];
    seen.add(key);
    const category = isCategory(item.category)
      ? item.category
      : (matchCatalogProduct(item.name, locale)?.category ?? "other");
    return [
      {
        name: item.name,
        normalizedName: item.name.trim().toLowerCase(),
        amount: item.amount,
        note: item.note,
        category,
        sortOrder: index,
        status: "pending" as const,
        addedByUserId: input.userId,
        updatedByUserId: input.userId,
      },
    ];
  });

  const created = await prisma.$transaction(async (tx) => {
    const list = await tx.shoppingList.create({
      data: {
        workspaceId: input.workspaceId,
        name,
        emoji: LINK_EMOJI,
        isUntitled: false,
        status: "active",
        createdByUserId: input.userId,
      },
    });

    await tx.shoppingItem.createMany({
      data: items.map((item) => ({ ...item, listId: list.id })),
    });

    await tx.shoppingEvent.create({
      data: {
        listId: list.id,
        actorUserId: input.userId,
        type: "list_created",
        payload: { action: "link", itemCount: items.length },
      },
    });

    return list;
  });

  return toShoppingListDto({ ...created, itemCount: items.length });
}
