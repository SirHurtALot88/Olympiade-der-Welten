-- CreateTable
CREATE TABLE "AdWeek" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "weekStart" DATETIME NOT NULL,
    "weekEnd" DATETIME NOT NULL,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "offers" INTEGER NOT NULL,
    "adImpressions" INTEGER NOT NULL,
    "adClicks" INTEGER NOT NULL,
    "adSold" INTEGER NOT NULL,
    "organicSold" INTEGER NOT NULL,
    "organicImpressions" INTEGER NOT NULL,
    "adRevenue" REAL NOT NULL,
    "adFees" REAL NOT NULL,
    "rateMin" REAL,
    "rateMax" REAL,
    "rateAvg" REAL,
    "review" TEXT
);

-- CreateTable
CREATE TABLE "AdWeekRow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "weekId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "articleId" TEXT,
    "title" TEXT,
    "price" REAL,
    "adImpressions" INTEGER NOT NULL,
    "adClicks" INTEGER NOT NULL,
    "adSold" INTEGER NOT NULL,
    "organicSold" INTEGER NOT NULL,
    "organicImpressions" INTEGER NOT NULL,
    "adRevenue" REAL NOT NULL,
    "adFees" REAL NOT NULL,
    "rate" REAL,
    CONSTRAINT "AdWeekRow_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "AdWeek" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "AdWeek_weekStart_key" ON "AdWeek"("weekStart");

-- CreateIndex
CREATE INDEX "AdWeekRow_weekId_idx" ON "AdWeekRow"("weekId");

-- CreateIndex
CREATE INDEX "AdWeekRow_articleId_idx" ON "AdWeekRow"("articleId");

