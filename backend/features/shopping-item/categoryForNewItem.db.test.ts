/**
 * Products typed by hand against a real Postgres: the guess, what a home remembers and what
 * stays apart between homes. Runs only with KANGUR_DB_TESTS=1 and a DATABASE_URL of a
 * throwaway branch (Neon `development`), never production. Makes its own homes and deletes them.
 *
 *   KANGUR_DB_TESTS=1 DATABASE_URL=… DIRECT_URL=… pnpm test:categories:db
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";

import type { ShoppingCategory } from "@shared/shopping-categories";

import { createShoppingItem } from "@/features/shopping-item/createShoppingItem";
import { updateShoppingItem } from "@/features/shopping-item/updateShoppingItem";
import { prisma } from "@/lib/prisma";

const PRODUCTION_ENDPOINT = "ep-bold-hill-aswcl1ei";
const enabled =
  process.env.KANGUR_DB_TESTS === "1" &&
  Boolean(process.env.DATABASE_URL) &&
  !process.env.DATABASE_URL!.includes(PRODUCTION_ENDPOINT);

const RUN = randomUUID().slice(0, 8);
type Home = { workspaceId: string; userId: string };
let ours: Home;
let theirs: Home;

async function makeHome(label: string): Promise<Home> {
  const user = await prisma.user.create({
    data: { clerkId: `test_${RUN}_${label}`, email: `${label}.${RUN}@example.com`, locale: "pl" },
  });
  const workspace = await prisma.workspace.create({
    data: {
      name: `Test ${label} ${RUN}`,
      icon: "home",
      createdByUserId: user.id,
      members: { create: { userId: user.id, role: "owner" } },
    },
  });
  return { workspaceId: workspace.id, userId: user.id };
}

async function makeList({ workspaceId, userId }: Home): Promise<string> {
  const list = await prisma.shoppingList.create({
    data: { workspaceId, name: "Lista", emoji: "🛒", createdByUserId: userId },
  });
  return list.id;
}

/** What the app does when somebody types a name and taps "Dodaj". */
const add = (home: Home, listId: string, name: string, category: ShoppingCategory = "other") =>
  createShoppingItem({ listId, userId: home.userId, name, category, locale: "pl" });

async function wasGuessed(listId: string, itemId: string): Promise<boolean> {
  const events = await prisma.shoppingEvent.findMany({ where: { listId, type: "item_created" } });
  const payload = events.map((event) => event.payload as Record<string, unknown>).find((p) => p.itemId === itemId);
  return payload?.guessed === true;
}

before(async () => {
  if (!enabled) return;
  ours = await makeHome("ours");
  theirs = await makeHome("theirs");
});

after(async () => {
  if (!enabled) return;
  await prisma.workspace.deleteMany({ where: { id: { in: [ours.workspaceId, theirs.workspaceId] } } });
  await prisma.user.deleteMany({ where: { id: { in: [ours.userId, theirs.userId] } } });
  await prisma.$disconnect();
});

test("a typed product gets its category, a tapped one keeps the one it came with", { skip: !enabled }, async () => {
  const list = await makeList(ours);
  const typed = await add(ours, list, "Pieczarki 1kg");
  assert.equal(typed.category, "vegetables");
  assert.equal(await wasGuessed(list, typed.id), true);

  const tapped = await add(ours, list, "Śmietana", "sauces");
  assert.equal(tapped.category, "sauces");
  assert.equal(await wasGuessed(list, tapped.id), false);

  const unknown = await add(ours, list, "Fajki");
  assert.equal(unknown.category, "other");
  assert.equal(await wasGuessed(list, unknown.id), false);
});

test("a home remembers where somebody moved a product, and only this home", { skip: !enabled }, async () => {
  const first = await makeList(ours);
  for (const [name, moved] of [["Wihajster", "household"], ["Mleko kokosowe", "baby"]] as const) {
    const item = await add(ours, first, name);
    await updateShoppingItem({ itemId: item.id, userId: ours.userId, category: moved });

    const next = await add(ours, await makeList(ours), name.toUpperCase());
    assert.equal(next.category, moved, name);
    assert.equal(await wasGuessed(next.listId, next.id), false, name);
  }
  const elsewhere = await makeList(theirs);
  assert.equal((await add(theirs, elsewhere, "Wihajster")).category, "other");
  assert.equal((await add(theirs, elsewhere, "Mleko kokosowe")).category, "pantry");
});

test("the latest move wins, a move on a deleted list is forgotten", { skip: !enabled }, async () => {
  const list = await makeList(ours);
  const move = async (name: string, category: ShoppingCategory) => {
    const item = await add(ours, list, name);
    await updateShoppingItem({ itemId: item.id, userId: ours.userId, category });
  };
  await move("Dzyndzel", "diy");
  await move("Dzyndzel", "electronics");
  assert.equal((await add(ours, list, "Dzyndzel")).category, "electronics");

  const gone = await makeList(ours);
  const item = await add(ours, gone, "Pstryczek");
  await updateShoppingItem({ itemId: item.id, userId: ours.userId, category: "electronics" });
  await prisma.shoppingList.update({ where: { id: gone }, data: { status: "deleted" } });
  assert.equal((await add(ours, list, "Pstryczek")).category, "other");
});

test("our old mistake does not stay with a home after the dictionary learns", { skip: !enabled }, async () => {
  const list = await makeList(ours);
  const item = await add(ours, list, "Rukola");
  assert.equal(item.category, "vegetables");

  // As if an older dictionary had guessed wrong and nobody corrected it.
  const wrong = { category: "garden" as const };
  await prisma.shoppingItem.update({ where: { id: item.id }, data: wrong });
  const created = await prisma.shoppingEvent.findFirstOrThrow({
    where: { listId: list, payload: { path: ["itemId"], equals: item.id } },
  });
  const payload = created.payload as Record<string, string | boolean>;
  await prisma.shoppingEvent.update({ where: { id: created.id }, data: { payload: { ...payload, ...wrong } } });
  assert.equal((await add(ours, list, "Rukola")).category, "vegetables");
});
