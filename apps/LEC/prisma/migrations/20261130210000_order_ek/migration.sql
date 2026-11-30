-- CreateTable
CREATE TABLE "OrderEk" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "orderRef" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "ek" REAL NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE UNIQUE INDEX "OrderEk_orderRef_title_key" ON "OrderEk"("orderRef", "title");
