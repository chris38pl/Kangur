-- "Nie było" after shopping (app 1.0.11): one row per finished list says where its missing
-- products went. Additive only: code before this migration never reads the table.
-- Rollback: DROP TABLE "ShoppingListCarryOver";

-- CreateTable
CREATE TABLE "ShoppingListCarryOver" (
    "id" TEXT NOT NULL,
    "sourceListId" TEXT NOT NULL,
    "targetListId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "itemCount" INTEGER NOT NULL,
    "createdNew" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShoppingListCarryOver_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ShoppingListCarryOver_sourceListId_key" ON "ShoppingListCarryOver"("sourceListId");

-- CreateIndex
CREATE INDEX "ShoppingListCarryOver_targetListId_idx" ON "ShoppingListCarryOver"("targetListId");

-- AddForeignKey
ALTER TABLE "ShoppingListCarryOver" ADD CONSTRAINT "ShoppingListCarryOver_sourceListId_fkey" FOREIGN KEY ("sourceListId") REFERENCES "ShoppingList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListCarryOver" ADD CONSTRAINT "ShoppingListCarryOver_targetListId_fkey" FOREIGN KEY ("targetListId") REFERENCES "ShoppingList"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShoppingListCarryOver" ADD CONSTRAINT "ShoppingListCarryOver_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

