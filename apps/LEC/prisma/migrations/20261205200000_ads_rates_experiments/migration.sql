-- CreateTable
CREATE TABLE "AdReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "periodStart" DATETIME NOT NULL,
    "periodEnd" DATETIME NOT NULL,
    "importedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "adImpressions" INTEGER NOT NULL,
    "adClicks" INTEGER NOT NULL,
    "adSold" INTEGER NOT NULL,
    "organicSold" INTEGER NOT NULL,
    "adRevenue" REAL NOT NULL,
    "adFees" REAL NOT NULL,
    "organicImpressions" INTEGER NOT NULL,
    "measuredAdRate" REAL,
    "roas" REAL
);

-- CreateTable
CREATE TABLE "AdReportRow" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reportId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "articleId" TEXT,
    "price" REAL,
    "stock" INTEGER,
    "active" BOOLEAN NOT NULL,
    "adImpressions" INTEGER NOT NULL,
    "adClicks" INTEGER NOT NULL,
    "adSold" INTEGER NOT NULL,
    "organicSold" INTEGER NOT NULL,
    "organicImpressions" INTEGER NOT NULL,
    "organicClicks" INTEGER NOT NULL,
    "adRevenue" REAL NOT NULL,
    "adFees" REAL NOT NULL,
    CONSTRAINT "AdReportRow_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "AdReport" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AdRate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "articleId" TEXT NOT NULL,
    "rate" REAL NOT NULL,
    "since" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "prevRate" REAL,
    "source" TEXT NOT NULL,
    "batch" TEXT
);

-- CreateTable
CREATE TABLE "Experiment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'laufend',
    "groupA" TEXT NOT NULL,
    "groupB" TEXT NOT NULL,
    "params" TEXT NOT NULL,
    "result" TEXT
);

-- CreateIndex
CREATE INDEX "AdReport_periodEnd_idx" ON "AdReport"("periodEnd");

-- CreateIndex
CREATE INDEX "AdReportRow_reportId_idx" ON "AdReportRow"("reportId");

-- CreateIndex
CREATE INDEX "AdReportRow_itemId_idx" ON "AdReportRow"("itemId");

-- CreateIndex
CREATE INDEX "AdReportRow_articleId_idx" ON "AdReportRow"("articleId");

-- CreateIndex
CREATE INDEX "AdRate_articleId_since_idx" ON "AdRate"("articleId", "since");

-- CreateIndex
CREATE INDEX "AdRate_batch_idx" ON "AdRate"("batch");

-- CreateIndex
CREATE INDEX "Experiment_kind_status_idx" ON "Experiment"("kind", "status");
